//! Captures what the PC shows with Windows Graphics Capture and turns each
//! frame into a small JPEG. It covers Lince's own screens and any game
//! whose runtime shares no frames; the runtime's shared frames take over as
//! soon as they arrive. The runtime draws with OpenGL into a child of
//! Lince's window, which window capture leaves out, so this captures the
//! monitor and crops the game's area (or Lince's window) on the GPU. It
//! sends nothing while another app is in front, which the crop would show.
//!
//! A PC game has a window of its own, on any monitor, so that window is
//! captured instead while there is one: whatever covers it stays private. Some
//! games in exclusive full screen give that capture nothing or only black;
//! then the monitor shows the game, while it is the window in front.
use std::{
    ffi::c_void,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};
use windows_capture::{
    capture::{CaptureControl, Context, GraphicsCaptureApiHandler},
    frame::Frame,
    graphics_capture_api::InternalCaptureControl,
    monitor::Monitor,
    settings::{
        GraphicsCaptureItemType,
        ColorFormat, CursorCaptureSettings, DirtyRegionSettings, DrawBorderSettings,
        MinimumUpdateIntervalSettings, SecondaryWindowSettings, Settings,
    },
    window::Window,
};

/// Frames larger than this are scaled down; retro games stay sharp well below it.
const MAX_WIDTH: u32 = 960;
const MAX_HEIGHT: u32 = 540;
const QUALITY: u8 = 72;
const FRAME_INTERVAL: Duration = Duration::from_millis(15);

type Error = Box<dyn std::error::Error + Send + Sync>;

#[repr(C)]
#[derive(Default, Clone, Copy)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}
#[repr(C)]
#[derive(Default)]
struct Point {
    x: i32,
    y: i32,
}
#[repr(C)]
struct MonitorInfo {
    size: u32,
    monitor: Rect,
    work: Rect,
    flags: u32,
}
#[link(name = "user32")]
extern "system" {
    fn GetClientRect(window: *mut c_void, rect: *mut Rect) -> i32;
    fn ClientToScreen(window: *mut c_void, point: *mut Point) -> i32;
    fn IsIconic(window: *mut c_void) -> i32;
    fn MonitorFromWindow(window: *mut c_void, flags: u32) -> *mut c_void;
    fn GetMonitorInfoW(monitor: *mut c_void, info: *mut MonitorInfo) -> i32;
    fn GetForegroundWindow() -> *mut c_void;
    fn GetWindowThreadProcessId(window: *mut c_void, pid: *mut u32) -> u32;
}
#[link(name = "shell32")]
extern "system" {
    fn SHQueryUserNotificationState(state: *mut i32) -> i32;
}
const MONITOR_DEFAULTTONEAREST: u32 = 2;
#[link(name = "dwmapi")]
extern "system" {
    fn DwmGetWindowAttribute(window: *mut c_void, name: u32, data: *mut c_void, size: u32) -> i32;
}
const DWMWA_EXTENDED_FRAME_BOUNDS: u32 = 9;

/// Where a window is on screen, without the invisible borders Windows adds:
/// the area its captured frames show.
fn window_on_screen(window: isize) -> Option<Rect> {
    let mut rect = Rect::default();
    let read = unsafe {
        DwmGetWindowAttribute(
            window as *mut c_void,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut rect as *mut _ as *mut c_void,
            std::mem::size_of::<Rect>() as u32,
        )
    };
    (read == 0).then_some(rect)
}

/// Where a monitor is, or None once it is gone. Asked for each frame: a game
/// can change its resolution.
fn monitor_on_screen(monitor: isize) -> Option<Rect> {
    let mut info = MonitorInfo {
        size: std::mem::size_of::<MonitorInfo>() as u32,
        monitor: Rect::default(),
        work: Rect::default(),
        flags: 0,
    };
    (unsafe { GetMonitorInfoW(monitor as *mut c_void, &mut info) } != 0).then_some(info.monitor)
}

/// Whether a game has the screen to itself. Windows shows no notifications then.
fn exclusive_full_screen() -> bool {
    const RUNNING_D3D_FULL_SCREEN: i32 = 3;
    let mut state = 0;
    unsafe { SHQueryUserNotificationState(&mut state) == 0 && state == RUNNING_D3D_FULL_SCREEN }
}

/// How long a game's window may show nothing before the monitor stands in.
const UNSEEN: u64 = 2000;

