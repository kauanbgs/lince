//! Why a runtime session failed, read from the runtime's own log and exit
//! code, in words a player can act on. Each session writes `logs/runtime.log`
//! in Lince's data folder; the one before is kept as `runtime-previous.log`.
//!
//! OpenGL is the runtime's video driver. A PC whose graphics driver offers no
//! usable OpenGL, like Windows' basic display driver with its software
//! OpenGL 1.1 ("GDI Generic"), switches to Direct3D 11 for good, and the
//! interface launches the game again on its own.
//!
//! Nintendo 64 games draw with GLideN64, which asks OpenGL for more than the
//! runtime itself does. When the video fails in one of them, N64 switches to
//! drawing on the CPU (Angrylion) for good, before anything else is blamed,
//! and the interface launches the game again.
use crate::database::{error, Result};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::{Path, PathBuf};

/// Starts an error the interface answers by launching the game again.
pub const VIDEO_FALLBACK: &str = "VIDEO_FALLBACK";
const DRIVER_KEY: &str = "runtime_video_driver";
const N64_SOFTWARE_KEY: &str = "runtime_n64_software";
pub const OPENGL: &str = "gl";
pub const DIRECT3D11: &str = "d3d11";

/// The video driver this PC uses for the runtime. Linux has no Direct3D, so
/// its runtime always draws with OpenGL.
pub fn video_driver(conn: &Connection) -> String {
    if !cfg!(windows) {
        return OPENGL.into();
    }
    setting(conn, DRIVER_KEY)
        .filter(|driver| driver == DIRECT3D11)
        .unwrap_or_else(|| OPENGL.into())
}

/// Whether N64 games draw on the CPU on this PC: once GLideN64 failed, or
/// whenever the runtime uses Direct3D 11, which GLideN64 cannot draw with.
pub fn n64_software(conn: &Connection) -> bool {
    video_driver(conn) == DIRECT3D11 || setting(conn, N64_SOFTWARE_KEY).as_deref() == Some("1")
}

fn setting(conn: &Connection, key: &str) -> Option<String> {
    conn.query_row("SELECT value FROM settings WHERE key=?1", [key], |r| r.get(0))
        .optional()
        .ok()
        .flatten()
}

fn set_setting(conn: &Connection, key: &str, value: &str) -> Result<()> {
    conn.execute(
        "INSERT INTO settings(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        params![key, value],
    )
    .map_err(error)?;
    Ok(())
}

fn set_video_driver(conn: &Connection, driver: &str) -> Result<()> {
    set_setting(conn, DRIVER_KEY, driver)
}

/// The runtime created an OpenGL 3 or newer context, so the graphics driver
/// works: what failed asked OpenGL for something it refused.
fn opengl_started(log: &str) -> bool {
    log.lines().any(|line| {
        line.split_once("[GL] Version: ")
            .and_then(|(_, version)| version.split('.').next()?.trim().parse::<u32>().ok())
            .is_some_and(|major| major >= 3)
    })
}

/// The log file for a new session, keeping the previous session's beside it.
pub fn session_log(data: &Path) -> Result<PathBuf> {
    let directory = data.join("logs");
    std::fs::create_dir_all(&directory).map_err(error)?;
    let log = directory.join("runtime.log");
    if log.exists() {
        let _ = std::fs::rename(&log, directory.join("runtime-previous.log"));
    }
    Ok(log)
}

#[derive(Debug, PartialEq)]
pub enum Failure {
    /// The video driver could not start or crashed while starting.
    Video,
    Core,
    Content,
    /// Windows could not find a file the runtime or its core needs.
    MissingFile,
    Crash,
    Unknown,
}

/// Windows reports a crash as an NTSTATUS error code, 0xC0000000 and above.
fn crashed(code: Option<i32>) -> bool {
    code.is_some_and(|code| (code as u32) >= 0xC000_0000)
}

const STATUS_DLL_NOT_FOUND: u32 = 0xC000_0135;

