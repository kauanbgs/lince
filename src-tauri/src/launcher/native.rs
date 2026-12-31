//! PC games: programs of their own, opened in their own window. Lince only
//! starts them and counts the time played; closing Lince leaves them running.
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
    let code = game.wait();
    let elapsed = timer.elapsed().as_secs() as i64;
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

/// A started game, with the processes it opens: many programs are only a
/// launcher that starts the real game and exits.
struct Running {
    child: Child,
    #[cfg(windows)]
    family: Option<job::Job>,
}
impl Running {
    /// Waits for the game to end, and returns its program's exit code.
    fn wait(&mut self) -> Option<i32> {
        let code = self.child.wait().ok().and_then(|status| status.code());
        #[cfg(windows)]
        while self.family.as_ref().is_some_and(|family| family.active() > 0) {
            std::thread::sleep(Duration::from_millis(500));
        }
        code
    }
}

fn start(program: &Path, args: &[String]) -> Result<Running> {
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
        child,
    })
}

/// A Windows job counts a process and all it starts. Unlike the one emulators
/// run in, closing it stops nothing.
#[cfg(windows)]
mod job {
    use std::{ffi::c_void, os::windows::io::AsRawHandle, process::Child};
    #[repr(C)]
    #[derive(Default)]
    struct Accounting {
        times: [i64; 4],
        page_faults: u32,
        total: u32,
        active: u32,
        terminated: u32,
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
        /// How many of the game's processes are running.
        pub fn active(&self) -> u32 {
            let mut data = Accounting::default();
            // 1: JobObjectBasicAccountingInformation.
            let read = unsafe {
                QueryInformationJobObject(
                    self.0,
                    1,
                    &mut data as *mut _ as *mut c_void,
                    std::mem::size_of::<Accounting>() as u32,
                    std::ptr::null_mut(),
                )
            };
            if read == 0 {
                0
            } else {
                data.active
            }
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
    #[test]
    fn a_launcher_that_exits_early_still_counts_the_game_it_opened() {
        let cmd = std::env::var("ComSpec").unwrap();
        // cmd starts ping (about 2 seconds) in the background and leaves.
        let args = ["/C", "start", "/B", "ping", "-n", "3", "127.0.0.1"].map(String::from);
        let timer = Instant::now();
        start(Path::new(&cmd), &args).unwrap().wait();
        assert!(timer.elapsed() >= Duration::from_millis(1500));
    }
}