/// What the capture of the game's window has given.
#[derive(Default)]
struct Sight {
    /// When it last had a picture, or when it started (see `now_ms`).
    at: AtomicU64,
    /// Whether the monitor's stand-in was logged for this window.
    told: AtomicBool,
    /// Whether its last frame had a picture.
    lit: AtomicBool,
}
impl Sight {
    fn lost(&self) -> bool {
        let unseen = super::frames::now_ms().saturating_sub(self.at.load(Ordering::Acquire));
        blind(unseen, self.lit.load(Ordering::Acquire), exclusive_full_screen)
    }
}
/// A paused game sends no new frames, and its last one is still right, unless
/// the game took the screen to itself.
fn blind(unseen: u64, lit: bool, exclusive: impl Fn() -> bool) -> bool {
    unseen > UNSEEN && (!lit || exclusive())
}

/// Whether a frame shows anything but black, from about a thousand samples.
fn has_picture(rgba: &[u8], pitch: usize, width: u32, height: u32) -> bool {
    let (across, down) = ((width as usize / 32).max(1), (height as usize / 32).max(1));
    (0..height as usize).step_by(down).any(|y| {
        (0..width as usize)
            .step_by(across)
            .any(|x| rgba[y * pitch + x * 4..][..3].iter().any(|&value| value > 12))
    })
}

/// Whether Lince or the game is the window in front. The monitor shows
/// whatever covers Lince's area, so with another app in front a frame
/// would send the PC's desktop and other apps to guests and phones.
fn in_front(runtime: Option<u32>) -> bool {
    let mut pid = 0;
    unsafe { GetWindowThreadProcessId(GetForegroundWindow(), &mut pid) };
    ours(pid, std::process::id(), runtime)
}

/// Whether the window in front is the game's. Some games play in one window
/// and keep the keyboard in another.
fn game_in_front(game: isize) -> bool {
    let process = |window: *mut c_void| {
        let mut pid = 0;
        unsafe { GetWindowThreadProcessId(window, &mut pid) };
        pid
    };
    let front = process(unsafe { GetForegroundWindow() });
    front != 0 && front == process(game as *mut c_void)
}

/// Whether the front window's process is Lince or the game runtime.
/// No window in front (pid 0, as while focus moves) counts as another app.
fn ours(front: u32, lince: u32, runtime: Option<u32>) -> bool {
    front != 0 && (front == lince || Some(front) == runtime)
}

/// A window's client area in screen pixels, or None while minimized.
fn client_on_screen(window: isize) -> Option<Rect> {
    let window = window as *mut c_void;
    let mut rect = Rect::default();
    let mut origin = Point::default();
    unsafe {
        if IsIconic(window) != 0
            || GetClientRect(window, &mut rect) == 0
            || ClientToScreen(window, &mut origin) == 0
        {
            return None;
        }
    }
    Some(Rect {
        left: origin.x,
        top: origin.y,
        right: origin.x + rect.right,
        bottom: origin.y + rect.bottom,
    })
}

/// The part of `area` inside a monitor frame, in frame pixels.
fn crop(area: Rect, monitor: Rect, width: u32, height: u32) -> Option<(u32, u32, u32, u32)> {
    let clamp = |value: i32, max: u32| value.clamp(0, max as i32) as u32;
    let (x0, y0) = (
        clamp(area.left - monitor.left, width),
        clamp(area.top - monitor.top, height),
    );
    let (x1, y1) = (
        clamp(area.right - monitor.left, width),
        clamp(area.bottom - monitor.top, height),
    );
    (x1 > x0 && y1 > y0).then_some((x0, y0, x1, y1))
}

/// The part of a window's frame its game draws in, without the title bar. A
/// frame can have another size than the window: one that ignores the
/// monitor's scale is drawn small and enlarged by Windows.
fn crop_window(client: Rect, window: Rect, width: u32, height: u32) -> Option<(u32, u32, u32, u32)> {
    let (across, down) = (window.right - window.left, window.bottom - window.top);
    if across <= 0 || down <= 0 {
        return None;
    }
    let x = |value: i32| (i64::from(value - window.left) * i64::from(width) / i64::from(across)) as i32;
    let y = |value: i32| (i64::from(value - window.top) * i64::from(height) / i64::from(down)) as i32;
    let scaled = Rect {
        left: x(client.left),
        top: y(client.top),
        right: x(client.right),
        bottom: y(client.bottom),
    };
    crop(scaled, Rect::default(), width, height)
}

