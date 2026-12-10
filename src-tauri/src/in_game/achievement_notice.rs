//! The notice over a running game when an achievement unlocks: a transparent,
//! click-through window that never takes the keyboard from the game.
use crate::achievements::LiveUnlock;
use crate::database::{error, Result};
use tauri::{Emitter, Manager};

pub const LABEL: &str = "achievement-notice";

fn window(app: &tauri::AppHandle) -> Result<tauri::WebviewWindow> {
    app.get_webview_window(LABEL)
        .ok_or_else(|| "A janela de conquistas não está disponível.".into())
}

/// Shows or hides the window without activating it, so the game keeps the keyboard.
fn set_shown(window: &tauri::WebviewWindow, shown: bool) -> Result<()> {
    #[cfg(windows)]
    {
        #[link(name = "user32")]
        extern "system" {
            fn ShowWindow(window: *mut std::ffi::c_void, command: i32) -> i32;
        }
        let hwnd = window.hwnd().map_err(error)?;
        // SW_SHOWNOACTIVATE and SW_HIDE.
        unsafe { ShowWindow(hwnd.0 as _, if shown { 4 } else { 0 }) };
        Ok(())
    }
    #[cfg(not(windows))]
    {
        if !shown {
            return window.hide().map_err(error);
        }
        window.show().map_err(error)?;
        // GTK can only make a shown window click-through (see setup).
        window.set_ignore_cursor_events(true).map_err(error)
    }
}

/// A game with achievements started: the window reads its set ahead, so the
/// first notice shows the badge without waiting for the server.
pub fn prepare(app: &tauri::AppHandle, library_item_id: &str) {
    if let Ok(window) = window(app) {
        let _ = window.emit("achievement-notice-game", library_item_id);
    }
}

/// An achievement unlocked in the running game.
pub fn announce(app: &tauri::AppHandle, unlock: &LiveUnlock) {
    let Ok(window) = window(app) else { return };
    if let Err(message) = set_shown(&window, true) {
        log::warn!("Could not show the achievement notice: {message}");
    }
    let _ = window.emit("achievement-notice", unlock);
}

/// The game closed: no notice outlives it over the library.
pub fn finish(app: &tauri::AppHandle) {
    if let Ok(window) = window(app) {
        let _ = window.emit("achievement-notice-clear", ());
        let _ = set_shown(&window, false);
    }
}

/// Every notice has gone: the window gets out of the way.
#[tauri::command]
pub fn achievement_notice_hide(app: tauri::AppHandle) -> Result<()> {
    set_shown(&window(&app)?, false)
}

pub fn setup(app: &tauri::AppHandle) -> tauri::Result<()> {
    let window = super::overlay_builder(
        app,
        LABEL,
        "Lince · Conquistas",
        "window.__LINCE_ACHIEVEMENT_NOTICE__ = true;",
    )
    .focusable(false)
    .build()?;
    // On Linux the hidden window has no GDK window yet; set_shown does it there.
    #[cfg(windows)]
    window.set_ignore_cursor_events(true)?;
    window.on_window_event(|event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
        }
    });
    Ok(())
}
