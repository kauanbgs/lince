import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AuroraCanvas } from "../../../shared/AuroraCanvas";
import { BrandMark, LYNX } from "../../components/Brand";
import { GameArtwork } from "../../components/GameArtwork";
import type { GameMetadata } from "../../types";
import { locale, t } from "../../i18n";

/** Heavy decorative layers are skipped when motion is off. */
export const motionEnabled = () =>
  document.documentElement.dataset.animations !== "false" &&
  !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const cardSelector = ".tv-game-grid > button, .tv-catalog-grid > button";

/** The zoom goes in between the lynx's eyes, at this point of its drawing. */
const ENTRY = { x: 470, y: 440 };
/** Middle of the drawing, and its side, in the same units. */
const HEAD = { x: 429.5, y: 387.5, side: 880 };
/** The lynx comes in, stays for a moment, and the console opens through it. */
const ARRIVE = 520;
const HOLD = 380;
const ZOOM = 920;
/** How long it waits for the aurora's first draw before going without it. */
const WAIT_MAX = 450;
/** A stalled frame counts as this much, so the animation never jumps. */
const STEP_MAX = 34;
/** Sharp enough for a shape in motion; 4K would only cost more. */
const MASK_MAX = 2560;

/**
 * Plays once when the console opens: the lynx is a window cut in the dark,
 * first with the aurora in it, then with the console, and the camera goes
 * through. Any key, click or controller button goes straight in. The page
 * underneath holds its own entrance (data-booting) until it can be seen.
 */
export function BootSplash() {
  const [done, setDone] = useState(() => !motionEnabled());
  const box = useRef<HTMLDivElement>(null);
  const mask = useRef<HTMLCanvasElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const aurora = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  useLayoutEffect(() => {
    const consoleRoot = box.current?.parentElement;
    const canvas = mask.current;
    const pen = canvas?.getContext("2d");
    if (done || !consoleRoot || !canvas) return;
    if (!pen) {
      setDone(true);
      return;
    }
    consoleRoot.setAttribute("data-booting", "");
    const open = () => consoleRoot.removeAttribute("data-booting");

    const lynx = new Path2D(LYNX);
    let width = 0;
    let height = 0;
    let base = 1; // Pixels per unit of the drawing, before the zoom.
    let deepest = 1;
    let drawn = -1;
    const fit = () => {
      width = consoleRoot.clientWidth;
      height = consoleRoot.clientHeight;
      const density = Math.min(devicePixelRatio, MASK_MAX / Math.max(1, width));
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      base = (aurora.current?.offsetWidth || 260) / HEAD.side;
      // Far enough in that both eyes and the outline are off the screen.
      deepest = Math.max(width / 2 / 74, height / 2 / 230) / base;
      drawn = -1;
    };
    const draw = (zoom: number, travel: number) => {
      if (zoom === drawn) return;
      drawn = zoom;
      // Slides from the lynx centred to the entry point centred.
      const x = HEAD.x + (ENTRY.x - HEAD.x) * travel;
      const y = HEAD.y + (ENTRY.y - HEAD.y) * travel;
      const unit = base * zoom;
      const density = canvas.width / Math.max(1, width);
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.globalCompositeOperation = "copy";
      pen.fillStyle = "#000";
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.globalCompositeOperation = "destination-out";
      pen.setTransform(
        unit * density,
        0,
        0,
        unit * density,
        (width / 2 - x * unit) * density,
        (height / 2 - y * unit) * density,
      );
      pen.fill(lynx, "evenodd");
      // The aurora is stuck to the lynx, so it only has to be its size.
      if (aurora.current)
        aurora.current.style.transform = `translate(${(HEAD.x - x) * unit}px, ${(HEAD.y - y) * unit}px) scale(${zoom})`;
    };
    fit();

    let frame = 0;
    let previous = 0;
    let waited = 0;
    let clock = 0;
    let rate = 1;
    let going = false;
    const held = new Set<string>();
    const pads = (first: boolean) => {
      for (const pad of navigator.getGamepads?.() ?? [])
        pad?.buttons.forEach((button, index) => {
          const key = `${pad.index}-${index}`;
          if (!button.pressed) held.delete(key);
          else if (first) held.add(key);
          else if (!held.has(key)) skip();
        });
    };
    const skip = () => {
      if (going) return;
      ready.current = true;
      rate = 2;
      clock = Math.max(clock, ARRIVE + HOLD);
    };
    const step = (now: number) => {
      const passed = previous ? Math.min(STEP_MAX, now - previous) : 0;
      pads(!previous);
      previous = now;
      if (!ready.current) {
        waited += passed;
        if (waited > WAIT_MAX) ready.current = true;
      } else clock += passed * rate;

      const arrive = 1 - (1 - Math.min(1, clock / ARRIVE)) ** 3;
      const t = Math.min(1, Math.max(0, (clock - ARRIVE - HOLD) / ZOOM));
      // A steady dive (each instant multiplies the size) that eases in.
      const dive = t ** 1.9;
      draw(
        (0.86 + 0.14 * arrive) * deepest ** dive,
        1 - (1 - Math.min(1, t * 1.6)) ** 2,
      );
      if (aurora.current) aurora.current.style.opacity = String(arrive);
      if (inside.current)
        inside.current.style.opacity = String(
          1 - Math.min(1, Math.max(0, (t - 0.12) / 0.5)),
        );
      // The dark thins out as it goes by, so the eyes don't cover the page.
      canvas.style.opacity = String(
        1 - Math.min(1, Math.max(0, (t - 0.62) / 0.3)),
      );
      if (t > 0.3 && !going) {
        going = true;
        open();
      }
      if (t >= 1) {
        setDone(true);
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // Frames stop in a hidden window; the console must not stay covered.
    const cap = window.setTimeout(() => setDone(true), 6000);
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("resize", fit);
    return () => {
      open();
      cancelAnimationFrame(frame);
      window.clearTimeout(cap);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("resize", fit);
    };
  }, [done]);

  if (done) return null;
  return (
    <div ref={box} className="fx-boot" aria-hidden="true">
      <div ref={inside} className="fx-boot-inside">
        <div ref={aurora} className="fx-boot-aurora">
          <AuroraCanvas offset={40} onReady={() => (ready.current = true)} />
        </div>
      </div>
      <canvas ref={mask} />
    </div>
  );
}

/** Pointer-driven 3D tilt and glare for grid cards. */
export function useCardTilt(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current;
    if (!element || !motionEnabled()) return;
    let frame = 0;
    let active: HTMLElement | null = null;
    const reset = (card: HTMLElement | null) => {
      card?.style.removeProperty("--rx");
      card?.style.removeProperty("--ry");
      card?.style.removeProperty("--mx");
      card?.style.removeProperty("--my");
      card?.removeAttribute("data-tilting");
    };
    const move = (event: PointerEvent) => {
      const card = (event.target as Element | null)?.closest?.(
        cardSelector,
      ) as HTMLElement | null;
      if (card !== active) {
        reset(active);
        active = card;
      }
      if (!card) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width;
        const y = (event.clientY - box.top) / box.height;
        card.style.setProperty("--ry", `${(x - 0.5) * 14}deg`);
        card.style.setProperty("--rx", `${(0.5 - y) * 12}deg`);
        card.style.setProperty("--mx", `${x * 100}%`);
        card.style.setProperty("--my", `${y * 100}%`);
        card.setAttribute("data-tilting", "");
      });
    };
    const leave = () => {
      reset(active);
      active = null;
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
    };
  }, [root]);
}