/// What a capture shows.
#[derive(Clone, Copy)]
enum Source {
    /// Lince's window, the game inside it or a PC game its own window gives
    /// no picture of, cut from the monitor.
    Screen { main: isize, monitor: isize },
    /// A PC game's own window.
    Game(isize),
}

/// What a capture asks about the app.
pub trait Scene: Send + Sync {
    /// A PC game's own window.
    fn playing(&self) -> Option<isize>;
    /// The game inside Lince's window.
    fn embedded(&self) -> Option<isize>;
    fn runtime(&self) -> Option<u32>;
}
impl Scene for tauri::AppHandle {
    fn playing(&self) -> Option<isize> {
        crate::in_game::native_window(self)
    }
    fn embedded(&self) -> Option<isize> {
        crate::in_game::embedded_window(self)
    }
    fn runtime(&self) -> Option<u32> {
        crate::in_game::runtime_pid(self)
    }
}

#[derive(Clone)]
struct Target {
    scene: Arc<dyn Scene>,
    frames: super::video::Video,
    sight: Arc<Sight>,
    /// Who was watching at the last frame sent (see `Video::joined`).
    served: Arc<AtomicU64>,
    /// When the runtime last shared a frame itself; those take precedence.
    shared: Arc<AtomicU64>,
    source: Source,
}

struct Handler {
    target: Target,
    rgb: Vec<u8>,
    sent: Option<Instant>,
}

/// Nearest-neighbour scaling keeps pixel art crisp and costs one read per pixel.
fn fit(width: u32, height: u32, party: bool) -> (u32, u32) {
    let (max_width, max_height) = if party {
        super::video::encoder_limit()
    } else {
        (MAX_WIDTH, MAX_HEIGHT)
    };
    let scale = (max_width as f64 / width as f64)
        .min(max_height as f64 / height as f64)
        .min(1.0);
    (
        ((width as f64 * scale).round() as u32).max(1),
        ((height as f64 * scale).round() as u32).max(1),
    )
}

/// Appends `w`×`h` samples of an RGBA frame to `out`: RGB for phone JPEGs,
/// or all four bytes for an encoder's raw packet, whose unscaled rows are
/// copied whole.
fn downscale(
    rgba: &[u8],
    pitch: usize,
    (width, height): (u32, u32),
    (w, h): (u32, u32),
    channels: usize,
    out: &mut Vec<u8>,
) {
    out.reserve(w as usize * h as usize * channels);
    for y in 0..h {
        let row = (y as u64 * height as u64 / h as u64) as usize * pitch;
        if channels == 4 && w == width {
            out.extend_from_slice(&rgba[row..row + width as usize * 4]);
            continue;
        }
        for x in 0..w {
            let at = row + (x as u64 * width as u64 / w as u64) as usize * 4;
            out.extend_from_slice(&rgba[at..at + channels]);
        }
    }
}

impl GraphicsCaptureApiHandler for Handler {
    type Flags = Target;
    type Error = Error;

    fn new(context: Context<Self::Flags>) -> Result<Self, Self::Error> {
        Ok(Self {
            target: context.flags,
            rgb: Vec::new(),
            sent: None,
        })
    }

