import {
  alternativeIds,
  alternativeLabel,
  alternativePath,
} from "./alternatives/links";
import { guidesLabel, guidesPath } from "./guides/links";
import { language, languageFolders, ROOT, t } from "./i18n";
import { LanguagePicker } from "./LanguagePicker";
import { useEffect, useState, type ReactNode } from "react";
import { Download, Github, Play, X } from "lucide-react";
import { AuroraCanvas } from "../../shared/AuroraCanvas";
import { ArcadeSection, ARCADE_URL } from "./ArcadeSection";
import { AsciiLynx } from "./AsciiLynx";
import { StepsLive } from "./Showcase";
const REPO = "https://github.com/kauanbgs/lince";
// Stable asset name published with every release; used until the API answers.
const DOWNLOAD_FALLBACK = `${REPO}/releases/latest/download/Lince-Setup.exe`;
const LATEST_RELEASE_API =
  "https://api.github.com/repos/kauanbgs/lince/releases/latest";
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
      "PC games open directly. For consoles, the right emulator downloads and configures itself.",
    ),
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
      "No. PC games don't need one, and the first time you play a console, Lince downloads and configures its emulator. Nintendo Switch is the exception: you bring your own emulator.",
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
/** The three things Lince does that a folder of games doesn't. */
const pillars = [
  {
    title: t("No emulator to set up"),
    text: t(
      "PC games need none. The first time you play a console, Lince downloads and configures the right one.",
    ),
  },
  {
    title: t("A library that looks the part"),
    text: t("Covers, years and descriptions fill in on their own."),
  },
  {
    title: t("Friends join from a link"),
    text: t("They play along in their browser, with nothing to install."),
  },
];
/** What Lince is, said plainly, with the download right beside it. */
function WhatIs({ children }: { children: ReactNode }) {
  return (
    <section className="what wrap" aria-labelledby="what-title">
      <AsciiLynx />
      <div className="what-body">
        <div className="what-copy">
          <h2 id="what-title">
            {/* The name in the lynx's own green gradient, in every language. */}
            {t("What is Lince?")
              .split("Lince")
              .map((part, index) => (
                <span key={index}>
                  {index > 0 && <span className="what-name">{"Lince"}</span>}
                  {part}
                </span>
              ))}
          </h2>
          <p>
            {t(
              "Lince brings all your games together in one place: PC games and consoles from NES to PlayStation 3. PC games open directly, and the right emulator for each console sets itself up. Free and open source.",
            )}
          </p>
          <div className="what-action">{children}</div>
        </div>
        <ul className="what-pillars">
          {pillars.map(({ title, text }, index) => (
            <li key={title}>
              <i aria-hidden="true">{String(index + 1).padStart(2, "0")}</i>
              <span>
                <b>{title}</b>
                {text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** What people already did with Lince, then a way to join them. */
const stats = [
  { value: t("100k+"), label: t("people know the project") },
  { value: t("2,500+"), label: t("downloads") },
  { value: t("$0"), label: t("no ads, no subscription") },
];
function Proof({ children }: { children: ReactNode }) {
  return (
    <section className="proof wrap" aria-labelledby="proof-title">
      <ul className="proof-stats">
        {stats.map((stat) => (
          <li key={stat.label}>
            <b>{stat.value}</b>
            <span>{stat.label}</span>
          </li>
        ))}
      </ul>
      <div className="proof-cta">
        <h2 id="proof-title">{t("Your first game runs in two minutes")}</h2>
        <p>
          {t(
            "Install it, pick your games folder and press play. Works with PC games, NES, SNES, Nintendo 64, PlayStation 1, 2 and 3, PSP, Game Boy, DS, Switch and more.",
          )}{" "}
          <a href={CONSOLES}>{t("See how to play each console on PC")}</a>
        </p>
        <div className="proof-action">{children}</div>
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
  // Lince on a phone is the site itself: nothing to download.
  if (platform === "mobile")
    return (
      <a
        className={`download ${compact ? "compact" : ""}`}
        href={DEMO}
        onClick={() => track("demo_open", { where })}
      >
        <Play size={compact ? 15 : 18} fill="currentColor" />
        {t(compact ? "Play" : "Play now")}
      </a>
    );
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
          "Free, right here in your browser. No account and nothing to install.",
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
            <h1>{t("All your games in one place, ready to play.")}</h1>
            <p className="lede">
              {t(
                platform === "mobile"
                  ? "Pick a game and play it on your phone in one tap. Your own console games work too: open the file and it joins your library."
                  : "Lince is a free launcher for Windows and Linux. Your PC and console games share one library: just press play, and it sets up any emulator for you. Friends can even join from their browser.",
              )}
            </p>
            <div className="hero-action">
              {button("hero")}
              {platform !== "mobile" && (
                <a
                  className="demo-button"
                  href={DEMO}
                  onClick={() => track("demo_open", { where: "hero" })}
                >
                  {t("Play in your browser, no account")}
                </a>
              )}
            </div>
            <DownloadNote installer={installer} platform={platform} />
          </div>
        </section>

        {/* Below the hero the black turns into a softer gray. */}
        <div className="rest">
          <WhatIs>{button("what")}</WhatIs>

          <StepsLive
            steps={steps}
            covers={[
              "hades",
              "mario-world",
              "celeste",
              "sonic",
              "cuphead",
              "hollow-knight",
              "portal-2",
              "stardew-valley",
            ]}
          />

          <Proof>
            {button("proof")}
            {platform !== "mobile" && (
              <a
                className="demo-button"
                href={DEMO}
                onClick={() => track("demo_open", { where: "proof" })}
              >
                {t("Play in your browser, no account")}
              </a>
            )}
          </Proof>

          <ArcadeSection onOpen={(where) => track("arcade_open", { where })} />

          {/* The last call: the aurora from the top again, framed, with the
              download and what people already did with Lince. */}
          <section className="final wrap" aria-labelledby="final-title">
            <div className="final-panel">
              <AuroraCanvas className="final-aurora" focus={0.55} offset={30} />
              <div className="final-inner">
                <img
                  className="final-mark"
                  src={`${ROOT}lince.svg`}
                  alt=""
                  width="56"
                  height="56"
                />
                <h2 id="final-title">{t("Your games are waiting")}</h2>
                <p>
                  {t(
                    "Free, with no ads, and ready in two minutes. Add your games and press play.",
                  )}
                </p>
                <div className="final-action">
                  {button("footer")}
                  {platform !== "mobile" && (
                    <a
                      className="demo-button"
                      href={DEMO}
                      onClick={() => track("demo_open", { where: "footer" })}
                    >
                      {t("Play in your browser, no account")}
                    </a>
                  )}
                </div>
                <DownloadNote installer={installer} platform={platform} />
                <p className="final-proof">
                  {t("Over 2,500 downloads and 100k people who know Lince.")}
                </p>
              </div>
            </div>
          </section>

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
        </div>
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
          <a href={ROOT + guidesPath[language]}>{guidesLabel[language]}</a>
          {alternativeIds.slice(0, 3).map((id) => (
            <a key={id} href={ROOT + alternativePath(language, id)}>
              {alternativeLabel(language, id)}
            </a>
          ))}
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
