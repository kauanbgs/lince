//! Pictures for when Windows Graphics Capture gives none: a copy of the
//! monitor made for screen sharing (desktop duplication), which also sees
//! games in exclusive full screen, and the plain window drawing every Windows
//! version has.
use super::Rect;
use std::ffi::c_void;
use windows::{
    core::Interface,
    Win32::{
        Foundation::HMODULE,
        Graphics::{
            Direct3D::D3D_DRIVER_TYPE_UNKNOWN,
            Direct3D11::{
                D3D11CreateDevice, ID3D11Device, ID3D11DeviceContext, ID3D11Texture2D, D3D11_BOX,
                D3D11_CPU_ACCESS_READ, D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_MAPPED_SUBRESOURCE,
                D3D11_MAP_READ, D3D11_SDK_VERSION, D3D11_TEXTURE2D_DESC, D3D11_USAGE_STAGING,
            },
            Dxgi::{
                Common::{DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC},
                CreateDXGIFactory1, IDXGIAdapter, IDXGIDevice, IDXGIFactory1, IDXGIOutput, IDXGIOutput1,
                IDXGIOutput5, IDXGIOutputDuplication, IDXGIResource, DXGI_ERROR_WAIT_TIMEOUT,
                DXGI_OUTDUPL_FRAME_INFO,
            },
        },
    },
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
    fn SetStretchBltMode(dc: *mut c_void, mode: i32) -> i32;
    fn StretchBlt(to: *mut c_void, x: i32, y: i32, width: i32, height: i32, from: *mut c_void, from_x: i32, from_y: i32, from_width: i32, from_height: i32, operation: u32) -> i32;
    fn GdiFlush() -> i32;
}
const SRCCOPY: u32 = 0x00CC_0020;
/// Drops the pixels that do not fit, without mixing them.
const COLORONCOLOR: i32 = 3;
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