pub fn classify(log: &str, code: Option<i32>) -> Failure {
    if log.contains("Cannot open video driver")
        || log.contains("Cannot open threaded video driver")
        || log.contains("Renderer: GDI Generic")
        || log.contains("win32_set_video_mode failed")
    {
        return Failure::Video;
    }
    if log.contains("Failed to open libretro core") {
        return Failure::Core;
    }
    if log.contains("Failed to load content") || log.contains("Could not read content file") {
        return Failure::Content;
    }
    if code.is_some_and(|code| code as u32 == STATUS_DLL_NOT_FOUND) {
        return Failure::MissingFile;
    }
    // A crash right after the video driver's last words happened while it started.
    let last = log
        .lines()
        .rev()
        .find(|line| !line.trim().is_empty())
        .unwrap_or_default();
    if crashed(code)
        && ["[GL]", "[WGL]", "[Video]", "[D3D11]", "[DXGI]"]
            .iter()
            .any(|tag| last.contains(tag))
    {
        return Failure::Video;
    }
    if crashed(code) {
        return Failure::Crash;
    }
    Failure::Unknown
}

fn read_log(log: &Path) -> String {
    std::fs::read(log)
        .map(|bytes| String::from_utf8_lossy(&bytes).into_owned())
        .unwrap_or_default()
}

