//! PC games arrive packed: a ZIP, 7z or RAR, often in parts, with the game's
//! folder or its installer inside. Everything in it is needed, so all of it
//! comes out, next to the archive.
use super::{extract_playable_zip, validate_component, ExtractError, MAX_FILES};
use crate::database::error;
use std::{
    fs::File,
    io::{Read, Write},
    path::{Path, PathBuf},
};

/// A packed release may hold another archive (a ZIP around RAR parts).
pub const MAX_LAYERS: usize = 3;

#[derive(Clone, Copy, Debug, PartialEq)]
enum Format {
    Zip,
    SevenZip,
    Rar,
}
/// Told by content: links without a file name save as `download.bin`.
fn format(path: &Path) -> Option<Format> {
    let mut magic = [0u8; 6];
    File::open(path).ok()?.read_exact(&mut magic).ok()?;
    if magic.starts_with(b"PK\x03\x04") {
        Some(Format::Zip)
    } else if magic == [b'7', b'z', 0xBC, 0xAF, 0x27, 0x1C] {
        Some(Format::SevenZip)
    } else if magic == *b"Rar!\x1a\x07" {
        Some(Format::Rar)
    } else {
        None
    }
}
/// The number in `Game.part02.rar`, and the name before it.
fn rar_part(name: &str) -> Option<(&str, u32)> {
    let (rest, number) = name.strip_suffix(".rar")?.rsplit_once(".part")?;
    Some((rest, number.parse().ok()?))
}
/// The archives in the download's folder and in the ones right inside it,
/// where a torrent puts them. Of one in parts, only the first.
pub fn archives(root: &Path) -> Vec<PathBuf> {
    let files = |dir: &Path| -> Vec<PathBuf> {
        std::fs::read_dir(dir)
            .into_iter()
            .flatten()
            .flatten()
            .filter(|entry| entry.file_type().is_ok_and(|kind| !kind.is_symlink()))
            .map(|entry| entry.path())
            .collect()
    };
    let top = files(root);
    let inner = top.iter().filter(|path| path.is_dir()).flat_map(|dir| files(dir));
    let mut found: Vec<PathBuf> = top
        .iter()
        .cloned()
        .chain(inner)
        .filter(|path| {
            let name = path.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
            path.is_file()
                && (name == "download.bin" || [".zip", ".7z", ".rar"].iter().any(|ext| name.ends_with(ext)))
                && rar_part(&name).is_none_or(|(_, part)| part == 1)
                && format(path).is_some()
        })
        .collect();
    found.sort();
    found
}
/// The archive and, for one in parts, the rest of them.
fn parts(archive: &Path) -> Vec<PathBuf> {
    let name = archive.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
    let in_parts = rar_part(&name).map(|(stem, _)| stem.to_owned());
    let old_style = name.strip_suffix(".rar").map(|stem| format!("{stem}.r"));
    let others = archive
        .parent()
        .and_then(|dir| std::fs::read_dir(dir).ok())
        .into_iter()
        .flatten()
        .flatten()
        .filter(|entry| {
            let other = entry.file_name().to_string_lossy().to_lowercase();
            match (&in_parts, &old_style) {
                (Some(stem), _) => rar_part(&other).is_some_and(|(s, _)| s == stem),
                // Game.rar, Game.r00, Game.r01…
                (None, Some(stem)) => other
                    .strip_prefix(stem.as_str())
                    .is_some_and(|n| n.len() == 2 && n.bytes().all(|b| b.is_ascii_digit())),
                _ => false,
            }
        })
        .map(|entry| entry.path());
    let mut all = vec![archive.to_path_buf()];
    all.extend(others.filter(|path| path != archive));
    all
}
pub fn remove(archive: &Path) {
    for part in parts(archive) {
        let _ = std::fs::remove_file(part);
    }
}
pub fn is_archive(path: &Path) -> bool {
    format(path).is_some()
}
/// Where an entry goes, refusing names that would leave the folder.
fn destination(root: &Path, name: &str) -> Result<PathBuf, ExtractError> {
    let mut path = root.to_path_buf();
    for part in name.split(['/', '\\']).filter(|part| !part.is_empty()) {
        validate_component(part)
            .map_err(|_| format!("O arquivo compactado tem um nome que não é seguro ({part})."))?;
        path.push(part);
    }
    if path == root {
        return Err("O arquivo compactado tem um item sem nome.".into());
    }
    Ok(path)
}
pub const PASSWORD: &str = "ele é protegido por senha. Extraia-o com a senha que a fonte informa e use Adicionar à biblioteca.";