/// What the screen shows in this area, already at the size it is sent in: the
/// whole area at full size is slow to read back.
pub fn screen(area: Rect, (width, height): (u32, u32)) -> Option<Picture> {
    let (width, height) = (width as i32, height as i32);
    drawn(width, height, |to, screen| unsafe {
        SetStretchBltMode(to, COLORONCOLOR);
        StretchBlt(
            to,
            0,
            0,
            width,
            height,
            screen,
            area.left,
            area.top,
            area.right - area.left,
            area.bottom - area.top,
            SRCCOPY,
        ) != 0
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
    context: ID3D11DeviceContext,
    device: ID3D11Device,
    duplication: IDXGIOutputDuplication,
    /// Where frames are read from, kept while their size stays.
    staging: Option<(ID3D11Texture2D, u32, u32)>,
    monitor: isize,
    /// Whether it ever gave a picture, not only black: a still screen gives
    /// only the first.
    pub gave: bool,
}

/// The graphics card a monitor is plugged into. A laptop has two, and only
/// this one can copy what the monitor shows.
fn output(monitor: isize) -> windows::core::Result<Option<(IDXGIAdapter, IDXGIOutput)>> {
    let factory: IDXGIFactory1 = unsafe { CreateDXGIFactory1()? };
    let mut card = 0;
    while let Ok(adapter) = unsafe { factory.EnumAdapters1(card) } {
        let mut index = 0;
        while let Ok(output) = unsafe { adapter.EnumOutputs(index) } {
            if unsafe { output.GetDesc()? }.Monitor.0 as isize == monitor {
                return Ok(Some((adapter.cast()?, output)));
            }
            index += 1;
        }
        card += 1;
    }
    Ok(None)
}

impl Duplicate {
    pub fn open(monitor: isize) -> Result<Self, String> {
        let (adapter, output) = output(monitor).map_err(|e| e.to_string())?.ok_or("no card shows this monitor")?;
        Self::on(monitor, &adapter, &output).map_err(|e| e.to_string())
    }
    fn on(monitor: isize, adapter: &IDXGIAdapter, output: &IDXGIOutput) -> windows::core::Result<Self> {
        let (mut device, mut context) = (None, None);
        unsafe {
            D3D11CreateDevice(
                adapter,
                D3D_DRIVER_TYPE_UNKNOWN,
                HMODULE::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                None,
                D3D11_SDK_VERSION,
                Some(&mut device),
                None,
                Some(&mut context),
            )?;
        }
        let missing = || windows::core::Error::from(windows::Win32::Foundation::E_POINTER);
        let device: ID3D11Device = device.ok_or_else(missing)?;
        let context: ID3D11DeviceContext = context.ok_or_else(missing)?;
        // A game that keeps the card busy would make each copy wait its turn.
        if let Ok(card) = device.cast::<IDXGIDevice>() {
            let _ = unsafe { card.SetGPUThreadPriority(7) };
        }
        // The newer call turns HDR screens into plain colours.
        let duplication = match output.cast::<IDXGIOutput5>() {
            Ok(newer) => unsafe { newer.DuplicateOutput1(&device, 0, &[DXGI_FORMAT_B8G8R8A8_UNORM]) },
            Err(e) => Err(e),
        }
        .or_else(|_| unsafe { output.cast::<IDXGIOutput1>()?.DuplicateOutput(&device) })?;
        // 0 and 1: not turned. A turned monitor is copied on its side.
        if !matches!(unsafe { duplication.GetDesc() }.Rotation.0, 0 | 1) {
            return Err(windows::Win32::Foundation::E_NOTIMPL.into());
        }
        Ok(Self { context, device, duplication, staging: None, monitor, gave: false })
    }
    pub fn shows(&self, monitor: isize) -> bool {
        self.monitor == monitor
    }
    /// The next change of the screen, cut by `crop`; None while it is still.
    pub fn next(
        &mut self,
        wait: u32,
        crop: impl FnOnce(u32, u32) -> Option<(u32, u32, u32, u32)>,
    ) -> Result<Option<Picture>, String> {
        let mut about = DXGI_OUTDUPL_FRAME_INFO::default();
        let mut resource = None;
        match unsafe { self.duplication.AcquireNextFrame(wait, &mut about, &mut resource) } {
            Ok(()) => {}
            Err(e) if e.code() == DXGI_ERROR_WAIT_TIMEOUT => return Ok(None),
            Err(e) => return Err(e.to_string()),
        }
        // Moving only the pointer is no new picture.
        let picture = match resource.filter(|_| about.LastPresentTime != 0 || !self.gave) {
            Some(resource) => self.copy(resource, crop),
            None => Ok(None),
        };
        let released = unsafe { self.duplication.ReleaseFrame() };
        let picture = picture.map_err(|e| e.to_string())?;
        released.map_err(|e| e.to_string())?;
        Ok(picture)
    }
    fn copy(
        &mut self,
        resource: IDXGIResource,
        crop: impl FnOnce(u32, u32) -> Option<(u32, u32, u32, u32)>,
    ) -> windows::core::Result<Option<Picture>> {
        let texture: ID3D11Texture2D = resource.cast()?;
        let mut about = D3D11_TEXTURE2D_DESC::default();
        unsafe { texture.GetDesc(&mut about) };
        let Some((x0, y0, x1, y1)) = crop(about.Width, about.Height) else {
            return Ok(None);
        };
        // HDR pixels, where only the older call exists.
        if about.Format != DXGI_FORMAT_B8G8R8A8_UNORM {
            return Err(windows::Win32::Foundation::E_NOTIMPL.into());
        }
        let (width, height) = (x1 - x0, y1 - y0);
        if self.staging.as_ref().is_none_or(|(_, w, h)| (*w, *h) != (width, height)) {
            let wanted = D3D11_TEXTURE2D_DESC {
                Width: width,
                Height: height,
                MipLevels: 1,
                ArraySize: 1,
                Format: about.Format,
                SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
                Usage: D3D11_USAGE_STAGING,
                BindFlags: 0,
                CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32,
                MiscFlags: 0,
            };
            let mut made = None;
            unsafe { self.device.CreateTexture2D(&wanted, None, Some(&mut made))? };
            self.staging = made.map(|texture| (texture, width, height));
        }
        let Some((staging, ..)) = &self.staging else {
            return Ok(None);
        };
        let part = D3D11_BOX { left: x0, top: y0, front: 0, right: x1, bottom: y1, back: 1 };
        let mut mapped = D3D11_MAPPED_SUBRESOURCE::default();
        let mut rgba = Vec::with_capacity(width as usize * height as usize * 4);
        unsafe {
            self.context.CopySubresourceRegion(staging, 0, 0, 0, 0, &texture, 0, Some(&part));
            self.context.Map(staging, 0, D3D11_MAP_READ, 0, Some(&mut mapped))?;
            for y in 0..height as usize {
                let row = (mapped.pData as *const u8).add(y * mapped.RowPitch as usize);
                rgba.extend_from_slice(std::slice::from_raw_parts(row, width as usize * 4));
            }
            self.context.Unmap(staging, 0);
        }
        swap_red_and_blue(&mut rgba);
        Ok(Some(Picture { rgba, width, height }))
    }
}
