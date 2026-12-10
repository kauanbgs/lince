import { useCallback, useEffect, useRef, useState } from "react";
import { LYNX } from "../../components/Brand";
import { t } from "../../i18n";
import { AuroraCanvas } from "../../../shared/AuroraCanvas";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "./RebrandIntro.css";

const INTRO_KEY = "lince-rebrand-intro-seen";
const VIEWBOX = "-10.5 -52.5 880 880";
/** The head as a mask, eyes cut out, for the aurora inside it. */
const MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}"><path fill-rule="evenodd" d="${LYNX}"/></svg>`,
)}")`;
/** When each aurora can be seen, matching the CSS timeline. */
const AURORA = [400, Infinity] as const;
const INSIDE = [1100, 6300] as const;
/** The longest it waits for the app to settle before it plays anyway. */
const WAIT_MAX = 2000;

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Everyone sees it once, whether they updated or just installed. */
export function shouldShowRebrandIntro(): boolean {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("intro"))
    return true;
  return !read(INTRO_KEY);
}

/**
 * The white lynx over a moving aurora, with an aurora flowing inside it for
 * a moment; then it rises and its name comes in under it.
 */
export function RebrandIntro({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  const go = useRef<HTMLButtonElement>(null);

  // It starts once both auroras can draw without stalling and the app has
  // finished its own start-up work, so the first seconds run smoothly. It
  // never waits more than WAIT_MAX.
  const [play, setPlay] = useState(false);
  const auroras = useRef(0);
  const [drawn, setDrawn] = useState(false);
  const auroraReady = useCallback(() => {
    auroras.current += 1;
    if (auroras.current === 2) setDrawn(true);
  }, []);
  useEffect(() => {
    const cap = window.setTimeout(() => setPlay(true), WAIT_MAX);
    return () => window.clearTimeout(cap);
  }, []);
  useEffect(() => {
    if (!drawn || play) return;
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => setPlay(true), { timeout: 800 })
      : window.setTimeout(() => setPlay(true), 200);
    return () =>
      window.cancelIdleCallback
        ? window.cancelIdleCallback(idle)
        : window.clearTimeout(idle);
  }, [drawn, play]);

  // The button takes focus once it is on screen, so Enter works too.
  useEffect(() => {
    if (!play) return;
    const timer = window.setTimeout(
      () => go.current?.focus({ preventScroll: true }),
      8400,
    );
    return () => window.clearTimeout(timer);
  }, [play]);

  // Only the button lets the app in.
  const finish = () => {
    if (done.current) return;
    done.current = true;
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      // Without storage it plays again next time; nothing else depends on it.
    }
    root.current?.classList.add("leaving");
    window.setTimeout(onDone, 420);
  };

  return (
    <div
      ref={root}
      className={play ? "rebrand-intro" : "rebrand-intro waiting"}
      role="dialog"
      aria-modal="true"
      aria-label={t("Lince, o novo nome do OpenRetro")}
    >
      {/* Northern lights over the whole screen, moving slowly. */}
      <AuroraCanvas
        className="rebrand-aurora"
        focus={0.3}
        during={AURORA}
        play={play}
        onReady={auroraReady}
      />
      <div className="rebrand-stack">
        <div className="rebrand-mark" aria-hidden="true">
          <svg className="rebrand-solid" viewBox={VIEWBOX}>
            <path d={LYNX} fillRule="evenodd" />
          </svg>
          <div
            className="rebrand-sky"
            style={{ maskImage: MASK, WebkitMaskImage: MASK }}
          >
            <AuroraCanvas
              offset={40}
              during={INSIDE}
              play={play}
              onReady={auroraReady}
            />
          </div>
        </div>
        <h1 className="rebrand-name">Lince</h1>
        <p className="rebrand-line">{t("Novo sistema, mesmas funções.")}</p>
        <button ref={go} type="button" className="rebrand-go" onClick={finish}>
          {t("Testar novo sistema")}
        </button>
      </div>
    </div>
  );
}
