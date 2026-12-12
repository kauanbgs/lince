//! Kiosk games. Each kiosk of the Lince Arcade runs a game of its own, beside
//! the other kiosks and beside whatever the host is doing. The runtime opens
//! in a window of its own, sent behind the host's apps; visitors see it
//! through its shared frames and sound (`remote_play`) and play it on loopback
//! pad ports of its own. The PC's keyboard and controllers never reach it, and
//! its saves are kept apart from the host's.
use crate::database::{error, Result};
use std::collections::HashMap;
use std::io::Write;
use std::path::PathBuf;
use std::process::ChildStdin;
use std::sync::Mutex;
use tauri::Manager;

/// How many kiosks can run at once (KIOSK_SLOTS in kioskRooms.ts).
pub const SLOTS: u8 = 16;

pub fn valid(slot: u8) -> bool {
    (1..=SLOTS).contains(&slot)
}

/// Kiosk N's player 1 listens on this port: 55500 for the first kiosk, while
/// the PC's own game keeps 55400.
pub fn pad_port(slot: u8) -> u16 {
    crate::remote_play::REMOTE_PAD_BASE_PORT + 100 * u16::from(slot)
}

struct Game {
    id: String,
    title: String,
    platform: String,
    /// 0 until the runtime has started.
    pid: u32,
    stdin: Option<ChildStdin>,
}

#[derive(Default)]
pub struct KioskGames(Mutex<HashMap<u8, Game>>);

fn with<T>(app: &tauri::AppHandle, slot: u8, read: impl FnOnce(&Game) -> T) -> Option<T> {
    let games = app.state::<KioskGames>();
    let games = games.0.lock().ok()?;
    games.get(&slot).map(read)
}

/// The kiosk's running runtime, or 0.
pub fn pid(app: &tauri::AppHandle, slot: u8) -> u32 {
    with(app, slot, |game| game.pid).unwrap_or(0)
}

/// The title of the game the kiosk shows, once it runs.
pub fn title(app: &tauri::AppHandle, slot: u8) -> Option<String> {
    with(app, slot, |game| {
        (game.pid != 0).then(|| game.title.clone())
    })
    .flatten()
}

/// N64 games steer with the stick (see `input::dpad_as_stick`).
pub fn dpad_as_stick(app: &tauri::AppHandle, slot: u8) -> bool {
    with(app, slot, |game| game.platform == "n64").unwrap_or(false)
}

/// Holds the kiosk's place while its game opens and runs; dropping it frees it.
pub struct Claim {
    app: tauri::AppHandle,
    slot: u8,
    /// The window the host was using when the game started.
    #[cfg_attr(not(windows), allow(dead_code))]
    before: isize,
    #[cfg_attr(not(windows), allow(dead_code))]
    window: Option<isize>,
    /// When the game's sound on the PC was last silenced.
    #[cfg_attr(not(windows), allow(dead_code))]
    silenced: Option<std::time::Instant>,
}

pub fn claim(
    app: &tauri::AppHandle,
    slot: u8,
    id: &str,
    title: &str,
    platform: &str,
) -> Result<Claim> {
    if !valid(slot) {
        return Err("Quiosque inválido.".into());
    }
    let games = app.state::<KioskGames>();
    let mut games = games.0.lock().map_err(error)?;
    if games.contains_key(&slot) {
        return Err("Este quiosque já tem um jogo aberto.".into());
    }
    games.insert(
        slot,
        Game {
            id: id.into(),
            title: title.into(),
            platform: platform.into(),
            pid: 0,
            stdin: None,
        },
    );
    #[cfg(windows)]
    let before = crate::in_game::host::foreground();
    #[cfg(not(windows))]
    let before = 0;
    Ok(Claim {
        app: app.clone(),
        slot,
        before,
        window: None,
        silenced: None,
    })
}

impl Claim {
    pub fn started(&self, pid: u32, stdin: Option<ChildStdin>) {
        let games = self.app.state::<KioskGames>();
        let Ok(mut games) = games.0.lock() else {
            return;
        };
        if let Some(game) = games.get_mut(&self.slot) {
            game.pid = pid;
            game.stdin = stdin;
        }
    }

