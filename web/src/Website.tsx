import { language, languageFolders, ROOT, t } from "./i18n";
import { LanguagePicker } from "./LanguagePicker";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Compass,
  Download,
  Github,
  Home,
  Library,
  Link2,
  Minus,
  Square,
  Settings,
  Share2,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import { AuroraCanvas } from "../../shared/AuroraCanvas";
import { ArcadeSection, ARCADE_URL } from "./ArcadeSection";
import { LYNX } from "../../src/components/Brand";
import {
  FeatureBento,
  StepsLive,
  SystemsMarquee,
  ThemePlayground,
} from "./Showcase";
const REPO = "https://github.com/kauanbgs/lince";
// Stable asset name published with every release; used until the API answers.
const DOWNLOAD_FALLBACK = `${REPO}/releases/latest/download/Lince-Setup.exe`;
const LATEST_RELEASE_API =
  "https://api.github.com/repos/kauanbgs/lince/releases/latest";
const SITE = "https://lincee.site";
// The app's web build (docs/PLAY_WEB.md), published next to the site.
const DEMO = `${ROOT}play/`;
// Every console's page (web/src/consoles), in the page's language.
const CONSOLES = `${ROOT}${languageFolders[language]}consoles/`;

type Installer = {
  url: string;
  version?: string;
  size?: number;
  /** The Linux builds: the AppImage runs anywhere, the .deb suits Ubuntu. */
  appImage?: string;
  deb?: string;
};
// Resolves the latest Windows installer so the button downloads it directly.
function useInstaller() {
  const [installer, setInstaller] = useState<Installer>({
    url: DOWNLOAD_FALLBACK,
  });
  useEffect(() => {
    const controller = new AbortController();
    fetch(LATEST_RELEASE_API, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then(
        (
          release: {
            tag_name?: string;
            assets?: {
              name: string;
              size: number;
              browser_download_url: string;
            }[];
          } | null,
        ) => {
          // The Lince installer window; older releases only have the NSIS setup.
          const assets = release?.assets ?? [];
          const asset =
            assets.find((item) => /^Lince-Setup\.exe$/i.test(item.name)) ??
            assets.find((item) => /_x64-setup\.exe$/i.test(item.name));
          const appImage = assets.find((item) =>
            /\.AppImage$/i.test(item.name),
          );
          const deb = assets.find((item) => /\.deb$/i.test(item.name));
          if (asset)
            setInstaller({
              url: asset.browser_download_url,
              version: release?.tag_name,
              size: asset.size,
              appImage: appImage?.browser_download_url,
              deb: deb?.browser_download_url,
            });
        },
      )
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return installer;
}
type Platform = "windows" | "linux" | "mobile" | "other";
function detectPlatform(): Platform {
  const agent = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(agent)) return "mobile";
  if (/Windows/i.test(agent)) return "windows";
  if (/Linux|X11/i.test(agent)) return "linux";
  return "other";
}
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}
function track(name: string, params: Record<string, unknown> = {}) {
  window.gtag?.("event", name, params);
}
const systemGroups = [
  {
    maker: "Nintendo",
    names: [
      "NES",
      "Super Nintendo",
      "Nintendo 64",
      "Game Boy",
      "Game Boy Advance",
      "Nintendo DS",
      "Nintendo Switch",
    ],
  },
  { maker: "Sega", names: ["Master System", "Mega Drive"] },
  {
    maker: "Sony",
    names: ["PlayStation", "PlayStation 2", "PlayStation 3", "PSP"],
  },
  { maker: t("Other"), names: ["Arcade", "MS-DOS"] },
];
const steps = [
  {
    title: t("Install Lince"),
    text: t("One small installer. Updates arrive on their own."),
  },
  {
    title: t("Choose your games folder"),
    text: t("Your games appear with covers, years and descriptions."),
  },
  {
    title: t("Press play"),
    text: t(
      "The right emulator downloads and configures itself. Plug in a controller and go.",
    ),
  },
];
// The looks that ship in Settings > Appearance, drawn at thumbnail size.
const themes: {
  name: string;
  bg: string;
  panel: string;
  text: string;
  accent: string;
  radius: number;
  backdrop?: string;
}[] = [
  {
    name: t("Default"),
    bg: "#060d0f",
    panel: "#060d0f",
    text: "#e9eaee",
    accent: "#4fe3a0",
    radius: 1,
    backdrop:
      "radial-gradient(60% 55% at 82% 12%, #1c5f55, transparent 70%), radial-gradient(55% 50% at 18% 92%, #154c3a, transparent 70%), #060d0f",
  },
  {
    name: t("Charcoal"),
    bg: "#000000",
    panel: "#0a0a0a",
    text: "#ededed",
    accent: "#ededed",
    radius: 0.5,
  },
  {
    name: t("Cartridge"),
    bg: "#17140f",
    panel: "#201c15",
    text: "#efe6d2",
    accent: "#e0a43a",
    radius: 0.75,
  },
  {
    name: t("Brick"),
    bg: "#0f380f",
    panel: "#306230",
    text: "#cadc9f",
    accent: "#9bbc0f",
    radius: 0,
  },
  {
    name: t("Classic gray"),
    bg: "#d6d3cc",
    panel: "#c4c0b8",
    text: "#26252d",
    accent: "#5b4b8a",
    radius: 1.25,
  },
  {
    name: t("Glass"),
    bg: "#0c1020",
    panel: "#ffffff22",
    text: "#f4f6ff",
    accent: "#9fc3ff",
    radius: 1,
    backdrop: "linear-gradient(140deg, #3a1c71, #0f6a8c)",
  },
  {
    name: t("Midnight"),
    bg: "#0c1020",
    panel: "#141a30",
    text: "#e4e8f7",
    accent: "#7aa2ff",
    radius: 1.5,
    backdrop: "linear-gradient(160deg, #0c1020, #241338)",
  },
  {
    name: t("Your picture"),
    bg: "#0c0c0c",
    panel: "#0c0c0caa",
    text: "#f2f2f2",
    accent: "#f2f2f2",
    radius: 1,
    backdrop: "url(./art/mario-world.jpg) center / cover",
  },
];
const features = [
  {
    title: t("Covers and details, filled in"),
    text: t("Add a game and it shows up with its cover, year and description."),
  },
  {
    title: t("Make it look like yours"),
    text: t(
      "Pick colors, corners and a font, or put a picture or video behind everything.",
    ),
  },
  {
    title: t("Controller-first TV mode"),
    text: t("Switch to full screen and browse your library from the couch."),
  },
  {
    title: t("Resume where you stopped"),
    text: t("Jump back into your last session and keep save states."),
  },
  {
    title: "Nintendo Switch",
    text: t(
      "Add Switch games and play them with the emulator you already use.",
    ),
  },
  {
    title: t("Achievements"),
    text: t("Earn RetroAchievements in games you already know by heart."),
  },
  {
    title: t("Friends and chat"),
    text: t("Add friends, send messages and see what they're playing."),
  },
  {
    title: t("Discord status"),
    text: t("Your Discord profile shows the game you're playing."),
  },
];
const faqs: {
  q: string;
  a: ReactNode;
}[] = [
  {
    q: t("Is it really free?"),
    a: t(
      "Yes. There's no price, no subscription and no ads. The code is open source under the MIT license.",
    ),
  },
  {
    q: t("Does it come with games?"),
    a: t(
      "No. Lince is a launcher. You add games you own from a folder on your PC, or from download sources you add yourself.",
    ),
  },
  {
    q: t("Do I have to set up emulators?"),
    a: t(
      "No. The first time you play a system, Lince downloads and configures its emulator. Nintendo Switch is the exception: you bring your own emulator.",
    ),
  },
  {
    q: t("Do my friends need to install anything?"),
    a: t(
      "No. Friends join your Party from a link in their browser. Your phone connects the same way.",
    ),
  },
  {
    q: t('Windows says "Windows protected your PC". Is it safe?'),
    a: (
      <>
        {t(
          "The installer isn't code-signed yet, so SmartScreen warns about it. Click ",
        )}
        <b>{t("More info")}</b>
        {t(", then ")}
        <b>{t("Run anyway")}</b>
        {t(". All of the code is public on")}{" "}
        <a href={REPO} target="_blank" rel="noreferrer">
          {"GitHub"}
        </a>
        {"."}
      </>
    ),
  },
  {
    q: t("Do I need an account?"),
    a: t("Not to play. You only sign in for friends, chat and Parties."),
  },
  {
    q: t("Does it run on Mac or Linux?"),
    a: t(
      "Linux, yes: there's an AppImage for any distribution and a .deb for Ubuntu and Debian. Mac isn't supported yet.",
    ),
  },
];
function formatSize(bytes?: number) {
  return bytes ? `${Math.round(bytes / 1024 / 1024)} MB` : undefined;
}
function WindowsMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M0 2.2 6.5 1.3v6.2H0zM7.3 1.2 16 0v7.5H7.3zM0 8.3h6.5v6.3L0 13.7zM7.3 8.3H16V16l-8.7-1.2z"
      />
    </svg>
  );
}
const VIEWBOX = "-10.5 -52.5 880 880";
const lynxMask = (eyesOnly: boolean) => {
  // The head with its eyes cut out, or only the eyes.
  const parts = LYNX.split(/(?=M)/);
  const d = eyesOnly ? parts.slice(1).join("") : LYNX;
  return `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}"><path fill-rule="evenodd" d="${d}"/></svg>`,
  )}")`;
};
const HEAD = lynxMask(false);
const EYES = lynxMask(true);
/** How far the page dives into the eye at the end of the scroll. */
const DIVE = 22;

