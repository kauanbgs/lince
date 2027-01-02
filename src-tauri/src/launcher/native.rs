//! PC games: programs of their own, opened in their own window. Lince only
//! starts them, counts the time played and tells Party and phones which window
//! to show; closing Lince leaves them running.
use super::plain_path;
use crate::{
    database::{error, Database, Result},
    filesystem,
};
use rusqlite::params;
use std::{
    path::Path,
    process::{Child, Command},
    time::Instant,
};
#[cfg(windows)]
use std::time::Duration;
use tauri::{Emitter, Manager};

/// What Windows exits with when a DLL the game needs is not installed.
const MISSING_DLL: i32 = 0xC000_0135_u32 as i32;

pub fn play(app: &tauri::AppHandle, id: &str) -> Result<i64> {
    let db = app.state::<Database>();
    let entry = crate::database::library(&*db.read()?)?
        .into_iter()
        .find(|entry| entry.item.id == id)
        .ok_or("This game is no longer in your library.")?;
    let program = filesystem::canonical_file(&entry.item.source_path)?;
    // One game at a time: Party and phones see and control the running one.
    let shown = crate::in_game::reserve(app, id, &entry.game.title, 0)?;
    crate::remote_play::input::set_platform(&entry.item.platform_id);
    #[cfg(windows)]
    let _pads = pads(app);
    let session = uuid::Uuid::new_v4().to_string();
    let started = chrono::Utc::now();
    db.0.lock()
        .map_err(error)?
        .execute(
            "INSERT INTO play_sessions(id,library_item_id,started_at) VALUES(?1,?2,?3)",
            params![session, id, started.to_rfc3339()],
        )
        .map_err(|_| "This game already has an active session. Close it before launching again.".to_string())?;
    let mut game = match start(&program, &entry.item.runtime_args) {
        Ok(game) => game,
        Err(message) => {
            db.0.lock()
                .map_err(error)?
                .execute("DELETE FROM play_sessions WHERE id=?1", [&session])
                .map_err(error)?;
            return Err(message);
        }
    };
    db.0.lock()
        .map_err(error)?
        .execute(
            "UPDATE library_items SET last_played_at=?1 WHERE id=?2",
            params![started.to_rfc3339(), id],
        )
        .map_err(error)?;
    let _ = app.emit("game-started", id);
    let unlocks = crate::pc_achievements::Watch::start(app, id);
    crate::discord::game_started(
        app,
        crate::discord::activity(
            &entry.game.title,
            &entry.item.platform_id,
            entry.game.cover_url.as_deref(),
            started.timestamp(),
        ),
    );
    log::info!("Started PC game session {session}");
    let timer = Instant::now();
    let (code, ended) = game.wait(&shown);
    let elapsed = ended.duration_since(timer).as_secs() as i64;
    drop(shown);
    drop(unlocks);
    crate::discord::game_finished(app);
    {
        let mut conn = db.0.lock().map_err(error)?;
        let tx = conn.transaction().map_err(error)?;
        tx.execute(
            "UPDATE play_sessions SET finished_at=?1,duration=?2,exit_code=?3 WHERE id=?4",
            params![chrono::Utc::now().to_rfc3339(), elapsed, code, session],
        )
        .map_err(error)?;
        tx.execute(
            "UPDATE library_items SET playtime=playtime+?1 WHERE id=?2",
            params![elapsed, id],
        )
        .map_err(error)?;
        tx.commit().map_err(error)?;
    }
    let _ = app.emit("game-finished", id);
    // Games exit with any code they like; only this one says they never ran.
    if code == Some(MISSING_DLL) {
        return Err("Falta um componente do Windows para este jogo, como o Visual C++ ou o DirectX. Instale-o e tente de novo.".into());
    }
    Ok(elapsed)
}