    /// Keeps the game's window behind the host's apps. A minimized runtime
    /// stops reading pads, so it is put back, still without taking the
    /// keyboard from the host.
    pub fn keep_back(&mut self, pid: u32) {
        #[cfg(windows)]
        {
            use crate::in_game::host;
            match self.window {
                None => {
                    if let Some(window) = host::kiosk_window(pid) {
                        self.window = Some(window);
                        host::send_back(window, self.before);
                    }
                }
                Some(window) if host::is_minimized(window) => host::send_back(window, 0),
                Some(_) => {}
            }
            // The visitor hears the game in the browser; the PC stays quiet. A new
            // speaker or headset gives the game a new sound session, so this repeats.
            if self.silenced.is_none_or(|at| at.elapsed() >= SILENCE_EVERY) {
                self.silenced = Some(std::time::Instant::now());
                if let Err(problem) = sound::silence(pid) {
                    log::warn!(
                        "Kiosk {}: could not silence the game on the PC: {problem}",
                        self.slot
                    );
                }
            }
        }
        #[cfg(not(windows))]
        let _ = pid;
    }
}

#[cfg(windows)]
const SILENCE_EVERY: std::time::Duration = std::time::Duration::from_secs(1);

/// Mutes a process's sound sessions in the Windows mixer, like Volume Mixer
/// does. The runtime shares the game's sound with the stream before it reaches
/// the speakers (patch 0008), so the visitor still hears it.
#[cfg(windows)]
pub(crate) mod sound {
    use windows::core::Interface;
    use windows::Win32::Media::Audio::{
        eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator,
        ISimpleAudioVolume, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    /// Mutes every sound session of `pid` on every speaker; how many it found.
    pub fn silence(pid: u32) -> windows::core::Result<usize> {
        let com = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.is_ok();
        let found = unsafe { mute_sessions(pid) };
        if com {
            unsafe { CoUninitialize() };
        }
        found
    }

    /// Whether `pid`'s sound sessions are muted; None when it has none.
    #[cfg(test)]
    pub fn muted(pid: u32) -> windows::core::Result<Option<bool>> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let manager: IAudioSessionManager2 = enumerator
                .GetDefaultAudioEndpoint(eRender, windows::Win32::Media::Audio::eConsole)?
                .Activate(CLSCTX_ALL, None)?;
            let sessions = manager.GetSessionEnumerator()?;
            for index in 0..sessions.GetCount()? {
                let session: IAudioSessionControl2 = sessions.GetSession(index)?.cast()?;
                if session.GetProcessId().ok() == Some(pid) {
                    let volume: ISimpleAudioVolume = session.cast()?;
                    return Ok(Some(volume.GetMute()?.as_bool()));
                }
            }
            Ok(None)
        }
    }

    unsafe fn mute_sessions(pid: u32) -> windows::core::Result<usize> {
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        let devices = enumerator.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
        let mut found = 0;
        for device in 0..devices.GetCount()? {
            let Ok(manager) = devices
                .Item(device)
                .and_then(|device| device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None))
            else {
                continue;
            };
            let sessions = manager.GetSessionEnumerator()?;
            for index in 0..sessions.GetCount()? {
                let Ok(session) = sessions
                    .GetSession(index)
                    .and_then(|session| session.cast::<IAudioSessionControl2>())
                else {
                    continue;
                };
                if session.GetProcessId().ok() != Some(pid) {
                    continue;
                }
                let volume: ISimpleAudioVolume = session.cast()?;
                if !volume.GetMute()?.as_bool() {
                    volume.SetMute(true, std::ptr::null())?;
                }
                found += 1;
            }
        }
        Ok(found)
    }
}

impl Drop for Claim {
    fn drop(&mut self) {
        let games = self.app.state::<KioskGames>();
        let removed = games.0.lock().map(|mut games| games.remove(&self.slot));
        drop(removed);
    }
}

/// The settings a kiosk's runtime reads after the game's own: its pad ports,
/// no keyboard or PC controller, and saves of its own.
pub fn config(app: &tauri::AppHandle, slot: u8) -> Result<PathBuf> {
    write_config(&app.path().app_data_dir().map_err(error)?, slot)
}

