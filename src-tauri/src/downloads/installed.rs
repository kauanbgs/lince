//! What a PC game's installer leaves behind: which of its programs opens the
//! game and, on Windows, where it went, so it joins the library by itself.
use super::DownloadedFile;
use std::path::Path;

/// Lowercase letters and digits only: "Stardew Valley™ v1.6" → "stardewvalleyv16".
fn plain(text: &str) -> String {
    text.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect()
}
/// "Grand Theft Auto V" → "gtav".
fn initials(title: &str) -> String {
    title
        .split(|c: char| !c.is_alphanumeric())
        .filter_map(|word| word.chars().next())
        .flat_map(char::to_lowercase)
        .collect()
}
/// Small programs that ship inside a game's folder.
fn is_tool(stem: &str) -> bool {
    const PARTS: [&str; 10] = [
        "uninstall", "createdump", "quicksfv", "crash", "config", "settings", "redist", "register", "verify", "benchmark",
    ];
    PARTS.iter().any(|part| stem.contains(part))
}
/// The program that opens the game, when the names and the folders leave no
/// doubt. `icon` is the one Windows shows for it among the installed programs.
pub fn choose_program<'a>(
    files: &'a [DownloadedFile],
    root: &Path,
    title: &str,
    icon: Option<&Path>,
) -> Option<&'a DownloadedFile> {
    let stem = |file: &DownloadedFile| plain(file.filename.rsplit_once('.').map_or(file.filename.as_str(), |(stem, _)| stem));
    let folders = |file: &DownloadedFile| {
        Path::new(&file.path)
            .strip_prefix(root)
            .ok()
            .and_then(Path::parent)
            .map(|dir| dir.iter().map(|part| part.to_string_lossy().into_owned()).collect::<Vec<_>>())
            .unwrap_or_default()
    };
    let games: Vec<_> = files
        .iter()
        .filter(|file| file.platform_ids == ["pc"])
        .filter(|file| !folders(file).iter().any(|dir| crate::filesystem::is_support_folder(dir)))
        .filter(|file| !is_tool(&stem(file)))
        .collect();
    if let Some(shown) = icon.and_then(|icon| games.iter().find(|file| Path::new(&file.path) == icon)) {
        return Some(shown);
    }
    // The closest to the top wins; two side by side are left to the player.
    let top = |found: Vec<&'a DownloadedFile>| {
        let depth = found.iter().map(|file| folders(file).len()).min()?;
        let mut first = found.into_iter().filter(|file| folders(file).len() == depth);
        first.next().filter(|_| first.next().is_none())
    };
    let (title, short) = (plain(title), initials(title));
    top(games.iter().copied().filter(|file| stem(file) == title).collect())
        .or_else(|| top(games.iter().copied().filter(|file| short.len() > 2 && stem(file) == short).collect()))
        .or_else(|| top(games))
}

#[cfg(windows)]
pub use watch::{resume, start};

#[cfg(windows)]
mod watch {
    use super::{super::*, choose_program, plain};
    use std::collections::HashSet;

    const POLL: Duration = Duration::from_secs(3);
    /// Some installers hand over to another program before they finish.
    const AFTER_CLOSING: Duration = Duration::from_secs(120);
    const LONGEST_MS: i64 = 24 * 3_600_000;

    /// An entry of Windows' list of installed programs.
    pub struct Program {
        key: String,
        name: String,
        folder: PathBuf,
        icon: Option<PathBuf>,
        written_ms: i64,
    }