/// Phones and Party guests as virtual Xbox 360 pads, plugged in as each starts
/// to play. With nobody able to join yet, the driver is used if it is there
/// but not installed for it. The game opens either way: without the pads,
/// guests still watch it.
#[cfg(windows)]
fn pads(app: &tauri::AppHandle) -> Option<crate::remote_play::vigem::Session> {
    use crate::remote_play::vigem::Session;
    if !crate::remote_play::running(app) && !crate::in_game::party_input(app) {
        return Session::start().map(Session::for_pc_game).ok();
    }
    Session::start_installing(app)
        .map(Session::for_pc_game)
        .map_err(|message| {
            log::warn!("Virtual pads unavailable: {message}");
            let _ = app.emit("guest-pads-unavailable", ());
        })
        .ok()
}

/// What a wait tells about a game's windows: the running session, or nothing
/// in tests.
trait Shown {
    fn follow(&self, window: Option<(isize, u32)>);
}
impl Shown for crate::in_game::SessionGuard {
    #[cfg_attr(not(windows), allow(unused_variables))]
    fn follow(&self, window: Option<(isize, u32)>) {
        #[cfg(windows)]
        crate::in_game::SessionGuard::follow(self, window);
    }
}

/// How long a game that had a window may be without one. Launchers close
/// theirs while the game loads, and some then stay in the tray for good.
#[cfg(windows)]
const WINDOWLESS: Duration = Duration::from_secs(60);

/// A started game, with the processes it opens: many programs are only a
/// launcher that starts the real game and exits.
struct Running {
    child: Child,
    #[cfg(windows)]
    family: Option<job::Job>,
    /// The game's folder and when it was started (see `folder::pids`).
    #[cfg(windows)]
    origin: (std::path::PathBuf, u64),
}
impl Running {
    /// Waits for the game to end, and returns its program's exit code and
    /// when it ended.
    #[cfg(windows)]
    fn wait(&mut self, shown: &impl Shown) -> (Option<i32>, Instant) {
        let mut code = None;
        let mut window = None;
        let mut seen: Option<Instant> = None;
        let started = Instant::now();
        let mut reported = false;
        // Listing every process costs more than reading the job.
        let mut nearby = (Instant::now() - Duration::from_secs(10), Vec::new());
        loop {
            let exited = match self.child.try_wait() {
                Ok(Some(status)) => {
                    code = status.code();
                    true
                }
                Ok(None) => false,
                Err(_) => true,
            };
            let mut pids = self.family.as_ref().map(job::Job::pids).unwrap_or_default();
            if !exited && !pids.contains(&self.child.id()) {
                pids.push(self.child.id());
            }
            if pids.is_empty() || nearby.0.elapsed() > Duration::from_secs(2) {
                nearby = (Instant::now(), folder::pids(&self.origin.0, self.origin.1));
            }
            pids.extend(nearby.1.iter().filter(|pid| !pids.contains(pid)).copied().collect::<Vec<_>>());
            if pids.is_empty() {
                return (code, Instant::now());
            }
            let found = crate::in_game::host::game_window(&pids, window);
            if let Some((shown, pid)) = found.filter(|(shown, _)| Some(*shown) != window) {
                log::info!("The PC game shows window {shown:#x} of process {pid}");
            }
            if found.is_none() && !reported && started.elapsed() > Duration::from_secs(20) {
                reported = true;
                log::warn!("The PC game shows no window; its processes: {pids:?}");
            }
            window = found.map(|(window, _)| window);
            shown.follow(found);
            if found.is_some() {
                seen = Some(Instant::now());
            } else if let Some(last) = seen.filter(|last| last.elapsed() > WINDOWLESS) {
                return (code, last);
            }
            std::thread::sleep(Duration::from_millis(500));
        }
    }
    #[cfg(not(windows))]
    fn wait(&mut self, shown: &impl Shown) -> (Option<i32>, Instant) {
        shown.follow(None);
        let code = self.child.wait().ok().and_then(|status| status.code());
        (code, Instant::now())
    }
}