fn write_config(data: &std::path::Path, slot: u8) -> Result<PathBuf> {
    // Each kiosk keeps its own saves: the same game may run in two at once.
    let folder = data.join("kiosk").join(slot.to_string());
    let (saves, states) = (folder.join("saves"), folder.join("states"));
    for folder in [&saves, &states] {
        std::fs::create_dir_all(folder).map_err(error)?;
    }
    // Some cores save in the system folder (PS2 memory cards): a kiosk gets one
    // of its own, with the PC's BIOS but none of the PC's saves.
    let system = folder.join("system");
    mirror_system(&crate::launcher::bios::system_dir(data), &system)?;
    let mut text = format!(
        "network_remote_enable = \"true\"\nnetwork_remote_base_port = \"{}\"\n",
        pad_port(slot)
    );
    for player in 1..=4 {
        text.push_str(&format!(
            "network_remote_enable_user_p{player} = \"true\"\n"
        ));
    }
    text.push_str(concat!(
        "input_driver = \"null\"\n",
        "input_joypad_driver = \"null\"\n",
        "pause_nonactive = \"false\"\n",
        // Nobody watches the kiosk on this PC: waiting for the monitor only
        // delays each frame. The sound, muted here, still paces the game.
        "video_vsync = \"false\"\n",
        "audio_sync = \"true\"\n",
        "video_fullscreen = \"false\"\n",
        "video_windowed_fullscreen = \"false\"\n",
        "savestate_auto_save = \"false\"\n",
        "savestate_auto_load = \"false\"\n",
    ));
    text.push_str(&format!(
        "savefile_directory = \"{}\"\nsavestate_directory = \"{}\"\nsystem_directory = \"{}\"\n",
        saves.display(),
        states.display(),
        system.display()
    ));
    let folder = data.join("runtime-config");
    std::fs::create_dir_all(&folder).map_err(error)?;
    let path = folder.join(format!("kiosk-{slot}.cfg"));
    std::fs::write(&path, text).map_err(error)?;
    Ok(path)
}

/// The runtime a kiosk starts: the same program under another name, beside it
/// so it finds the same files. Windows remembers a program's mute by its path,
/// so the mute the kiosk sets (`sound::silence`) stays with this name and the
/// PC's own games keep their sound. Falls back to the runtime itself.
pub fn runtime(executable: &std::path::Path) -> PathBuf {
    #[cfg(windows)]
    {
        let Some(name) = executable.file_stem().and_then(|name| name.to_str()) else {
            return executable.to_path_buf();
        };
        let named = executable.with_file_name(format!("{name}-kiosk.exe"));
        if same_file(executable, &named) {
            return named;
        }
        // A runtime update replaced the program: point the name at the new one.
        // A kiosk still running the old one keeps it until its game ends.
        let _ = std::fs::remove_file(&named);
        if std::fs::hard_link(executable, &named).is_ok()
            || std::fs::copy(executable, &named).is_ok()
        {
            return named;
        }
        if named.exists() {
            log::warn!("Kiosk runtime is from an older update; it will be renewed later");
            return named;
        }
        log::warn!("Could not name the kiosk runtime apart; its sound may play on the PC");
    }
    executable.to_path_buf()
}

/// Whether two paths hold the same program: one linked file, or a copy of it.
#[cfg(windows)]
fn same_file(a: &std::path::Path, b: &std::path::Path) -> bool {
    match (std::fs::metadata(a), std::fs::metadata(b)) {
        (Ok(a), Ok(b)) => a.len() == b.len() && a.modified().ok() == b.modified().ok(),
        _ => false,
    }
}

/// Folders in the system folder that hold what games write: a kiosk starts
/// these empty, and the core makes new ones (a blank PS2 memory card).
const SYSTEM_SAVES: [&str; 2] = ["memcards", "cache"];
/// Smaller files are copied, not linked: a console's settings (a PS2's .nvm)
/// may be written while the game runs.
const LINK_FROM: u64 = 256 * 1024;

/// Fills a kiosk's system folder from the PC's: BIOS files are linked, so they
/// take no room, small files are copied, and saves are left out. Files the
/// kiosk already has are kept.
fn mirror_system(from: &std::path::Path, to: &std::path::Path) -> Result<()> {
    std::fs::create_dir_all(to).map_err(error)?;
    let Ok(entries) = std::fs::read_dir(from) else {
        return Ok(());
    };
    for entry in entries.flatten() {
        let (source, target) = (entry.path(), to.join(entry.file_name()));
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_dir() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if SYSTEM_SAVES.contains(&name.as_str()) {
                std::fs::create_dir_all(&target).map_err(error)?;
            } else {
                mirror_system(&source, &target)?;
            }
        } else if kind.is_file() && !target.exists() {
            let large = entry.metadata().is_ok_and(|meta| meta.len() >= LINK_FROM);
            if !(large && std::fs::hard_link(&source, &target).is_ok()) {
                std::fs::copy(&source, &target).map_err(error)?;
            }
        }
    }
    Ok(())
}

