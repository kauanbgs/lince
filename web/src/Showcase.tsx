// The sections under the dive: each one shows the app doing something
// instead of describing it. All motion pauses off screen and stops for
// people who ask the system for less of it.
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { FolderOpen, Gamepad2, Play, Trophy } from "lucide-react";
import { ROOT, t } from "./i18n";
import "./showcase.css";

const still = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True while the element is on screen; motion runs only then. */
function useOnScreen<T extends Element>(margin = "0px") {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new IntersectionObserver(
      ([entry]) => setOn(entry.isIntersecting),
      { rootMargin: margin },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, [margin]);
  return [ref, on] as const;
}

/** How far the element has travelled through the screen, 0 to 1. */
function useTravel<T extends HTMLElement>(name: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const h = window.innerHeight;
      const p = (h - box.top) / (h + box.height);
      el.style.setProperty(name, String(Math.min(1, Math.max(0, p))));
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
  }, [name]);
  return ref;
}

/* Systems: their names, huge, sliding past in opposite directions. */
export function SystemsMarquee({
  groups,
  more,
}: {
  groups: { maker: string; names: string[] }[];
  /** A link to the page of every console. */
  more: { href: string; label: string };
}) {
  const ref = useTravel<HTMLElement>("--m");
  const all = groups.flatMap((g) =>
    g.names.map((name) => ({ name, maker: g.maker })),
  );
  const rows = [all.slice(0, 6), all.slice(6, 11), all.slice(11)];
  return (
    <section ref={ref} className="mq" aria-label={t("Supported systems")}>
      <h2 className="mq-title wrap">
        {t("Plays games from every system you grew up with")}
      </h2>
      <p className="mq-more wrap">
        <a href={more.href}>{more.label}</a>
      </p>
      {/* The list as text, for screen readers and search. */}
      <ul className="sr-only">
        {all.map((s) => (
          <li key={s.name}>{`${s.maker}: ${s.name}`}</li>
        ))}
      </ul>
      <div className="mq-rows" aria-hidden="true">
        {rows.map((row, i) => (
          <div key={i} className={`mq-row mq-row-${i}`}>
            {[...row, ...row, ...row].map((s, j) => (
              <span key={j} className="mq-name">
                <small>{s.maker}</small>
                {s.name}
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/* Three steps, each one playing out in a small screen of its own. */
export function StepsLive({
  steps,
  covers,
}: {
  steps: { title: string; text: string }[];
  covers: string[];
}) {
  const [ref, on] = useOnScreen<HTMLElement>();
  const scenes: ReactNode[] = [
    <div className="sl-install" key="install">
      <span className="sl-file">Lince-Setup.exe</span>
      <span className="sl-bar">
        <i />
      </span>
      <span className="sl-done">{t("Installing")}</span>
    </div>,
    <div className="sl-folder" key="folder">
      <FolderOpen size={22} strokeWidth={1.6} />
      <div className="sl-grid">
        {covers.slice(0, 6).map((id, i) => (
          <img
            key={id}
            src={`${ROOT}art/${id}.jpg`}
            alt=""
            loading="lazy"
            style={{ "--i": i } as CSSProperties}
          />
        ))}
      </div>
    </div>,
    <div className="sl-play" key="play">
      <img src={`${ROOT}art/zelda.jpg`} alt="" loading="lazy" />
      <span className="sl-button">
        <Play size={16} fill="currentColor" />
        {t("Play")}
      </span>
      <Gamepad2 className="sl-pad" size={26} strokeWidth={1.6} />
    </div>,
  ];
  return (
    <section ref={ref} className={on ? "sl on wrap" : "sl wrap"} id="how">
      <h2>{t("Playing in three steps")}</h2>
      <ol>
        {steps.map((step, i) => (
          <li key={step.title}>
            <div className="sl-scene" aria-hidden="true">
              {scenes[i]}
            </div>
            <span className="sl-num" aria-hidden="true">
              {i + 1}
            </span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

type Theme = {
  name: string;
  bg: string;
  panel: string;
  text: string;
  accent: string;
  radius: number;
  backdrop?: string;
};

/* The looks, tried on the app itself, right here. */
export function ThemePlayground({
  themes,
  children,
}: {
  themes: Theme[];
  children: ReactNode;
}) {
  const [ref, on] = useOnScreen<HTMLElement>("-20% 0px");
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false);
  // It shows itself off until the visitor picks one.
  useEffect(() => {
    if (!on || touched || still()) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % themes.length),
      2400,
    );
    return () => window.clearInterval(timer);
  }, [on, touched, themes.length]);
  const theme = themes[index];
  const vars = {
    "--t-bg": theme.bg,
    "--t-panel": theme.panel,
    "--t-text": theme.text,
    "--t-accent": theme.accent,
    "--t-r": theme.radius,
    "--t-backdrop": theme.backdrop ?? theme.bg,
    "--t-solid": theme.backdrop ? "35%" : "100%",
  } as CSSProperties;
  return (
    <section ref={ref} className="pg" id="look">
      <div className="wrap pg-copy">
        <h2>{t("Make it look like yours")}</h2>
        <p>
          {t(
            "Pick the colors, how round the corners are and the font. Put a gradient, a picture or a video behind everything, and share your look with a friend as a line of text.",
          )}
        </p>
      </div>
      <div
        className="wrap pg-chips"
        role="group"
        aria-label={t("Make it look like yours")}
      >
        {themes.map((item, i) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={i === index}
            onClick={() => {
              setTouched(true);
              setIndex(i);
            }}
          >
            <i
              style={{
                background: item.backdrop ?? item.bg,
                boxShadow: `inset 0 0 0 3px ${item.accent}`,
              }}
            />
            {item.name}
          </button>
        ))}
      </div>
      <div className="wrap pg-stage" style={vars}>
        {children}
      </div>
    </section>
  );
}

/* Everything else, each one doing its thing in a tile. */
export function FeatureBento({
  features,
}: {
  features: { title: string; text: string }[];
}) {
  const [ref, on] = useOnScreen<HTMLElement>();
  const [seconds, setSeconds] = useState(1394);
  useEffect(() => {
    if (!on || still()) return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [on]);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60,
  ).padStart(2, "0")}`;
  const [covers, , tv, resume, sw, ach, chat, discord] = features;
  const tile = (
    area: string,
    item: { title: string; text: string },
    demo: ReactNode,
  ) => (
    <article className={`fb-tile fb-${area}`}>
      <div className="fb-demo" aria-hidden="true">
        {demo}
      </div>
      <h3>{item.title}</h3>
      <p>{item.text}</p>
    </article>
  );
  return (
    <section ref={ref} className={on ? "fb on wrap" : "fb wrap"}>
      <h2>{t("Everything else you'd expect")}</h2>
      <div className="fb-grid">
        {tile(
          "tv",
          tv,
          <div className="fb-tvset">
            <div className="fb-tvrow">
              {[
                "mario-world",
                "sonic",
                "chrono-trigger",
                "metroid",
                "crash",
              ].map((id) => (
                <img key={id} src={`${ROOT}art/${id}.jpg`} alt="" loading="lazy" />
              ))}
              <b className="fb-focus" />
            </div>
          </div>,
        )}
        {tile(
          "ach",
          ach,
          <div className="fb-toast">
            <Trophy size={20} strokeWidth={1.8} />
            <span>
              <small>{t("Achievement unlocked")}</small>
              {t("Star collector")}
            </span>
          </div>,
        )}
        {tile(
          "disc",
          discord,
          <div className="fb-discord">
            <img src={`${ROOT}art/mario-world.jpg`} alt="" loading="lazy" />
            <span>
              <small>{t("Playing")}</small>
              <b>Super Mario World</b>
              <em>{t("{time} elapsed", { time: clock })}</em>
            </span>
          </div>,
        )}
        {tile(
          "chat",
          chat,
          <div className="fb-chat">
            <span>
              <b>Ana</b>
              {t(" rematch?")}
            </span>
            <span className="me">{t("Play")}</span>
            <span>
              <b>Leo</b>
              {t(" one more cup")}
            </span>
          </div>,
        )}
        {tile(
          "cov",
          covers,
          <div className="fb-covers">
            {["castlevania", "final-fantasy", "tekken"].map((id, i) => (
              <span key={id} style={{ "--i": i } as CSSProperties}>
                <img src={`${ROOT}art/${id}.jpg`} alt="" loading="lazy" />
              </span>
            ))}
          </div>,
        )}
        {tile(
          "res",
          resume,
          <div className="fb-resume">
            <img src={`${ROOT}art/donkey-kong.jpg`} alt="" loading="lazy" />
            <span>
              <small>{t("Continue playing")}</small>
              <b>Donkey Kong Country</b>
              <i>
                <i />
              </i>
            </span>
          </div>,
        )}
        {tile(
          "sw",
          sw,
          <div className="fb-switch">
            <Gamepad2 size={34} strokeWidth={1.4} />
          </div>,
        )}
      </div>
    </section>
  );
}