/// The message for a failed session. `fallback` is the plain message used
/// when the log shows nothing specific. A video failure in an N64 game first
/// switches N64 to drawing on the CPU; one on OpenGL otherwise switches this
/// Windows PC to Direct3D 11. Both ask the interface to try again.
pub fn explain(
    conn: &Connection,
    platform: &str,
    log: &Path,
    code: Option<i32>,
    fallback: String,
) -> String {
    let driver = video_driver(conn);
    let details = log.display();
    let text = read_log(log);
    match classify(&text, code) {
        Failure::Video if platform == "n64" && !n64_software(conn) => {
            match set_setting(conn, N64_SOFTWARE_KEY, "1") {
                Ok(()) => {
                    log::warn!("GLideN64 failed in the runtime; N64 now draws with Angrylion");
                    format!("{VIDEO_FALLBACK}: O vídeo acelerado do Nintendo 64 não abriu neste PC. O Lince vai desenhar os jogos de N64 pelo processador a partir de agora.")
                }
                Err(_) => fallback,
            }
        }
        Failure::Video if !cfg!(windows) && opengl_started(&text) => format!(
            "O OpenGL deste PC abriu, mas o emulador não conseguiu desenhar o jogo com ele. Os drivers de vídeo parecem estar em ordem: envie este log ao suporte do Lince. Detalhes em {details}"
        ),
        Failure::Video if !cfg!(windows) => format!(
            "O driver de vídeo deste PC não conseguiu abrir o jogo com OpenGL. Instale os drivers de vídeo da sua distribuição (Mesa, ou o driver da NVIDIA) e tente de novo. Detalhes em {details}"
        ),
        Failure::Video if driver == OPENGL => match set_video_driver(conn, DIRECT3D11) {
            Ok(()) => {
                log::warn!("OpenGL failed in the runtime; switching to Direct3D 11");
                format!("{VIDEO_FALLBACK}: O vídeo deste PC não funcionou com OpenGL. O Lince vai usar Direct3D 11 a partir de agora.")
            }
            Err(_) => fallback,
        },
        Failure::Video => format!(
            "O driver de vídeo deste PC não conseguiu abrir o jogo, nem com OpenGL nem com Direct3D 11. Instale o driver mais recente da sua placa de vídeo pelo site da NVIDIA, AMD ou Intel. Detalhes em {details}"
        ),
        Failure::Core => format!(
            "O núcleo do emulador para este console não pôde ser carregado. Reinstale o emulador em Emuladores. Detalhes em {details}"
        ),
        Failure::Content => format!(
            "O emulador não conseguiu ler este jogo. O arquivo pode estar corrompido ou em um formato não suportado. Detalhes em {details}"
        ),
        Failure::MissingFile => format!(
            "Falta um arquivo do Windows de que o emulador precisa. Atualize o Windows e tente de novo. Detalhes em {details}"
        ),
        Failure::Crash => format!(
            "O emulador travou durante o jogo. Sua sessão foi salva. Detalhes em {details}"
        ),
        Failure::Unknown => fallback,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ACCESS_VIOLATION: i32 = 0xC000_0005u32 as i32;

    #[test]
    fn video_failures_are_recognized() {
        assert_eq!(
            classify("[Video] Cannot open video driver. Exiting...\n", Some(1)),
            Failure::Video
        );
        assert_eq!(
            classify(
                "[GL] Vendor: Microsoft Corporation, Renderer: GDI Generic.\n",
                Some(1)
            ),
            Failure::Video
        );
        // A crash while the driver was still starting.
        assert_eq!(
            classify(
                "[Core] Loading...\n[GL] Version: 1.1.0.\n",
                Some(ACCESS_VIOLATION)
            ),
            Failure::Video
        );
    }

    #[test]
    fn other_failures_keep_their_cause() {
        assert_eq!(
            classify("[Core] Failed to open libretro core\n", Some(1)),
            Failure::Core
        );
        assert_eq!(
            classify("Failed to load content.\n", Some(1)),
            Failure::Content
        );
        assert_eq!(
            classify("", Some(0xC000_0135u32 as i32)),
            Failure::MissingFile
        );
        // A crash long after the video started is the core's, not the driver's.
        assert_eq!(
            classify(
                "[GL] Version: 4.6.\n[Audio] Started.\n",
                Some(ACCESS_VIOLATION)
            ),
            Failure::Crash
        );
        assert_eq!(classify("[GL] Version: 4.6.\n", Some(1)), Failure::Unknown);
    }

    #[cfg(windows)]
    #[test]
    fn opengl_failure_switches_to_direct3d_once() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)")
            .unwrap();
        let dir =
            std::env::temp_dir().join(format!("lince-diagnosis-{}", uuid::Uuid::new_v4()));
        let log = session_log(&dir).unwrap();
        std::fs::write(&log, "[Video] Cannot open video driver. Exiting...\n").unwrap();
        assert_eq!(video_driver(&conn), OPENGL);
        let first = explain(&conn, "snes", &log, Some(1), "falhou".into());
        assert!(first.starts_with(VIDEO_FALLBACK), "{first}");
        assert_eq!(video_driver(&conn), DIRECT3D11);
        // Direct3D 11 failing too ends with advice, not another retry.
        let second = explain(&conn, "snes", &log, Some(1), "falhou".into());
        assert!(
            !second.starts_with(VIDEO_FALLBACK) && second.contains("driver"),
            "{second}"
        );
        let _ = std::fs::remove_dir_all(dir);
    }

    #[cfg(not(windows))]
    #[test]
    fn linux_keeps_opengl_and_explains_the_driver() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)")
            .unwrap();
        let dir =
            std::env::temp_dir().join(format!("lince-diagnosis-{}", uuid::Uuid::new_v4()));
        let log = session_log(&dir).unwrap();
        std::fs::write(&log, "[Video] Cannot open video driver. Exiting...\n").unwrap();
        let message = explain(&conn, "snes", &log, Some(1), "falhou".into());
        assert!(!message.starts_with(VIDEO_FALLBACK) && message.contains("Mesa"), "{message}");
        assert_eq!(video_driver(&conn), OPENGL);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn opengl_started_reads_the_context_version() {
        assert!(opengl_started(
            "[INFO] [GL] Version: 4.6 (Core Profile) Mesa 26.0.8-1ubuntu0.3.\n"
        ));
        assert!(!opengl_started("[GL] Version: 1.1.0.\n"));
        assert!(!opengl_started("[Video] Cannot open video driver. Exiting...\n"));
    }

    #[test]
    fn n64_video_failure_switches_n64_to_software_once() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)")
            .unwrap();
        let dir =
            std::env::temp_dir().join(format!("lince-diagnosis-{}", uuid::Uuid::new_v4()));
        let log = session_log(&dir).unwrap();
        std::fs::write(
            &log,
            "[INFO] [GL] Version: 4.6 (Core Profile) Mesa 26.0.8.\n[ERROR] [GL] GL: Invalid enum.\n[ERROR] [Video] Cannot open video driver. Exiting...\n",
        )
        .unwrap();
        assert!(!n64_software(&conn));
        let first = explain(&conn, "n64", &log, Some(1), "falhou".into());
        assert!(first.starts_with(VIDEO_FALLBACK), "{first}");
        assert!(n64_software(&conn));
        assert_eq!(video_driver(&conn), OPENGL);
        // Failing on the CPU too goes on to the system's own answer.
        let second = explain(&conn, "n64", &log, Some(1), "falhou".into());
        if cfg!(windows) {
            assert!(second.starts_with(VIDEO_FALLBACK), "{second}");
            assert_eq!(video_driver(&conn), DIRECT3D11);
        } else {
            // OpenGL 4.6 started, so the drivers are not to blame.
            assert!(
                !second.starts_with(VIDEO_FALLBACK) && !second.contains("Mesa,"),
                "{second}"
            );
        }
        let _ = std::fs::remove_dir_all(dir);
    }
}