    fn on_frame_arrived(
        &mut self,
        frame: &mut Frame,
        _control: InternalCaptureControl,
    ) -> Result<(), Self::Error> {
        // About 60 frames a second at most. Windows 10 cannot set a minimum
        // update interval on the capture itself, so the handler skips frames.
        let shared = self.target.shared.load(Ordering::Acquire);
        if self.target.frames.receiver_count() == 0
            || self.sent.is_some_and(|sent| {
                sent.elapsed() < self.target.frames.encoder_gap().unwrap_or(FRAME_INTERVAL)
            })
            || super::frames::now_ms().saturating_sub(shared) < 500
        {
            return Ok(());
        }
        let (width, height) = (frame.width(), frame.height());
        let scene = &self.target.scene;
        let playing = scene.playing();
        let area = match self.target.source {
            Source::Screen { main, monitor } => {
                let shown = match playing {
                    Some(game) if game_in_front(game) && self.target.sight.lost() => game,
                    None if in_front(scene.runtime()) => scene.embedded().unwrap_or(main),
                    _ => return Ok(()),
                };
                client_on_screen(shown)
                    .zip(monitor_on_screen(monitor))
                    .and_then(|(area, monitor)| crop(area, monitor, width, height))
            }
            Source::Game(window) => {
                if playing != Some(window) {
                    return Ok(());
                }
                client_on_screen(window)
                    .zip(window_on_screen(window))
                    .and_then(|(client, whole)| crop_window(client, whole, width, height))
            }
        };
        let Some((x0, y0, x1, y1)) = area else {
            return Ok(());
        };
        if matches!(self.target.source, Source::Screen { .. })
            && playing.is_some()
            && !self.target.sight.told.swap(true, Ordering::AcqRel)
        {
            log::info!("The PC game's window gives no picture; the monitor shows it");
        }
        self.sent = Some(Instant::now());
        let mut buffer = frame.buffer_crop(x0, y0, x1, y1)?;
        let (width, height, pitch) = (buffer.width(), buffer.height(), buffer.row_pitch() as usize);
        let frames = &self.target.frames;
        let (w, h) = fit(width, height, frames.encoder_active());
        let raw = buffer.as_raw_buffer();
        if let Source::Game(window) = self.target.source {
            let sight = &self.target.sight;
            let lit = has_picture(raw, pitch, width, height);
            if lit && !sight.lit.load(Ordering::Acquire) {
                log::info!("The PC game's window gives a picture of {width}x{height}");
            }
            sight.lit.store(lit, Ordering::Release);
            if lit {
                sight.at.store(super::frames::now_ms(), Ordering::Release);
            } else if game_in_front(window) && sight.lost() {
                // The monitor shows it instead of this black frame.
                return Ok(());
            }
        }
        let joined = frames.joined();
        // A lagging phone skips frames instead of falling behind.
        if frames.takes_raw(w, h) {
            let mut packet = super::video::raw_packet(super::video::RGBX, w, h);
            downscale(raw, pitch, (width, height), (w, h), 4, &mut packet);
            frames.publish_packet(packet, QUALITY)?;
        } else {
            self.rgb.clear();
            downscale(raw, pitch, (width, height), (w, h), 3, &mut self.rgb);
            frames.publish(&self.rgb, w, h, QUALITY)?;
        }
        self.target.served.store(joined, Ordering::Release);
        Ok(())
    }
}

type Control = CaptureControl<Handler, Error>;

fn capture(
    item: impl TryInto<GraphicsCaptureItemType> + Send + 'static,
    target: Target,
) -> crate::database::Result<Control> {
    let settings = Settings::new(
        item,
        CursorCaptureSettings::WithoutCursor,
        // Windows 10 cannot hide the capture border or set an update
        // interval; the defaults work on every supported version.
        DrawBorderSettings::Default,
        SecondaryWindowSettings::Default,
        MinimumUpdateIntervalSettings::Default,
        DirtyRegionSettings::Default,
        ColorFormat::Rgba8,
        target,
    );
    Handler::start_free_threaded(settings)
        .map_err(|e| format!("Não foi possível capturar a tela do jogo: {e}"))
}

/// One capture, started again when what it shows changes, fails or ends.
#[derive(Default)]
struct Kept {
    /// The window or monitor, the capture and when it started.
    current: Option<(isize, Option<Control>, Instant)>,
    /// The last problem, so one that repeats is logged once.
    problem: String,
}
impl Kept {
    fn follow(&mut self, wanted: Option<isize>, start: impl FnOnce(isize) -> crate::database::Result<Control>) {
        let ended = self.current.as_ref().is_some_and(|(_, control, since)| {
            control.as_ref().is_none_or(|control| control.is_finished())
                && since.elapsed() > Duration::from_secs(3)
        });
        if !ended && self.current.as_ref().map(|(shown, ..)| *shown) == wanted {
            return;
        }
        self.stop();
        self.current = wanted.map(|shown| {
            let control = start(shown).map_err(|e| self.report(e)).ok();
            (shown, control, Instant::now())
        });
    }
    fn stop(&mut self) {
        if let Some((_, Some(control), _)) = self.current.take() {
            if let Err(e) = control.stop() {
                self.report(e.to_string());
            }
        }
    }
    fn report(&mut self, problem: String) {
        if self.problem != problem {
            log::warn!("Phone and Party picture: {problem}");
            self.problem = problem;
        }
    }
}

