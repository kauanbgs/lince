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
import { FolderOpen, Gamepad2, Play } from "lucide-react";
import { ROOT, t } from "./i18n";
import "./showcase.css";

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

/* Three steps, each one playing out in a small screen of its own. */
export function StepsLive({
  steps,
  covers,
}: {
  steps: { title: string; text: string }[];
  covers: string[];
}) {
  const [ref, on] = useOnScreen<HTMLElement>();
  /* Each step is the same small Lince window, peeking in from the corner. */
  const win = (title: string, body: ReactNode, extra = "") => (
    <div className={`sl-win ${extra}`}>
      <div className="sl-bar-top">
        <img src={`${ROOT}lince.svg`} alt="" />
        <span>{title}</span>
      </div>
      {body}
    </div>
  );
  const scenes: ReactNode[] = [
    win(
      "Lince-Setup.exe",
      <div className="sl-install">
        <img className="sl-icon" src={`${ROOT}lince.svg`} alt="" />
        <b>Lince</b>
        <span className="sl-bar">
          <i />
        </span>
        <span className="sl-status">
          {t("Installing")}
          <b className="sl-percent" />
        </span>
      </div>,
    ),
    win(
      t("Library"),
      <div className="sl-folder">
        <span className="sl-path">
          <FolderOpen size={14} strokeWidth={1.8} />
          D:\Games
        </span>
        <div className="sl-grid">
          {covers.slice(0, 8).map((id, i) => (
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
    ),
    win(
      "The Legend of Zelda",
      <div className="sl-play">
        <img src={`${ROOT}art/zelda.jpg`} alt="" loading="lazy" />
        <div className="sl-game">
          <small>Super Nintendo</small>
          <b>The Legend of Zelda</b>
          <span className="sl-button">
            <Play size={14} fill="currentColor" />
            {t("Play")}
          </span>
        </div>
        <Gamepad2 className="sl-pad" size={20} strokeWidth={1.6} />
      </div>,
      "sl-win-game",
    ),
  ];
  return (
    <section ref={ref} className={on ? "sl on wrap" : "sl wrap"} id="how">
      <h2>
        {/* "three steps" in the lynx's green, in whichever language. */}
        {t("Playing in three steps")
          .split(t("three steps"))
          .map((part, index) => (
            <span key={index}>
              {index > 0 && (
                <span className="sl-accent">{t("three steps")}</span>
              )}
              {part}
            </span>
          ))}
      </h2>
      <ol>
        {steps.map((step, i) => (
          <li key={step.title}>
            <div className="sl-scene" aria-hidden="true">
              {scenes[i]}
            </div>
            {/* The number, then a line on to the next step that fills in. */}
            <span className="sl-num" aria-hidden="true">
              <b>{String(i + 1).padStart(2, "0")}</b>
              {i < steps.length - 1 && <i />}
            </span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