    /// Whether an installed program's name, or its folder's, is the game's.
    fn same_game(name: &str, title: &str) -> bool {
        let (name, title) = (plain(name), plain(title));
        title.chars().count() > 2 && name.starts_with(&title)
            // "The Witcher 3 Wild Hunt" for the catalog's longer edition name.
            || name.chars().count() > 5 && title.starts_with(&name) && name.len() * 2 > title.len()
    }
    /// What was installed since `since`: the game by its name or, among the
    /// entries that did not exist before, the only other one with a folder.
    fn find<'a>(programs: &'a [Program], title: &str, since: i64, before: Option<&HashSet<String>>) -> Option<&'a Program> {
        let recent: Vec<_> = programs.iter().filter(|program| program.written_ms >= since).collect();
        let named = |program: &&&Program| {
            same_game(&program.name, title)
                || program.folder.file_name().is_some_and(|dir| same_game(&dir.to_string_lossy(), title))
        };
        recent.iter().find(named).copied().or_else(|| {
            let before = before?;
            let mut new = recent.iter().filter(|program| !before.contains(&program.key));
            new.next().filter(|_| new.next().is_none()).copied()
        })
    }

    /// Notes what is installed now, opens the installer and waits for the game.
    pub fn start(app: &tauri::AppHandle, mut job: DownloadJob, open: impl FnOnce() -> Result<()>) -> Result<()> {
        let before = registry::programs().into_iter().map(|program| program.key).collect();
        let since = chrono::Utc::now().timestamp_millis();
        open()?;
        job.installer_opened_at = Some(since);
        save_job(app, &job)?;
        spawn(app, job.id, since, Some(before));
        Ok(())
    }
    /// Lince was closed while an installer worked: it looks again from there.
    pub fn resume(app: &tauri::AppHandle, job: &DownloadJob) {
        if let Some(since) = job.installer_opened_at.filter(|_| job.library_status.as_deref() != Some("added")) {
            spawn(app, job.id.clone(), since, None);
        }
    }
    fn spawn(app: &tauri::AppHandle, id: String, since: i64, before: Option<HashSet<String>>) {
        let app = app.clone();
        std::thread::spawn(move || wait(&app, &id, since, before.as_ref()));
    }
    fn wait(app: &tauri::AppHandle, id: &str, since: i64, before: Option<&HashSet<String>>) {
        // After a restart the installer may have closed long ago.
        let mut closed = before.is_none().then(Instant::now);
        let mut seen = false;
        loop {
            std::thread::sleep(POLL);
            // Removed from the list, added by hand, or the installer opened again.
            let Ok(job) = get_job(app, id) else { return };
            if job.installer_opened_at != Some(since) || job.library_status.as_deref() == Some("added") {
                return;
            }
            if job.state != "COMPLETED" {
                continue;
            }
            // Files may still be unpacked after the entry shows up.
            if processes::installer_open() {
                (seen, closed) = (true, None);
                continue;
            }
            if seen && closed.is_none() {
                closed = Some(Instant::now());
                continue;
            }
            let Some(game) = job.game.clone() else { return };
            let programs = registry::programs();
            if let Some(program) = find(&programs, &game.title, since, before) {
                let (status, message) = add(app, &job, game, program);
                return finish(app, job, status, message);
            }
            if closed.is_some_and(|at| at.elapsed() > AFTER_CLOSING)
                || chrono::Utc::now().timestamp_millis() - since > LONGEST_MS
            {
                return finish(app, job, "manual", Some("O instalador fechou e não encontrei o jogo instalado. Se ele foi instalado, use Adicionar à biblioteca para apontar o programa.".into()));
            }
        }
    }
    fn finish(app: &tauri::AppHandle, mut job: DownloadJob, status: &str, message: Option<String>) {
        job.installer_opened_at = None;
        job.library_status = Some(status.into());
        job.library_message = message;
        if let Err(message) = save_job(app, &job) {
            log::warn!("Could not record an installed game: {message}");
        }
    }
    fn add(app: &tauri::AppHandle, job: &DownloadJob, game: GameMetadata, program: &Program) -> (&'static str, Option<String>) {
        let unclear = || {
            ("manual", Some("O jogo foi instalado, mas não deu para saber qual programa o abre. Use Adicionar à biblioteca para escolher.".into()))
        };
        let Ok(root) = program.folder.canonicalize() else { return unclear() };
        // The player may have added it by hand while the installer was open.
        let known = app.state::<Database>().read().and_then(|db| crate::database::library(&db));
        if known.is_ok_and(|library| {
            library.iter().any(|entry| entry.item.platform_id == "pc" && Path::new(&entry.item.source_path).starts_with(&root))
        }) {
            return ("added", Some("Este jogo já estava na sua biblioteca.".into()));
        }
        let mut files = Vec::new();
        if collect_files(&root, &root, &mut files, &mut 0).is_err() {
            return unclear();
        }
        let icon = program.icon.as_ref().and_then(|icon| icon.canonicalize().ok());
        let Some(file) = choose_program(&files, &root, &game.title, icon.as_deref()) else {
            return unclear();
        };
        match crate::filesystem::inspect(&file.path) {
            Ok(candidate) => import_game(app, &job.id, game, candidate),
            Err(message) => ("manual", Some(message)),
        }
    }

    mod registry {
        use super::*;
        use windows_sys::Win32::{Foundation::FILETIME, System::Registry::*};

        const UNINSTALL: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall";

        fn wide(text: &str) -> Vec<u16> {
            text.encode_utf16().chain([0]).collect()
        }
        struct Key(HKEY);
        impl Drop for Key {
            fn drop(&mut self) {
                unsafe { RegCloseKey(self.0) };
            }
        }
        impl Key {
            fn open(parent: HKEY, path: &str, view: REG_SAM_FLAGS) -> Option<Self> {
                let mut key = std::ptr::null_mut();
                let opened = unsafe { RegOpenKeyExW(parent, wide(path).as_ptr(), 0, KEY_READ | view, &mut key) };
                (opened == 0).then_some(Self(key))
            }
            /// The names of the keys inside, with when each last changed.
            fn children(&self) -> Vec<(String, i64)> {
                let mut found = Vec::new();
                for index in 0.. {
                    let mut name = [0u16; 256];
                    let mut length = name.len() as u32;
                    let mut written = FILETIME { dwLowDateTime: 0, dwHighDateTime: 0 };
                    let read = unsafe {
                        RegEnumKeyExW(
                            self.0, index, name.as_mut_ptr(), &mut length, std::ptr::null(),
                            std::ptr::null_mut(), std::ptr::null_mut(), &mut written,
                        )
                    };
                    if read != 0 {
                        break;
                    }
                    // Tenths of microseconds since 1601.
                    let ticks = ((written.dwHighDateTime as i64) << 32) | written.dwLowDateTime as i64;
                    found.push((String::from_utf16_lossy(&name[..length as usize]), ticks / 10_000 - 11_644_473_600_000));
                }
                found
            }
            fn text(&self, name: &str) -> Option<String> {
                let mut value = vec![0u16; 2048];
                let mut bytes = (value.len() * 2) as u32;
                let read = unsafe {
                    RegGetValueW(
                        self.0, std::ptr::null(), wide(name).as_ptr(), RRF_RT_REG_SZ,
                        std::ptr::null_mut(), value.as_mut_ptr().cast(), &mut bytes,
                    )
                };
                if read != 0 {
                    return None;
                }
                let end = value.iter().position(|c| *c == 0).unwrap_or(value.len());
                let text = String::from_utf16_lossy(&value[..end]).trim().to_string();
                (!text.is_empty()).then_some(text)
            }
        }
        /// The program a command line starts with, or an icon's file: quotes,
        /// arguments and the icon's number left out.
        pub(super) fn program_path(text: &str) -> Option<PathBuf> {
            let text = text.trim();
            let path = match text.strip_prefix('"') {
                Some(rest) => rest.split('"').next()?,
                // Only ASCII changes case, so the position holds in the original.
                None => &text[..text.to_ascii_lowercase().find(".exe")? + 4],
            };
            let path = PathBuf::from(path.replace('/', "\\"));
            (path.is_absolute() && path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("exe"))).then_some(path)
        }
        fn program(key: &Key, id: String, written_ms: i64) -> Option<Program> {
            let icon = key.text("DisplayIcon").and_then(|icon| program_path(&icon));
            let uninstaller = || {
                key.text("UninstallString")
                    .and_then(|command| program_path(&command))
                    .filter(|path| path.file_name().is_some_and(|name| name.to_string_lossy().to_lowercase().starts_with("unins")))
            };
            let folder = key
                .text("InstallLocation")
                .or_else(|| key.text("Inno Setup: App Path"))
                .map(|path| PathBuf::from(path.trim_matches('"').replace('/', "\\")))
                .or_else(|| uninstaller().or_else(|| icon.clone())?.parent().map(Path::to_path_buf))
                // Never a whole drive or Windows itself.
                .filter(|path| path.is_absolute() && path.parent().is_some() && path.is_dir())
                .filter(|path| std::env::var_os("SystemRoot").is_none_or(|windows| {
                    !path.to_string_lossy().to_lowercase().starts_with(&windows.to_string_lossy().to_lowercase())
                }))?;
            Some(Program { key: id, name: key.text("DisplayName").unwrap_or_default(), folder, icon, written_ms })
        }
        pub fn programs() -> Vec<Program> {
            [
                (HKEY_LOCAL_MACHINE, KEY_WOW64_64KEY),
                (HKEY_LOCAL_MACHINE, KEY_WOW64_32KEY),
                (HKEY_CURRENT_USER, 0),
            ]
            .into_iter()
            .filter_map(|(root, view)| Some((Key::open(root, UNINSTALL, view)?, view)))
            .flat_map(|(list, view)| {
                list.children()
                    .into_iter()
                    .filter_map(|(name, written)| {
                        let key = Key::open(list.0, &name, view)?;
                        program(&key, format!("{view}:{name}"), written)
                    })
                    .collect::<Vec<_>>()
            })
            .collect()
        }
    }

    mod processes {
        use super::super::super::is_installer;
        use windows_sys::Win32::{Foundation::{CloseHandle, INVALID_HANDLE_VALUE}, System::Diagnostics::ToolHelp::*};

        /// `setup.exe`, or the `setup.tmp` Inno Setup really runs.
        pub(super) fn is_open_installer(name: &str) -> bool {
            let name = name.to_lowercase();
            is_installer(&name) || name.strip_suffix(".tmp").is_some_and(|stem| is_installer(&format!("{stem}.exe")))
        }
        pub fn installer_open() -> bool {
            unsafe {
                let list = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
                if list == INVALID_HANDLE_VALUE {
                    return false;
                }
                let mut entry: PROCESSENTRY32W = std::mem::zeroed();
                entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
                let mut open = false;
                let mut more = Process32FirstW(list, &mut entry) != 0;
                while more && !open {
                    let end = entry.szExeFile.iter().position(|c| *c == 0).unwrap_or(entry.szExeFile.len());
                    open = is_open_installer(&String::from_utf16_lossy(&entry.szExeFile[..end]));
                    more = Process32NextW(list, &mut entry) != 0;
                }
                CloseHandle(list);
                open
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        fn program(key: &str, name: &str, folder: &str, written_ms: i64) -> Program {
            Program { key: key.into(), name: name.into(), folder: folder.into(), icon: None, written_ms }
        }
        #[test]
        fn finds_the_game_an_installer_left() {
            let list = [
                program("old", "Stardew Valley", r"D:\Old", 10),
                program("chrome", "Google Chrome", r"C:\Chrome", 200),
                program("game", "Stardew Valley v1.6.15", r"D:\Games\SV", 200),
            ];
            let before: HashSet<String> = ["old".into(), "chrome".into()].into();
            let empty = HashSet::new();
            let found = |title, since, before| find(&list, title, since, before).map(|p| p.key.as_str());
            assert_eq!(found("Stardew Valley", 100, None), Some("game"));
            // Under another name: the only entry that was not there before.
            assert_eq!(found("Another Name", 100, Some(&before)), Some("game"));
            assert_eq!(found("Another Name", 100, None), None);
            assert_eq!(found("Another Name", 100, Some(&empty)), None);
            assert_eq!(found("Stardew Valley", 300, Some(&before)), None);
            assert!(same_game("The Witcher 3 Wild Hunt", "The Witcher 3: Wild Hunt - Complete"));
            assert!(!same_game("Steam", "Steamworld Dig 2") && !same_game("", "Portal"));
        }
        #[test]
        fn reads_what_windows_records() {
            let path = |text| registry::program_path(text).map(|path| path.to_string_lossy().into_owned());
            assert_eq!(path(r#""D:\A B\unins000.exe" /silent"#).as_deref(), Some(r"D:\A B\unins000.exe"));
            assert_eq!(path(r"C:\Jogo ção\game.exe,0").as_deref(), Some(r"C:\Jogo ção\game.exe"));
            assert_eq!(path(r"C:\x\icon.ico"), None);
            assert_eq!(path("MsiExec.exe /X{1}"), None);
            assert!(processes::is_open_installer("Setup.tmp") && processes::is_open_installer("setup_game_1.0.exe"));
            assert!(!processes::is_open_installer("game.exe"));
            // Every Windows has programs on its list, with sensible dates.
            let now = chrono::Utc::now().timestamp_millis();
            let programs = registry::programs();
            assert!(!programs.is_empty());
            assert!(programs.iter().all(|p| p.folder.is_dir() && p.written_ms > 946_684_800_000 && p.written_ms <= now + 60_000));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn pick(paths: &[&str], title: &str, icon: Option<&str>) -> Option<String> {
        let files: Vec<_> = paths
            .iter()
            .map(|path| DownloadedFile {
                path: format!("/game/{path}"),
                filename: path.rsplit('/').next().unwrap().into(),
                platform_ids: vec!["pc".into()],
            })
            .collect();
        let icon = icon.map(|icon| format!("/game/{icon}"));
        choose_program(&files, Path::new("/game"), title, icon.as_deref().map(Path::new))
            .map(|file| file.path["/game/".len()..].to_string())
    }
    #[test]
    fn chooses_the_program_that_opens_the_game() {
        let stardew = ["createdump.exe", "MD5/QuickSFV.EXE", "Stardew Valley.exe", "_Redist/dotNetFx40.exe"];
        assert_eq!(pick(&stardew, "Stardew Valley", None).as_deref(), Some("Stardew Valley.exe"));
        // An Unreal game opens by the small program at the top.
        let unreal = ["Game/Binaries/Win64/Game-Win64-Shipping.exe", "Game.exe"];
        assert_eq!(pick(&unreal, "Some Title", None).as_deref(), Some("Game.exe"));
        let two = ["bin/a.exe", "bin/b.exe"];
        assert_eq!(pick(&two, "Title", None), None);
        assert_eq!(pick(&two, "Title", Some("bin/b.exe")).as_deref(), Some("bin/b.exe"));
        assert_eq!(pick(&["GTAV.exe", "PlayGTAV.exe"], "Grand Theft Auto V", None).as_deref(), Some("GTAV.exe"));
        assert_eq!(pick(&["_Redist/tool.exe"], "Title", None), None);
    }
}