/// Follows the running PC game's window, and the monitor it or Lince is on,
/// until told to stop.
fn follow(scene: Arc<dyn Scene>, main: isize, frames: super::video::Video, shared: Arc<AtomicU64>, stop: Arc<AtomicBool>) {
    let sight = Arc::new(Sight::default());
    let served = Arc::new(AtomicU64::new(0));
    // The newest subscriber seen, and since when.
    let mut newest = (0, Instant::now());
    let mut welcomed = 0;
    let target = |source| Target {
        scene: scene.clone(),
        frames: frames.clone(),
        sight: sight.clone(),
        served: served.clone(),
        shared: shared.clone(),
        source,
    };
    let (mut game, mut screen) = (Kept::default(), Kept::default());
    while !stop.load(Ordering::Acquire) {
        let playing = scene.playing();
        let joined = frames.joined();
        if joined != newest.0 {
            newest = (joined, Instant::now());
        }
        // A capture's first frame comes even from a still screen.
        if joined != welcomed && newest.1.elapsed() > Duration::from_millis(700) {
            welcomed = joined;
            if served.load(Ordering::Acquire) < joined {
                game.stop();
                screen.stop();
            }
        }
        game.follow(playing, |window| {
            sight.lit.store(false, Ordering::Release);
            sight.told.store(false, Ordering::Release);
            sight.at.store(super::frames::now_ms(), Ordering::Release);
            capture(Window::from_raw_hwnd(window as *mut c_void), target(Source::Game(window)))
        });
        let monitor = unsafe {
            MonitorFromWindow(playing.unwrap_or(main) as *mut c_void, MONITOR_DEFAULTTONEAREST)
        } as isize;
        screen.follow((monitor != 0).then_some(monitor), |monitor| {
            capture(
                Monitor::from_raw_hmonitor(monitor as *mut c_void),
                target(Source::Screen { main, monitor }),
            )
        });
        std::thread::sleep(Duration::from_millis(200));
    }
    game.stop();
    screen.stop();
}

pub struct VideoCapture(Arc<AtomicBool>);

impl VideoCapture {
    pub fn start(
        scene: impl Scene + 'static,
        main: isize,
        frames: super::video::Video,
        shared: Arc<AtomicU64>,
    ) -> Self {
        let stop = Arc::new(AtomicBool::new(false));
        let stopping = stop.clone();
        std::thread::spawn(move || follow(Arc::new(scene), main, frames, shared, stopping));
        Self(stop)
    }
}

