//! OpenRetro became Lince. Installs from before the rename keep their data
//! under the old app identifier and file names; they move over once, on the
//! first start of Lince, so nobody loses their library, settings or saves.
use std::path::{Path, PathBuf};

const LEGACY_IDENTIFIER: &str = "org.openretro.launcher";
const IDENTIFIER: &str = "site.lincee.launcher";

/// The folders Tauri keeps per-app data in (data, local data with the
/// webview's storage, config, cache and logs), without the identifier.
fn app_roots() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    #[cfg(windows)]
    for var in ["APPDATA", "LOCALAPPDATA"] {
        if let Some(dir) = std::env::var_os(var) {
            roots.push(PathBuf::from(dir));
        }
    }
    #[cfg(target_os = "linux")]
    if let Some(home) = std::env::var_os("HOME").map(PathBuf::from) {
        for (var, fallback) in [
            ("XDG_DATA_HOME", ".local/share"),
            ("XDG_CONFIG_HOME", ".config"),
            ("XDG_CACHE_HOME", ".cache"),
        ] {
            roots.push(
                std::env::var_os(var)
                    .map(PathBuf::from)
                    .filter(|path| path.is_absolute())
                    .unwrap_or_else(|| home.join(fallback)),
            );
        }
    }
    roots.dedup();
    roots
}

/// Runs before Tauri opens anything inside these folders.
pub fn migrate_app_folders() {
    for root in app_roots() {
        move_if_new_missing(&root.join(LEGACY_IDENTIFIER), &root.join(IDENTIFIER));
    }
}

/// The library database was `openretro.sqlite`.
pub fn migrate_database(dir: &Path) {
    for suffix in ["", "-wal", "-shm"] {
        move_if_new_missing(
            &dir.join(format!("openretro.sqlite{suffix}")),
            &dir.join(format!("lince.sqlite{suffix}")),
        );
    }
}

/// The update to Lince installs into its own folder, next to OpenRetro's.
/// The old install is removed quietly, so its shortcuts stop opening
/// OpenRetro. Its data already moved over in [`migrate_app_folders`].
#[cfg(windows)]
pub fn remove_legacy_install() {
    let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) else {
        return;
    };
    let dir = local.join("OpenRetro");
    let uninstaller = dir.join("uninstall.exe");
    let running_from_there = std::env::current_exe().is_ok_and(|exe| exe.starts_with(&dir));
    if running_from_there || !uninstaller.is_file() {
        return;
    }
    use std::os::windows::process::CommandExt;
    match std::process::Command::new(&uninstaller)
        .arg("/S")
        .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
        .spawn()
    {
        Ok(_) => log::info!("Removing the OpenRetro install left by the rename"),
        Err(error) => log::warn!("Could not remove the OpenRetro install: {error}"),
    }
}

fn move_if_new_missing(old: &Path, new: &Path) {
    if !old.exists() || new.exists() {
        return;
    }
    match std::fs::rename(old, new) {
        Ok(()) => eprintln!("Moved {} to {}", old.display(), new.display()),
        Err(error) => eprintln!("Could not move {} to {}: {error}", old.display(), new.display()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn moves_the_old_database_once() {
        let dir = std::env::temp_dir().join(format!("lince-rebrand-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("openretro.sqlite"), b"old").unwrap();
        std::fs::write(dir.join("openretro.sqlite-wal"), b"wal").unwrap();
        migrate_database(&dir);
        assert_eq!(std::fs::read(dir.join("lince.sqlite")).unwrap(), b"old");
        assert_eq!(std::fs::read(dir.join("lince.sqlite-wal")).unwrap(), b"wal");
        assert!(!dir.join("openretro.sqlite").exists());

        // A database already under the new name is never replaced.
        std::fs::write(dir.join("openretro.sqlite"), b"stale").unwrap();
        migrate_database(&dir);
        assert_eq!(std::fs::read(dir.join("lince.sqlite")).unwrap(), b"old");
        std::fs::remove_dir_all(dir).unwrap();
    }
}
