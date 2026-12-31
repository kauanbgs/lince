//! Pictures for when Windows Graphics Capture gives none: a copy of the
//! monitor made for screen sharing (desktop duplication), which also sees
//! games in exclusive full screen, and the plain window drawing every Windows
//! version has.
use super::Rect;
use std::ffi::c_void;
use windows_capture::{
    dxgi_duplication_api::{DxgiDuplicationApi, DxgiDuplicationFormat, Error as DuplicationError},
    monitor::Monitor,
};

/// Top-down pixels of four bytes, with no padding between rows.
#[derive(Default)]
pub struct Picture {
    pub rgba: Vec<u8>,
    pub width: u32,
    pub height: u32,
}

#[repr(C)]
struct BitmapInfo {
    size: u32,
    width: i32,
    height: i32,
    planes: u16,
    bits: u16,
    compression: u32,
    image_size: u32,
    x_per_meter: i32,
    y_per_meter: i32,
    used: u32,
    important: u32,
    colors: [u32; 1],
}
#[link(name = "user32")]
extern "system" {
    fn GetDC(window: *mut c_void) -> *mut c_void;
    fn ReleaseDC(window: *mut c_void, dc: *mut c_void) -> i32;
    fn PrintWindow(window: *mut c_void, dc: *mut c_void, flags: u32) -> i32;
}
#[link(name = "gdi32")]
extern "system" {
    fn CreateCompatibleDC(dc: *mut c_void) -> *mut c_void;
    fn DeleteDC(dc: *mut c_void) -> i32;
    fn CreateDIBSection(dc: *mut c_void, info: *const BitmapInfo, usage: u32, bits: *mut *mut c_void, section: *mut c_void, offset: u32) -> *mut c_void;
    fn SelectObject(dc: *mut c_void, object: *mut c_void) -> *mut c_void;
    fn DeleteObject(object: *mut c_void) -> i32;
    fn BitBlt(to: *mut c_void, x: i32, y: i32, width: i32, height: i32, from: *mut c_void, from_x: i32, from_y: i32, operation: u32) -> i32;
    fn GdiFlush() -> i32;
}
const SRCCOPY: u32 = 0x00CC_0020;
const PW_CLIENTONLY: u32 = 1;
/// Asks for what the graphics card drew too (Windows 8.1 and newer).
const PW_RENDERFULLCONTENT: u32 = 2;

/// Draws into a bitmap of this size and reads it back.
fn drawn(width: i32, height: i32, draw: impl FnOnce(*mut c_void, *mut c_void) -> bool) -> Option<Picture> {
    if width <= 0 || height <= 0 {
        return None;
    }
    let info = BitmapInfo {
        size: 40,
        width,
        // Negative: the top row first.
        height: -height,
        planes: 1,
        bits: 32,
        compression: 0,
        image_size: 0,
        x_per_meter: 0,
        y_per_meter: 0,
        used: 0,
        important: 0,
        colors: [0],
    };
    unsafe {
        let screen = GetDC(std::ptr::null_mut());
        if screen.is_null() {
            return None;
        }
        let memory = CreateCompatibleDC(screen);
        let mut bits = std::ptr::null_mut();
        let bitmap = CreateDIBSection(memory, &info, 0, &mut bits, std::ptr::null_mut(), 0);
        let mut picture = None;
        if !bitmap.is_null() && !bits.is_null() {
            let before = SelectObject(memory, bitmap);
            if draw(memory, screen) {
                GdiFlush();
                let size = width as usize * height as usize * 4;
                let mut rgba = std::slice::from_raw_parts(bits as *const u8, size).to_vec();
                swap_red_and_blue(&mut rgba);
                picture = Some(Picture { rgba, width: width as u32, height: height as u32 });
            }
            SelectObject(memory, before);
        }
        if !bitmap.is_null() {
            DeleteObject(bitmap);
        }
        DeleteDC(memory);
        ReleaseDC(std::ptr::null_mut(), screen);
        picture
    }
}

fn swap_red_and_blue(pixels: &mut [u8]) {
    for pixel in pixels.chunks_exact_mut(4) {
        pixel.swap(0, 2);
    }
}

/// What the screen shows in this area.
pub fn screen(area: Rect) -> Option<Picture> {
    let (width, height) = (area.right - area.left, area.bottom - area.top);
    drawn(width, height, |to, screen| unsafe {
        BitBlt(to, 0, 0, width, height, screen, area.left, area.top, SRCCOPY) != 0
    })
}

/// What a window shows, whatever covers it.
pub fn window(window: isize, area: Rect) -> Option<Picture> {
    drawn(area.right - area.left, area.bottom - area.top, |to, _| unsafe {
        PrintWindow(window as *mut c_void, to, PW_CLIENTONLY | PW_RENDERFULLCONTENT) != 0
    })
}

/// A monitor's desktop duplication.
pub struct Duplicate {
    api: DxgiDuplicationApi,
    monitor: isize,
    /// Whether it ever gave a picture, not only black: a still screen gives only the first.
    pub gave: bool,
}
impl Duplicate {
    pub fn open(monitor: isize) -> Result<Self, String> {
        let api = DxgiDuplicationApi::new_options(
            Monitor::from_raw_hmonitor(monitor as *mut c_void),
            &[DxgiDuplicationFormat::Rgba8],
        )
        .map_err(|e| e.to_string())?;
        // 0 and 1: not turned. A turned monitor is copied on its side.
        if !matches!(api.duplication_desc().Rotation.0, 0 | 1) {
            return Err("turned monitor".into());
        }
        Ok(Self { api, monitor, gave: false })
    }
    pub fn shows(&self, monitor: isize) -> bool {
        self.monitor == monitor
    }
    /// The next change of the screen, cut by `crop`; None while it is still.
    pub fn next(&mut self, crop: impl FnOnce(u32, u32) -> Option<(u32, u32, u32, u32)>) -> Result<Option<Picture>, String> {
        let (width, height) = (self.api.width(), self.api.height());
        let mut frame = match self.api.acquire_next_frame(50) {
            Ok(frame) => frame,
            Err(DuplicationError::Timeout) => return Ok(None),
            Err(e) => return Err(e.to_string()),
        };
        // Moving only the pointer is no new picture.
        if frame.frame_info().LastPresentTime == 0 && self.gave {
            return Ok(None);
        }
        let Some((x0, y0, x1, y1)) = crop(width, height) else {
            return Ok(None);
        };
        let buffer = frame.buffer_crop(x0, y0, x1, y1).map_err(|e| e.to_string())?;
        let (width, height, format) = (buffer.width(), buffer.height(), buffer.format());
        if format == DxgiDuplicationFormat::Rgba16F {
            return Err("HDR format".into());
        }
        let mut rgba = buffer.as_nopadding_buffer(&mut Vec::new()).to_vec();
        if format == DxgiDuplicationFormat::Bgra8 {
            swap_red_and_blue(&mut rgba);
        }
        Ok(Some(Picture { rgba, width, height }))
    }
}