fn start(program: &Path, args: &[String]) -> Result<Running> {
    #[cfg(windows)]
    let origin = (
        program.parent().map(Path::to_path_buf).unwrap_or_default(),
        folder::now(),
    );
    // Many games cannot read Windows' long `\\?\` form of a path.
    let path = plain_path(program);
    let folder = plain_path(program.parent().ok_or("Invalid game directory.")?);
    #[cfg(windows)]
    let mut command = Command::new(&path);
    #[cfg(not(windows))]
    let mut command = {
        let mut command = Command::new("wine");
        command.arg(&path);
        command
    };
    command.args(args).current_dir(folder);
    let child = match command.spawn() {
        // The program asks for administrator rights, which an app without
        // them cannot give: most games play without them.
        #[cfg(windows)]
        Err(e) if e.raw_os_error() == Some(740) => {
            command.env("__COMPAT_LAYER", "RunAsInvoker").spawn()
        }
        other => other,
    };
    let child = child.map_err(|e| {
        log::warn!("PC game did not start: {e}");
        if !cfg!(windows) && e.kind() == std::io::ErrorKind::NotFound {
            "Instale o Wine para abrir jogos de PC no Linux.".to_string()
        } else {
            format!("Não foi possível abrir o jogo: {e}")
        }
    })?;
    Ok(Running {
        #[cfg(windows)]
        family: job::Job::around(&child),
        #[cfg(windows)]
        origin,
        child,
    })
}

/// Programs of the game's folder opened since it started. One that Windows
/// opens as administrator, or a service opens for the launcher, is outside the
/// job; it is still the game.
#[cfg(windows)]
mod folder {
    use std::{
        ffi::c_void,
        path::{Path, PathBuf},
    };
    #[repr(C)]
    #[derive(Default, Clone, Copy)]
    struct FileTime {
        low: u32,
        high: u32,
    }
    impl FileTime {
        fn value(self) -> u64 {
            u64::from(self.high) << 32 | u64::from(self.low)
        }
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetSystemTimeAsFileTime(time: *mut FileTime);
        fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut c_void;
        fn GetProcessTimes(
            process: *mut c_void,
            created: *mut FileTime,
            ended: *mut FileTime,
            kernel: *mut FileTime,
            user: *mut FileTime,
        ) -> i32;
        fn QueryFullProcessImageNameW(process: *mut c_void, flags: u32, name: *mut u16, size: *mut u32) -> i32;
        fn K32EnumProcesses(pids: *mut u32, size: u32, needed: *mut u32) -> i32;
        fn CloseHandle(handle: *mut c_void) -> i32;
    }
    /// Reads even programs running as administrator.
    const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;

    pub fn now() -> u64 {
        let mut time = FileTime::default();
        unsafe { GetSystemTimeAsFileTime(&mut time) };
        time.value()
    }

    /// A process's program and when it started, while it runs.
    fn process(pid: u32) -> Option<(PathBuf, u64)> {
        let mut times = [FileTime::default(); 4];
        let mut name = [0u16; 1024];
        let mut size = name.len() as u32;
        let read = unsafe {
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if process.is_null() {
                return None;
            }
            let [created, ended, kernel, user] = &mut times;
            let read = GetProcessTimes(process, created, ended, kernel, user) != 0
                && QueryFullProcessImageNameW(process, 0, name.as_mut_ptr(), &mut size) != 0;
            CloseHandle(process);
            read
        };
        // A process that ended has its end time set.
        (read && times[1].value() == 0)
            .then(|| (String::from_utf16_lossy(&name[..size as usize]).into(), times[0].value()))
    }

    /// Paths as Windows compares them, with short names ("RUNNER~1") in full:
    /// Windows names a program the way it was opened.
    fn plain(path: &Path) -> PathBuf {
        let full = std::fs::canonicalize(path).unwrap_or_else(|_| path.into());
        super::plain_path(&full).to_lowercase().into()
    }

    pub fn pids(folder: &Path, since: u64) -> Vec<u32> {
        let mut all = vec![0u32; 4096];
        let mut needed = 0;
        let size = std::mem::size_of_val(&all[..]) as u32;
        if folder.as_os_str().is_empty() || unsafe { K32EnumProcesses(all.as_mut_ptr(), size, &mut needed) } == 0 {
            return Vec::new();
        }
        all.truncate(needed as usize / 4);
        let folder = plain(folder);
        let own = std::process::id();
        all.retain(|pid| {
            *pid != 0
                && *pid != own
                && process(*pid).is_some_and(|(program, started)| started >= since && plain(&program).starts_with(&folder))
        });
        all
    }
}