/**
 * The lynx, lit by the aurora, waits after the hero. Scrolling dives through
 * its left eye, and the app's window waits on the other side, lit by the
 * aurora. Without motion it
 * is the words, the lynx, then the app, one under the other.
 */
function Portal() {
  const root = useRef<HTMLElement>(null);
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const el = root.current;
    if (!el || still) return;
    let frame = 0;
    const smooth = (a: number, b: number, x: number) => {
      const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const run = box.height - window.innerHeight;
      const p = run > 0 ? Math.min(1, Math.max(0, -box.top / run)) : 0;
      const dive = smooth(0.12, 0.78, p);
      el.style.setProperty("--dive", String(Math.pow(DIVE, dive)));
      el.style.setProperty("--glide", String(smooth(0.12, 0.5, p)));
      el.style.setProperty("--words", String(1 - smooth(0.02, 0.22, p)));
      el.style.setProperty("--veil", String(1 - smooth(0.7, 0.8, p)));
      el.style.setProperty("--arrive", String(smooth(0.3, 0.7, p)));
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
    };
  }, [still]);

  return (
    <section
      ref={root}
      className={still ? "portal still" : "portal"}
      aria-label={t("Look closer.")}
    >
      <div className="portal-view">
        {/* Inside the eye: the app's window, lit by the aurora. */}
        <div className="portal-light" />
        <div className="portal-app">
          <div className="portal-window">
            <AppWindow />
          </div>
        </div>
        <div
          className="portal-veil"
          aria-hidden="true"
          style={{ "--eyes": EYES } as CSSProperties}
        >
          <div
            className="portal-head"
            style={{ maskImage: HEAD, WebkitMaskImage: HEAD }}
          >
            <AuroraCanvas offset={40} focus={0.5} />
          </div>
        </div>
        <p className="portal-words">{t("Look closer.")}</p>
      </div>
    </section>
  );
}