/// The kiosk runtime's log, beside the PC game's (`diagnosis::session_log`).
pub fn log(data: &std::path::Path, slot: u8) -> Result<PathBuf> {
    let directory = data.join("logs");
    std::fs::create_dir_all(&directory).map_err(error)?;
    Ok(directory.join(format!("kiosk-{slot}.log")))
}

/// Opens a game in a kiosk. Settles when the game closes, like `launch_game`.
#[tauri::command]
pub async fn kiosk_launch(app: tauri::AppHandle, slot: u8, id: String) -> Result<i64> {
    if !valid(slot) {
        return Err("Quiosque inválido.".into());
    }
    crate::launcher::launch_game(app, id, None, None, None, Some(slot)).await
}

/// The id of the game the kiosk runs, once it has started.
#[tauri::command]
pub fn kiosk_running(app: tauri::AppHandle, slot: u8) -> Option<String> {
    with(&app, slot, |game| (game.pid != 0).then(|| game.id.clone())).flatten()
}

/// Asks the kiosk's game to close. Returns whether one was running.
#[tauri::command]
pub fn kiosk_quit(app: tauri::AppHandle, slot: u8) -> Result<bool> {
    let games = app.state::<KioskGames>();
    let mut games = games.0.lock().map_err(error)?;
    let Some(game) = games.get_mut(&slot).filter(|game| game.pid != 0) else {
        log::info!("Kiosk {slot}: no game to close");
        return Ok(false);
    };
    let asked = game
        .stdin
        .as_mut()
        .is_some_and(|stdin| writeln!(stdin, "QUIT").and_then(|_| stdin.flush()).is_ok());
    log::info!("Kiosk {slot}: closing {} (asked: {asked})", game.title);
    if !asked {
        stop(game.pid);
        return Ok(true);
    }
    // A game that ignores the request still ends: the next visitor must not wait.
    let (app, pid) = (app.clone(), game.pid);
    stop_later(pid, QUIT_GRACE, move || self::pid(&app, slot) == pid);
    Ok(true)
}

/// Ends a runtime that cannot be asked to close.
/// How long a game asked to quit has before it is stopped.
const QUIT_GRACE: std::time::Duration = std::time::Duration::from_secs(10);

/// Stops the game after `grace` if `still_open` says the kiosk still runs it.
fn stop_later(
    pid: u32,
    grace: std::time::Duration,
    still_open: impl FnOnce() -> bool + Send + 'static,
) -> std::thread::JoinHandle<()> {
    std::thread::spawn(move || {
        std::thread::sleep(grace);
        if still_open() {
            log::warn!("Kiosk game {pid} did not close when asked; stopping it");
            stop(pid);
        }
    })
}