/// A Windows job counts a process and all it starts. Unlike the one emulators
/// run in, closing it stops nothing.
#[cfg(windows)]
mod job {
    use std::{ffi::c_void, os::windows::io::AsRawHandle, process::Child};
    /// More processes than any game runs.
    const MOST: usize = 256;
    #[repr(C)]
    struct Processes {
        assigned: u32,
        listed: u32,
        ids: [usize; MOST],
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn CreateJobObjectW(attributes: *const c_void, name: *const u16) -> *mut c_void;
        fn AssignProcessToJobObject(job: *mut c_void, process: *mut c_void) -> i32;
        fn QueryInformationJobObject(
            job: *mut c_void,
            class: i32,
            data: *mut c_void,
            size: u32,
            returned: *mut u32,
        ) -> i32;
        fn CloseHandle(handle: *mut c_void) -> i32;
    }
    pub struct Job(*mut c_void);
    impl Job {
        /// None when Windows refuses: then only the program itself is timed.
        pub fn around(child: &Child) -> Option<Self> {
            let handle = unsafe { CreateJobObjectW(std::ptr::null(), std::ptr::null()) };
            if handle.is_null() {
                return None;
            }
            let job = Self(handle);
            (unsafe { AssignProcessToJobObject(job.0, child.as_raw_handle()) } != 0).then_some(job)
        }
        /// The game's processes that are running.
        pub fn pids(&self) -> Vec<u32> {
            let mut data = Processes {
                assigned: 0,
                listed: 0,
                ids: [0; MOST],
            };
            // 3: JobObjectBasicProcessIdList. With more than fit, it fails
            // but still fills the list.
            unsafe {
                QueryInformationJobObject(
                    self.0,
                    3,
                    &mut data as *mut _ as *mut c_void,
                    std::mem::size_of::<Processes>() as u32,
                    std::ptr::null_mut(),
                )
            };
            let listed = (data.listed as usize).min(MOST);
            data.ids[..listed].iter().map(|id| *id as u32).collect()
        }
    }
    impl Drop for Job {
        fn drop(&mut self) {
            unsafe {
                CloseHandle(self.0);
            }
        }
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    struct Nobody;
    impl Shown for Nobody {
        fn follow(&self, _: Option<(isize, u32)>) {}
    }
    #[test]
    fn finds_the_games_programs_that_are_outside_its_job() {
        let folder = std::env::temp_dir().join(format!("lince-game-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&folder).unwrap();
        let program = folder.join("Game.exe");
        // A copy of cmd, which stays open waiting for its input.
        std::fs::copy(std::env::var("ComSpec").unwrap(), &program).unwrap();
        let since = folder::now();
        let mut game = Command::new(&program).stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::null()).spawn().unwrap();
        // The long form is how the library keeps paths.
        let kept = std::fs::canonicalize(&folder).unwrap();
        assert_eq!(folder::pids(&kept, since), [game.id()]);
        // One that was already running is not this game's.
        assert!(folder::pids(&kept, folder::now()).is_empty());
        game.kill().unwrap();
        game.wait().unwrap();
        assert!(folder::pids(&kept, since).is_empty());
        let _ = std::fs::remove_dir_all(folder);
    }
    #[test]
    fn a_launcher_that_exits_early_still_counts_the_game_it_opened() {
        // In its own folder: in Windows' own, every program opened meanwhile
        // (by other tests too) would count as this game.
        let folder = std::env::temp_dir().join(format!("lince-launcher-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&folder).unwrap();
        let cmd = folder.join("Launcher.exe");
        std::fs::copy(std::env::var("ComSpec").unwrap(), &cmd).unwrap();
        // cmd starts ping (about 2 seconds) in the background and leaves.
        let args = ["/C", "start", "/B", "ping", "-n", "3", "127.0.0.1"].map(String::from);
        let timer = Instant::now();
        start(&cmd, &args).unwrap().wait(&Nobody);
        assert!(timer.elapsed() >= Duration::from_millis(1500));
        let _ = std::fs::remove_dir_all(folder);
    }
}