export function ConsoleClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <time className="fx-clock" dateTime={now.toISOString()}>
      {now.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}
    </time>
  );
}

/** Full-screen warp shown while the resolver and emulator start. */
export function LaunchSequence({ game }: { game?: GameMetadata }) {
  return (
    <div className="tv-launching fx-launch" role="status" aria-live="polite">
      {game && (
        <div className="fx-launch-art" aria-hidden="true">
          <GameArtwork
            game={{
              ...game,
              backgroundUrl: game.backgroundUrl ?? game.screenshots?.[0],
            }}
            hero
          />
        </div>
      )}
      <div className="fx-launch-warp" aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => (
          <i key={index} style={{ "--i": index } as CSSProperties} />
        ))}
      </div>
      <div className="fx-launch-core" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>
          <BrandMark />
        </span>
      </div>
      <p className="fx-launch-kicker">{t("Preparando o jogo")}</p>
      <h2>{game?.title ?? t("Iniciando")}</h2>
      <p>
        {t("Verificando o emulador e o core. O jogo abrirá automaticamente.")}
      </p>
      <div className="fx-launch-progress" aria-hidden="true">
        <i />
      </div>
    </div>
  );
}

/** Briefly lights the matching footer glyph when a control is pressed. */
export function pulseGlyph(root: HTMLElement | null, key: string) {
  if (!root || !motionEnabled()) return;
  const glyph = root.querySelector<HTMLElement>(
    `.tv-controls [data-glyph~="${key}"]`,
  );
  glyph?.animate?.(
    [
      { transform: "scale(1)", filter: "brightness(1)" },
      { transform: "scale(1.35)", filter: "brightness(1.8)" },
      { transform: "scale(1)", filter: "brightness(1)" },
    ],
    { duration: 260, easing: "cubic-bezier(.34,1.56,.64,1)" },
  );
}
