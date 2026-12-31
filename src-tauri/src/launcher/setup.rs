//! What Lince installs before a game can open the first time: the controller
//! driver, or the PS3's emulator and system. The interface and the phones show
//! it, so a wait of minutes is not a screen where nothing happens.
use std::sync::Mutex;
use tauri::Emitter;

static STEP: Mutex<String> = Mutex::new(String::new());

/// The step under way, in the interface's source language; empty when there
/// is none.
pub fn current() -> String {
    STEP.lock().map(|step| step.clone()).unwrap_or_default()
}

/// Says what is being set up; an empty step closes the screen.
pub fn show(app: &tauri::AppHandle, step: &str) {
    if let Ok(mut current) = STEP.lock() {
        *current = step.into();
    }
    let _ = app.emit("game-setup", step);
}