impl Drop for VideoCapture {
    fn drop(&mut self) {
        self.0.store(true, Ordering::Release);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frames_fit_the_stream_and_keep_their_shape() {
        assert_eq!(fit(1920, 1080, false), (960, 540));
        assert_eq!(fit(1440, 1080, false), (720, 540));
        assert_eq!(fit(640, 480, false), (640, 480));
    }

    #[test]
    fn sends_frames_only_with_lince_or_the_game_in_front() {
        assert!(ours(10, 10, None));
        assert!(ours(20, 10, Some(20)));
        // A browser, Discord or the desktop would be what the crop shows.
        assert!(!ours(30, 10, Some(20)));
        assert!(!ours(30, 10, None));
        assert!(!ours(0, 10, Some(0)));
    }

    #[test]
    fn the_monitor_stands_in_only_for_a_game_without_a_picture() {
        // Black from the start, or black since it went full screen.
        assert!(blind(3000, false, || false));
        assert!(blind(3000, true, || true));
        // Paused, loading for a moment, or playing.
        assert!(!blind(60_000, true, || false));
        assert!(!blind(500, false, || true));
        let mut frame = vec![0u8; 80 * 4 * 60];
        assert!(!has_picture(&frame, 80 * 4, 80, 60));
        frame.iter_mut().skip(20 * 80 * 4).for_each(|value| *value = 90);
        assert!(has_picture(&frame, 80 * 4, 80, 60));
    }

    /// A real window, captured as a PC game's is. Needs a desktop.
    #[test]
    fn a_pc_game_reaches_the_phone() {
        struct Playing(isize);
        impl Scene for Playing {
            fn playing(&self) -> Option<isize> {
                Some(self.0)
            }
            fn embedded(&self) -> Option<isize> {
                None
            }
            fn runtime(&self) -> Option<u32> {
                None
            }
        }
        let form = "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object Windows.Forms.Form; \
            $f.Width = 800; $f.Height = 600; $f.BackColor = 'Red'; \
            $t = New-Object Windows.Forms.Timer; $t.Interval = 50; \
            $t.add_Tick({ $f.Text = [string](Get-Date).Ticks; $f.Invalidate() }); $t.Start(); \
            [void]$f.ShowDialog()";
        let mut child = std::process::Command::new("powershell")
            .args(["-NoProfile", "-STA", "-WindowStyle", "Normal", "-Command", form])
            .spawn()
            .unwrap();
        let started = Instant::now();
        let window = loop {
            if let Some((window, _)) = crate::in_game::host::game_window(&[child.id()], None) {
                break window;
            }
            assert!(started.elapsed() < Duration::from_secs(40), "the window never opened");
            std::thread::sleep(Duration::from_millis(200));
        };
        let video = super::super::video::Video::default();
        let mut phone = video.subscribe(Default::default());
        let capture = VideoCapture::start(Playing(window), window, video.clone(), Arc::default());
        let started = Instant::now();
        let mut red = false;
        while !red && started.elapsed() < Duration::from_secs(20) {
            if let Ok(packet) = phone.try_recv() {
                let frame = image::load_from_memory(&packet[1..]).unwrap().to_rgb8();
                let pixel = frame.get_pixel(frame.width() / 2, frame.height() / 2);
                red = pixel[0] > 200 && pixel[1] < 60;
            }
            std::thread::sleep(Duration::from_millis(10));
        }
        drop(capture);
        let _ = child.kill();
        assert!(red, "no picture of the window arrived");
    }

    #[test]
    fn crops_the_visible_part_of_a_window() {
        let monitor = Rect {
            left: -1920,
            top: 0,
            right: 0,
            bottom: 1080,
        };
        let window = Rect {
            left: -1000,
            top: 100,
            right: 200,
            bottom: 700,
        };
        assert_eq!(
            crop(window, monitor, 1920, 1080),
            Some((920, 100, 1920, 700))
        );
        let elsewhere = Rect {
            left: 10,
            top: 10,
            right: 50,
            bottom: 50,
        };
        assert_eq!(crop(elsewhere, monitor, 1920, 1080), None);
    }

    #[test]
    fn a_game_window_is_sent_without_its_title_bar() {
        let rect = |left, top, right, bottom| Rect {
            left,
            top,
            right,
            bottom,
        };
        let window = rect(100, 100, 902, 732);
        let client = rect(101, 131, 901, 731);
        assert_eq!(
            crop_window(client, window, 802, 632),
            Some((1, 31, 801, 631))
        );
        // Borderless, on a monitor to the left.
        let full = rect(-1920, 0, 0, 1080);
        assert_eq!(
            crop_window(full, full, 1920, 1080),
            Some((0, 0, 1920, 1080))
        );
        // Drawn at half the size Windows shows it in.
        assert_eq!(crop_window(full, full, 960, 540), Some((0, 0, 960, 540)));
        assert_eq!(crop_window(client, rect(0, 0, 0, 0), 802, 632), None);
    }

    #[test]
    fn downscale_samples_rgb_and_skips_row_padding() {
        // 4x2 RGBA with 4 bytes of padding per row.
        let mut rgba = Vec::new();
        for y in 0..2u8 {
            for x in 0..4u8 {
                rgba.extend_from_slice(&[x, y, 9, 255]);
            }
            rgba.extend_from_slice(&[0; 4]);
        }
        let mut out = Vec::new();
        downscale(&rgba, 20, (4, 2), (4, 2), 3, &mut out);
        assert_eq!(&out[..6], &[0, 0, 9, 1, 0, 9]);
        assert_eq!(&out[12..15], &[0, 1, 9]);
        // Raw packets keep every byte; whole rows and samples alike.
        for target in [(4, 2), (2, 1)] {
            let mut packet = vec![7];
            downscale(&rgba, 20, (4, 2), target, 4, &mut packet);
            let expected: Vec<u8> = if target == (4, 2) {
                [&rgba[..16], &rgba[20..36]].concat()
            } else {
                [&rgba[..4], &rgba[8..12]].concat()
            };
            assert_eq!(packet[1..], expected[..]);
        }
    }
}