function Brand() {
  return (
    <a className="brand" href="#top" aria-label={t("Lince home")}>
      <img src={`${ROOT}lince.svg`} alt="" width="26" height="26" />
      {"Lince"}
    </a>
  );
}
function DownloadButton({
  installer,
  platform,
  where,
  onDownload,
  compact = false,
}: {
  installer: Installer;
  platform: Platform;
  where: string;
  onDownload: () => void;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  if (platform === "mobile") {
    const share = async () => {
      track("send_to_pc", { where });
      try {
        if (navigator.share)
          await navigator.share({
            title: "Lince",
            text: t("Download Lince on my PC"),
            url: SITE,
          });
        else {
          await navigator.clipboard.writeText(SITE);
          setCopied(true);
        }
      } catch {
        // The share sheet was closed.
      }
    };
    return (
      <button
        className={`download ${compact ? "compact" : ""}`}
        onClick={share}
      >
        <Share2 size={compact ? 16 : 19} />
        {t(
          copied
            ? "Link copied"
            : compact
              ? "Send to PC"
              : "Send the link to my PC",
        )}
      </button>
    );
  }
  if (platform === "linux")
    return (
      <a
        className={`download ${compact ? "compact" : ""}`}
        href={installer.appImage ?? `${REPO}/releases/latest`}
        onClick={() =>
          track("file_download", {
            where,
            version: installer.version,
            file_name: "AppImage",
          })
        }
      >
        <Download size={compact ? 15 : 18} />
        {t(compact ? "Download" : "Download for Linux")}
      </a>
    );
  return (
    <a
      className={`download ${compact ? "compact" : ""}`}
      href={installer.url}
      onClick={() => {
        track("file_download", {
          where,
          version: installer.version,
          file_name: "Lince-Setup.exe",
        });
        onDownload();
      }}
    >
      <WindowsMark size={compact ? 15 : 18} />
      {t(compact ? "Download" : "Download for Windows")}
    </a>
  );
}
function DownloadNote({
  installer,
  platform,
}: {
  installer: Installer;
  platform: Platform;
}) {
  if (platform === "mobile")
    return (
      <p className="download-note">
        {t(
          "Lince is a Windows app. Send yourself the link and download it on your PC.",
        )}
      </p>
    );
  if (platform === "other")
    return (
      <p className="download-note">
        {t(
          "Lince runs on Windows 10 and 11 and on Linux. Mac isn't supported yet.",
        )}
      </p>
    );
  if (platform === "linux")
    return (
      <p className="download-note">
        {t("Free for Linux. The AppImage runs on any distribution;")}{" "}
        <a href={installer.deb ?? `${REPO}/releases/latest`}>
          {t("get the .deb for Ubuntu and Debian")}
        </a>
        {"."}
      </p>
    );
  const size = formatSize(installer.size);
  return (
    <p className="download-note">
      {t("Free for Windows 10 and 11")}
      {size ? `, ${size}` : ""}
      {"."}
      {installer.version
        ? t(" Version {version}.", {
            version: installer.version.replace(/^v/, ""),
          })
        : ""}
    </p>
  );
}
function AfterDownload({ onClose, url }: { onClose: () => void; url: string }) {
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="after-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          className="modal-close"
          aria-label={t("Close")}
          onClick={onClose}
        >
          <X size={18} />
        </button>
        <h2 id="after-title">{t("Your download started")}</h2>
        <ol className="install-steps">
          <li>
            <b>{t("Open Lince-Setup.exe")}</b>
            <span>{t("You'll find it in your Downloads folder.")}</span>
          </li>
          <li>
            <b>{t("If Windows shows a blue warning")}</b>
            <span>
              {t(
                "Click More info, then Run anyway. The installer isn't code-signed yet.",
              )}
            </span>
          </li>
          <li>
            <b>{t("Add your games and press play")}</b>
            <span>{t("Each emulator sets itself up the first time.")}</span>
          </li>
        </ol>
        <p className="modal-retry">
          {t("Nothing happened? ")}
          <a href={url}>{t("Download again")}</a>
        </p>
      </section>
    </div>
  );
}
const libraryCovers = [
  { id: "mario-world", name: "Super Mario World", system: "SNES" },
  { id: "sonic", name: "Sonic the Hedgehog", system: "MD" },
  { id: "chrono-trigger", name: "Chrono Trigger", system: "SNES" },
  { id: "metroid", name: "Super Metroid", system: "SNES" },
  { id: "crash", name: "Crash Bandicoot", system: "PS1" },
];
// The app itself, drawn with the same layout and colors it ships with.
function AppWindow() {
  const nav = [
    { icon: Home, label: t("Home"), active: true },
    { icon: Library, label: t("Library") },
    { icon: Compass, label: t("Catalog") },
    { icon: Download, label: t("Downloads") },
    { icon: Link2, label: t("Sources") },
    { icon: Settings, label: t("Settings") },
  ];
  return (
    <div className="appwin" aria-hidden="true">
      {/* The title bar as it ships: the mark alone, then the window buttons. */}
      <div className="appwin-bar">
        <img src={`${ROOT}lince.svg`} alt="" width="16" height="16" />
        <span className="appwin-controls">
          <Minus size={14} strokeWidth={1.6} />
          <Square size={11} strokeWidth={1.8} />
          <X size={14} strokeWidth={1.6} />
        </span>
      </div>
      <aside className="appwin-side">
        <div className="appwin-profile">
          <i />
          <span>
            <b>{t("Player one")}</b>
            <small>{t("Friends and account")}</small>
          </span>
        </div>
        <ul className="appwin-nav">
          {nav.map(({ icon: Icon, label, active }) => (
            <li key={label} className={active ? "active" : undefined}>
              <Icon size={16} strokeWidth={1.8} />
              {label}
            </li>
          ))}
        </ul>
        <p className="appwin-group">{t("Play together")}</p>
        <ul className="appwin-nav">
          <li>
            <Smartphone size={16} strokeWidth={1.8} />
            {t("Play on your phone")}
          </li>
          <li>
            <Users size={16} strokeWidth={1.8} />
            {t("Play with friends")}
          </li>
        </ul>
        <p className="appwin-group">{t("My library")}</p>
        <ul className="appwin-games">
          {libraryCovers.slice(0, 4).map((game) => (
            <li key={game.id}>
              <img src={`${ROOT}art/${game.id}.jpg`} alt="" />
              {game.name}
            </li>
          ))}
        </ul>
      </aside>
      <div className="appwin-main">
        <div className="appwin-top">
          <b>{t("Home")}</b>
          <span className="appwin-pill">{"Big Picture"}</span>
          <span className="appwin-search">{t("Search games")}</span>
        </div>
        {/* The home as it ships now: the 1.6 banner, then playing together. */}
        <img
          className="appwin-banner"
          src={`${ROOT}art/lince-1-6-banner.webp`}
          alt=""
        />
        <div className="appwin-together">
          <div>
            <i>
              <Smartphone size={16} strokeWidth={1.8} />
            </i>
            <span>
              <b>{t("Play on your phone")}</b>
              <small>{t("Take your games to another screen.")}</small>
            </span>
            <em>{t("Connect phone")}</em>
          </div>
          <div>
            <i>
              <Users size={16} strokeWidth={1.8} />
            </i>
            <span>
              <b>{t("Play with friends")}</b>
              <small>{t("Open a match and invite your friends.")}</small>
            </span>
            <em>{t("Start a Party")}</em>
          </div>
        </div>
        <p className="appwin-title">{t("My library")}</p>
        <div className="appwin-cards">
          {libraryCovers.map((game) => (
            <figure key={game.id}>
              <img src={`${ROOT}art/${game.id}.jpg`} alt="" />
              <figcaption>
                <b>{game.name}</b>
                <span>{game.system}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
export function Website() {
  const installer = useInstaller();
  const [platform] = useState(detectPlatform);
  const [downloaded, setDownloaded] = useState(false);
  const button = (where: string, compact = false) => (
    <DownloadButton
      installer={installer}
      platform={platform}
      where={where}
      compact={compact}
      onDownload={() => setDownloaded(true)}
    />
  );
  return (
    <div className="site" id="top">
      <a className="skip-link" href="#main">
        {t("Skip to content")}
      </a>
      <header className="header">
        <div className="wrap header-inner">
          <Brand />
          <nav aria-label={t("Main")}>
            <a href="#how">{t("How it works")}</a>
            <a href="#look">{t("Your look")}</a>
            <a href="#friends">{t("Play with friends")}</a>
            <a
              href={ARCADE_URL}
              onClick={() => track("arcade_open", { where: "header" })}
            >
              {t("Arcade")}
            </a>
            <a href="#faq">{t("FAQ")}</a>
            <a
              href={DEMO}
              onClick={() => track("demo_open", { where: "header" })}
            >
              {t("Demo")}
            </a>
          </nav>
          <div className="header-end">
            <a
              className="header-link"
              href={REPO}
              target="_blank"
              rel="noreferrer"
              aria-label={t("Lince on GitHub")}
            >
              <Github size={19} />
            </a>
            <LanguagePicker />
            {button("header", true)}
          </div>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          {/* The same aurora as the app's intro, drawn on the GPU. */}
          <AuroraCanvas className="aurora" focus={0.45} />
          <div className="wrap hero-copy">
            <h1>{t("All your retro games in one place, ready to play.")}</h1>
            <p className="lede">
              {t(
                "Lince is a free launcher for Windows and Linux. Add your games, press play, and it sets up the emulator for you. Friends can even join from their browser.",
              )}
            </p>
            <div className="hero-action">
              {button("hero")}
              <a
                className="demo-button"
                href={DEMO}
                onClick={() => track("demo_open", { where: "hero" })}
              >
                {t("Play in your browser, no account")}
              </a>
            </div>
            <DownloadNote installer={installer} platform={platform} />
          </div>
        </section>

        <Portal />

        <SystemsMarquee
          groups={systemGroups}
          more={{
            href: CONSOLES,
            label: t("See how to play each console on PC"),
          }}
        />

        <StepsLive
          steps={steps}
          covers={[
            "mario-world",
            "sonic",
            "chrono-trigger",
            "metroid",
            "crash",
            "donkey-kong",
          ]}
        />

        <ThemePlayground themes={themes}>
          <AppWindow />
        </ThemePlayground>

        <section className="friends wrap" id="friends">
          <div className="friends-panel">
            <div className="friends-copy">
              <h2>{t("Your friends join from a link")}</h2>
              <p>
                {t(
                  "The game runs on your PC. Start a Party and send the link: up to three friends play along from their browser, with a keyboard or a controller, and you can chat while you play.",
                )}
              </p>
              <p>
                {t(
                  "Your phone works the same way. Scan a code and it becomes a second screen with touch controls.",
                )}
              </p>
            </div>
            <div className="party" aria-hidden="true">
              <div className="party-screen">
                <img src={`${ROOT}art/mario-kart.jpg`} alt="" loading="lazy" />
                <div className="party-chat">
                  <span>
                    <b>{"Ana"}</b>
                    {t(" rematch?")}
                  </span>
                  <span>
                    <b>{"Leo"}</b>
                    {t(" one more cup")}
                  </span>
                </div>
              </div>
              <ul className="party-players">
                <li>
                  <i className="p1" />
                  {t("You")}
                </li>
                <li>
                  <i className="p2" />
                  {"Ana"}
                </li>
                <li>
                  <i className="p3" />
                  {"Leo"}
                </li>
                <li className="open">
                  <i />
                  {t("Open seat")}
                </li>
              </ul>
            </div>
          </div>
        </section>

        <ArcadeSection onOpen={(where) => track("arcade_open", { where })} />

        <FeatureBento features={features} />

        <section className="faq wrap" id="faq">
          <h2>{t("Questions")}</h2>
          <div>
            {faqs.map((item, index) => (
              <details key={item.q} open={index === 0}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="final">
          <p className="final-word" aria-hidden="true">
            {"Lince"}
          </p>
          <div className="wrap final-inner">
            <h2>{t("Ready when you are")}</h2>
            <p>{t("Free, open source and set up in a couple of minutes.")}</p>
            <div className="final-action">
              {button("footer")}
              <DownloadNote installer={installer} platform={platform} />
            </div>
          </div>
        </section>
      </main>

      <footer className="footer wrap">
        <Brand />
        <nav aria-label={t("Footer")}>
          <a href={REPO} target="_blank" rel="noreferrer">
            {t("Source code")}
          </a>
          <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">
            {t("Report a problem")}
          </a>
          <a href={ARCADE_URL}>{t("Arcade")}</a>
          <a href={CONSOLES}>{t("Consoles")}</a>
          <a href={`${ROOT}credits.html`}>{t("Credits and licenses")}</a>
        </nav>
        <p>
          {t(
            "Lince doesn't include or distribute games. Game artwork belongs to its respective owners.",
          )}
        </p>
      </footer>

      {downloaded && (
        <AfterDownload
          url={installer.url}
          onClose={() => setDownloaded(false)}
        />
      )}
    </div>
  );
}