/// Extracts everything beside the archive.
pub fn extract(archive: &Path, progress: impl FnMut(u64, u64)) -> Result<(), ExtractError> {
    let directory = archive.parent().ok_or("O arquivo não está em uma pasta.")?;
    match format(archive) {
        Some(Format::Zip) => extract_playable_zip(archive, directory, true, progress).map(|_| ()),
        Some(Format::SevenZip) => seven_zip(archive, directory, progress),
        Some(Format::Rar) => rar(archive, directory, progress),
        None => Err("O formato não é reconhecido.".into()),
    }
}
fn seven_zip(
    archive: &Path,
    directory: &Path,
    mut progress: impl FnMut(u64, u64),
) -> Result<(), ExtractError> {
    use sevenz_rust2::Error;
    let explain = |e: Error| match e {
        Error::PasswordRequired | Error::MaybeBadPassword(_) => ExtractError::Other(PASSWORD.into()),
        Error::ChecksumVerificationFailed | Error::NextHeaderCrcMismatch => {
            ExtractError::Corrupt(e.to_string())
        }
        e => ExtractError::Other(e.to_string()),
    };
    let mut reader = sevenz_rust2::ArchiveReader::open(archive, sevenz_rust2::Password::empty())
        .map_err(explain)?;
    let files = &reader.archive().files;
    if files.len() > MAX_FILES {
        return Err("O 7z tem arquivos demais.".into());
    }
    let total = files.iter().map(|file| file.size()).fold(0, u64::saturating_add);
    let mut done = 0u64;
    let mut buffer = vec![0u8; 1024 * 1024];
    // The reader only carries its own errors out: ours waits here.
    let mut failure = None;
    let result = reader.for_each_entries(|entry, data| {
        let mut write = || -> Result<(), ExtractError> {
            let path = destination(directory, entry.name())?;
            if entry.is_directory() {
                return std::fs::create_dir_all(path).map_err(|e| error(e).into());
            }
            std::fs::create_dir_all(path.parent().unwrap_or(directory)).map_err(error)?;
            let mut output = File::create(&path).map_err(error)?;
            loop {
                let read = data.read(&mut buffer).map_err(super::read_error)?;
                if read == 0 {
                    return Ok(());
                }
                output.write_all(&buffer[..read]).map_err(error)?;
                done += read as u64;
                progress(done, total);
            }
        };
        match write() {
            Ok(()) => Ok(true),
            Err(e) => {
                failure = Some(e);
                Err(Error::Unsupported("stopped".into()))
            }
        }
    });
    match failure {
        Some(e) => Err(e),
        None => result.map_err(explain),
    }
}
fn rar(
    archive: &Path,
    directory: &Path,
    mut progress: impl FnMut(u64, u64),
) -> Result<(), ExtractError> {
    use unrar::error::{Code, UnrarError};
    let explain = |e: UnrarError| match e.code {
        Code::MissingPassword | Code::BadPassword => ExtractError::Other(PASSWORD.into()),
        Code::BadData => ExtractError::Corrupt(e.to_string()),
        Code::EOpen => ExtractError::Other("falta uma das partes do RAR.".into()),
        _ => ExtractError::Other(e.to_string()),
    };
    let mut total = 0u64;
    for (count, entry) in unrar::Archive::new(archive).open_for_listing().map_err(explain)?.enumerate() {
        let entry = entry.map_err(explain)?;
        if count >= MAX_FILES {
            return Err("O RAR tem arquivos demais.".into());
        }
        if entry.is_encrypted() {
            return Err(PASSWORD.into());
        }
        total = total.saturating_add(entry.unpacked_size);
    }
    let mut done = 0u64;
    let mut open = unrar::Archive::new(archive).open_for_processing().map_err(explain)?;
    while let Some(file) = open.read_header().map_err(explain)? {
        let entry = file.entry();
        let size = entry.unpacked_size;
        let path = destination(directory, &entry.filename.to_string_lossy())?;
        if entry.is_directory() {
            std::fs::create_dir_all(path).map_err(error)?;
            open = file.skip().map_err(explain)?;
            continue;
        }
        std::fs::create_dir_all(path.parent().unwrap_or(directory)).map_err(error)?;
        open = file.extract_to(&path).map_err(explain)?;
        // A link could send the next files outside the folder.
        if std::fs::symlink_metadata(&path).is_ok_and(|meta| meta.is_symlink()) {
            std::fs::remove_file(&path).map_err(error)?;
        }
        done = done.saturating_add(size);
        progress(done, total);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp() -> PathBuf {
        let dir = std::env::temp_dir().join(format!("lince-unpack-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }
    /// A RAR 4 holding one file, stored without compression.
    fn stored_rar(name: &str, data: &[u8], flags: u16) -> Vec<u8> {
        rar_volume(name, data, data, flags, 0, 0)
    }
    /// One volume of it: `data` is this volume's piece of `whole`.
    fn rar_volume(name: &str, data: &[u8], whole: &[u8], flags: u16, main: u16, end: u16) -> Vec<u8> {
        let block = |kind: u8, flags: u16, body: &[u8]| {
            let mut head = vec![kind];
            head.extend(flags.to_le_bytes());
            head.extend((body.len() as u16 + 7).to_le_bytes());
            head.extend(body);
            let crc = crc32fast::hash(&head) as u16;
            [crc.to_le_bytes().to_vec(), head].concat()
        };
        let mut file = (data.len() as u32).to_le_bytes().to_vec();
        file.extend((whole.len() as u32).to_le_bytes());
        file.push(2); // Windows
        // Every piece but the last carries its own checksum.
        let checked = if flags & 0x02 != 0 { data } else { whole };
        file.extend(crc32fast::hash(checked).to_le_bytes());
        file.extend(0x5A21_0000u32.to_le_bytes());
        file.extend([20, 0x30]); // Version 2.0, stored
        file.extend((name.len() as u16).to_le_bytes());
        file.extend(0x20u32.to_le_bytes());
        file.extend(name.as_bytes());
        [
            b"Rar!\x1a\x07\x00".to_vec(),
            block(0x73, main, &[0; 6]),
            block(0x74, 0x8000 | flags, &file),
            data.to_vec(),
            block(0x7B, end, &[]),
        ]
        .concat()
    }

    #[test]
    fn unpacks_a_rar_with_its_folders() {
        let dir = temp();
        let archive = dir.join("Game.rar");
        std::fs::write(&archive, stored_rar(r"Game\bin\Game.exe", b"MZ game", 0)).unwrap();
        assert_eq!(archives(&dir), [archive.clone()]);
        let mut last = (0, 0);
        extract(&archive, |done, total| last = (done, total)).unwrap();
        assert_eq!(std::fs::read(dir.join("Game/bin/Game.exe")).unwrap(), b"MZ game");
        assert_eq!(last, (7, 7));
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn joins_a_rar_in_parts() {
        let dir = temp();
        let data = b"MZ a game in two parts";
        let (first, second) = data.split_at(9);
        let archive = dir.join("Game.part1.rar");
        std::fs::write(&archive, rar_volume("Game.exe", first, data, 0x02, 0x111, 1)).unwrap();
        match extract(&archive, |_, _| {}) {
            Err(ExtractError::Other(message)) => assert!(message.contains("partes"), "{message}"),
            other => panic!("{other:?}"),
        }
        std::fs::write(dir.join("Game.part2.rar"), rar_volume("Game.exe", second, data, 0x01, 0x11, 0)).unwrap();
        extract(&archive, |_, _| {}).unwrap();
        assert_eq!(std::fs::read(dir.join("Game.exe")).unwrap(), data);
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn never_writes_outside_the_folder() {
        let dir = temp();
        std::fs::create_dir(dir.join("in")).unwrap();
        let archive = dir.join("in/Game.rar");
        std::fs::write(&archive, stored_rar(r"..\evil.exe", b"MZ", 0)).unwrap();
        assert!(matches!(extract(&archive, |_, _| {}), Err(ExtractError::Other(_))));
        assert!(!dir.join("evil.exe").exists());
        for name in ["../x", r"C:\x", "a/../../x", ""] {
            assert!(destination(&dir, name).is_err(), "{name}");
        }
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn a_password_or_damage_is_told_apart() {
        let dir = temp();
        let archive = dir.join("Game.rar");
        std::fs::write(&archive, stored_rar("Game.exe", b"MZ", 0x04)).unwrap();
        match extract(&archive, |_, _| {}) {
            Err(ExtractError::Other(message)) => assert_eq!(message, PASSWORD),
            other => panic!("{other:?}"),
        }
        let mut damaged = stored_rar("Game.exe", b"MZ program", 0);
        let at = damaged.windows(10).position(|part| part == b"MZ program").unwrap();
        damaged[at] = b'X';
        std::fs::write(&archive, damaged).unwrap();
        assert!(matches!(extract(&archive, |_, _| {}), Err(ExtractError::Corrupt(_))));
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn unpacks_a_7z() {
        let dir = temp();
        std::fs::create_dir_all(dir.join("src/Game")).unwrap();
        std::fs::write(dir.join("src/Game/Game.exe"), b"MZ game").unwrap();
        std::fs::create_dir(dir.join("out")).unwrap();
        // Links without a name are saved without the extension.
        let archive = dir.join("out/download.bin");
        sevenz_rust2::compress_to_path(dir.join("src"), &archive).unwrap();
        assert!(is_archive(&archive));
        extract(&archive, |_, _| {}).unwrap();
        assert_eq!(std::fs::read(dir.join("out/Game/Game.exe")).unwrap(), b"MZ game");
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn a_split_archive_opens_once_and_goes_whole() {
        let dir = temp();
        std::fs::create_dir(dir.join("Game")).unwrap();
        for name in ["Game.part1.rar", "Game.part2.rar", "Other.rar", "Other.r00", "Other.r01"] {
            std::fs::write(dir.join("Game").join(name), b"Rar!\x1a\x07\x00").unwrap();
        }
        std::fs::write(dir.join("Game/notes.zip"), b"not an archive").unwrap();
        let first = dir.join("Game/Game.part1.rar");
        assert_eq!(archives(&dir), [first.clone(), dir.join("Game/Other.rar")]);
        remove(&first);
        assert_eq!(archives(&dir), [dir.join("Game/Other.rar")]);
        assert!(!dir.join("Game/Game.part2.rar").exists());
        remove(&dir.join("Game/Other.rar"));
        assert_eq!(std::fs::read_dir(dir.join("Game")).unwrap().count(), 1);
        std::fs::remove_dir_all(dir).unwrap();
    }
}