fn stop(pid: u32) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/F"])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
    #[cfg(not(windows))]
    {
        let _ = std::process::Command::new("kill")
            .arg(pid.to_string())
            .status();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Run by hand with a game playing sound: LINCE_SILENCE_PID=<pid>.
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn silences_a_running_game() {
        let pid = std::env::var("LINCE_SILENCE_PID").unwrap().parse().unwrap();
        assert!(
            sound::silence(pid).unwrap() > 0,
            "no sound session for {pid}"
        );
    }

    /// Run by hand: LINCE_SILENCE_PID=<pid> of a game opened outside a kiosk.
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn a_game_outside_a_kiosk_keeps_its_sound() {
        let pid = std::env::var("LINCE_SILENCE_PID").unwrap().parse().unwrap();
        assert_eq!(sound::muted(pid).unwrap(), Some(false));
    }

    #[cfg(windows)]
    fn ignoring_quit() -> std::process::Child {
        // Waits about 30 s and reads nothing: like a game that ignores QUIT.
        std::process::Command::new("ping")
            .args(["-n", "30", "127.0.0.1"])
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::null())
            .spawn()
            .unwrap()
    }

    #[cfg(windows)]
    #[test]
    fn a_game_that_ignores_quit_is_stopped_after_the_grace() {
        let mut game = ignoring_quit();
        let grace = std::time::Duration::from_millis(300);
        stop_later(game.id(), grace, || true).join().unwrap();
        let started = std::time::Instant::now();
        while game.try_wait().unwrap().is_none() {
            assert!(started.elapsed().as_secs() < 5, "the game kept running");
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
    }

    #[cfg(windows)]
    #[test]
    fn a_game_no_longer_in_the_kiosk_is_left_alone() {
        let mut game = ignoring_quit();
        let grace = std::time::Duration::from_millis(100);
        stop_later(game.id(), grace, || false).join().unwrap();
        std::thread::sleep(std::time::Duration::from_millis(500));
        assert!(game.try_wait().unwrap().is_none());
        let _ = game.kill();
    }

    #[test]
    fn a_kiosk_system_folder_has_the_bios_but_not_the_pc_saves() {
        let root = std::env::temp_dir().join(format!("lince-kiosk-system-{}", std::process::id()));
        let (pc, kiosk) = (root.join("system"), root.join("kiosk"));
        let bios = pc.join("pcsx2").join("bios");
        std::fs::create_dir_all(&bios).unwrap();
        std::fs::create_dir_all(pc.join("pcsx2").join("memcards")).unwrap();
        std::fs::write(bios.join("ps2.bin"), vec![7u8; LINK_FROM as usize]).unwrap();
        std::fs::write(bios.join("ps2.nvm"), b"pc").unwrap();
        std::fs::write(
            pc.join("pcsx2").join("memcards").join("Mcd001.ps2"),
            b"pc save",
        )
        .unwrap();
        mirror_system(&pc, &kiosk).unwrap();

        let mirrored = kiosk.join("pcsx2");
        assert_eq!(
            std::fs::read(mirrored.join("bios").join("ps2.bin"))
                .unwrap()
                .len(),
            LINK_FROM as usize
        );
        assert!(mirrored.join("memcards").is_dir());
        assert!(!mirrored.join("memcards").join("Mcd001.ps2").exists());
        // The kiosk's console settings are its own copy.
        std::fs::write(mirrored.join("bios").join("ps2.nvm"), b"kiosk").unwrap();
        assert_eq!(std::fs::read(bios.join("ps2.nvm")).unwrap(), b"pc");
        // A second run keeps what the kiosk changed.
        mirror_system(&pc, &kiosk).unwrap();
        assert_eq!(
            std::fs::read(mirrored.join("bios").join("ps2.nvm")).unwrap(),
            b"kiosk"
        );
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn each_kiosk_saves_apart_and_ignores_the_pc_keyboard() {
        let data = std::env::temp_dir().join(format!("lince-kiosk-config-{}", std::process::id()));
        let read = |slot| std::fs::read_to_string(write_config(&data, slot).unwrap()).unwrap();
        let (one, two) = (read(1), read(2));
        let saves = |slot: u8| data.join("kiosk").join(slot.to_string()).join("saves");
        assert!(one.contains(&format!("savefile_directory = \"{}\"", saves(1).display())));
        assert!(two.contains(&format!("savefile_directory = \"{}\"", saves(2).display())));
        assert!(saves(1).is_dir() && saves(2).is_dir());
        assert!(one.contains("network_remote_base_port = \"55500\""));
        assert!(two.contains("network_remote_base_port = \"55600\""));
        assert!(one.contains("input_driver = \"null\""));
        let system = data.join("kiosk").join("1").join("system");
        assert!(one.contains(&format!("system_directory = \"{}\"", system.display())));
        let _ = std::fs::remove_dir_all(&data);
    }

    #[cfg(windows)]
    #[test]
    fn the_kiosk_runtime_is_the_same_program_under_its_own_name() {
        let folder =
            std::env::temp_dir().join(format!("lince-kiosk-runtime-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        let program = folder.join("retroarch.exe");
        std::fs::write(&program, "v1").unwrap();
        let kiosk = runtime(&program);
        assert_eq!(kiosk, folder.join("retroarch-kiosk.exe"));
        assert_eq!(std::fs::read(&kiosk).unwrap(), b"v1");
        assert_eq!(runtime(&program), kiosk);

        // An update writes a new program in place of the old one.
        std::fs::remove_file(&program).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        std::fs::write(&program, "v2!").unwrap();
        assert_eq!(std::fs::read(runtime(&program)).unwrap(), b"v2!");
        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn each_kiosk_has_pad_ports_apart_from_the_pc_and_the_others() {
        let ports: Vec<u16> = (1..=SLOTS).map(pad_port).collect();
        assert_eq!(ports[..3], [55500, 55600, 55700]);
        assert_eq!(ports.last(), Some(&57000));
        // Netplay keeps its own port.
        assert!(ports
            .iter()
            .all(|port| !(*port..*port + 4).contains(&55435)));
        // Four players each: no kiosk reaches the next one's ports.
        assert!(ports.windows(2).all(|pair| pair[1] - pair[0] >= 4));
        assert!(!valid(0) && valid(1) && valid(SLOTS) && !valid(SLOTS + 1));
    }
}
