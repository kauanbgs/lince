import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { X } from "lucide-react";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import {
  AuroraCanvas,
  greenAurora,
  type AuroraLook,
  type Rgb,
} from "../../../shared/AuroraCanvas";
import { t } from "../../i18n";
import type { GameScope } from "../../types";
import { failed } from "../../utils/notice";
import { BLOCKS, LynxMorph } from "./LynxMorph";
import "./ModeChoice.css";

const modes: {
  id: GameScope;
  name: string;
  about: string;
  look: AuroraLook;
}[] = [
  {
    id: "pc",
    name: t("PC"),
    about: t("Só jogos de computador, sem consoles nem emuladores."),
    look: {
      night: [0.062, 0.012, 0.024],
      mid: [0.62, 0.05, 0.1],
      bright: [1, 0.36, 0.26],
      retro: 0,
      cell: 0,
    },
  },
  {
    id: "all",
    name: t("Normal"),
    about: t("PC e consoles no mesmo lugar, dos clássicos aos atuais."),
    look: greenAurora,
  },
  {
    id: "classics",
    name: t("Retrô"),
    about: t("Só os clássicos, do NES ao PlayStation 3, mais Arcade e DOS."),
    look: {
      night: [0.02, 0.03, 0.14],
      mid: [0.09, 0.24, 0.86],
      bright: [0.42, 0.84, 1],
      retro: 1,
      cell: 0,
    },
  },
];
/** How long one mode takes to become another, in ms. */
const TURN = 620;
/** How long the lynx takes to let the player in. */
const LEAVE = 620;

const between = (a: number, b: number, k: number) => a + (b - a) * k;
const blend = (a: Rgb, b: Rgb, k: number): Rgb => [
  between(a[0], b[0], k),
  between(a[1], b[1], k),
  between(a[2], b[2], k),
];

/** Side of a pixel-art block for this window. */
const blockFor = () =>
  Math.max(
    4,
    Math.round((Math.min(innerWidth, innerHeight * 0.92) * 0.46) / BLOCKS),
  );

/**
 * What the player wants to play: one lynx under an aurora that turns red for
 * PC, green for everything and blue pixel art for the classics.
 */
export function ModeChoice({
  current,
  onChoose,
  onClose,
  notify,
}: {
  /** The mode in use; unset the first time, when one must be chosen. */
  current?: GameScope;
  onChoose: (scope: GameScope) => Promise<void>;
  onClose?: () => void;
  notify: (message: string) => void;
}) {
  const [active, setActive] = useState<GameScope>(current ?? "all");
  const [leaving, setLeaving] = useState(false);
  const [block, setBlock] = useState(blockFor);
  const root = useRef<HTMLDivElement>(null);
  const mode = modes.find((m) => m.id === active)!;
  const look = useRef<AuroraLook>(mode.look);

  useEffect(() => {
    const fit = () => setBlock(blockFor());
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Turns from whatever is on screen now, so changing halfway never jumps.
  useEffect(() => {
    const from = look.current;
    const to = mode.look;
    const still =
      document.documentElement.dataset.animations === "false" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const turn = (now: number) => {
      const raw = still ? 1 : Math.min(1, Math.max(0, now - start) / TURN);
      const k = raw * raw * (3 - 2 * raw);
      const retro = between(from.retro, to.retro, k);
      look.current = {
        night: blend(from.night, to.night, k),
        mid: blend(from.mid, to.mid, k),
        bright: blend(from.bright, to.bright, k),
        retro,
        cell: retro * block,
      };
      if (raw < 1) frame = requestAnimationFrame(turn);
    };
    turn(start);
    if (!still) frame = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(frame);
  }, [mode, block]);

  const select = useCallback((id: GameScope) => {
    setActive(id);
    root.current
      ?.querySelector<HTMLElement>(`[data-mode="${id}"]`)
      ?.focus({ preventScroll: true });
  }, []);
  useEffect(() => select(current ?? "all"), [current, select]);

  const enter = async () => {
    if (leaving) return;
    setLeaving(true);
    const gone = new Promise((done) => setTimeout(done, LEAVE));
    try {
      await Promise.all([gone, onChoose(active)]);
    } catch (e) {
      notify(failed(e));
      setLeaving(false);
    }
  };
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step && !leaving) {
      event.preventDefault();
      const next = modes.findIndex((m) => m.id === active) + step;
      if (modes[next]) select(modes[next].id);
    }
    if (event.key === "Escape" && onClose && !leaving) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
    if (event.key === "Tab") {
      // The page underneath is covered; focus stays here.
      const stops = [...root.current!.querySelectorAll<HTMLElement>("button")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();
      stops[
        (at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length
      ].focus();
    }
  };
  // The lynx leans a little towards the pointer.
  const lean = (x: number, y: number) => {
    root.current?.style.setProperty("--x", (x / innerWidth - 0.5).toFixed(3));
    root.current?.style.setProperty("--y", (y / innerHeight - 0.5).toFixed(3));
  };
  return (
    <div
      ref={root}
      className={leaving ? "mode-choice leaving" : "mode-choice"}
      data-active={active}
      role="dialog"
      aria-modal="true"
      aria-label={t("O que você quer jogar?")}
      style={{ "--lynx": `${block * BLOCKS}px` } as CSSProperties}
      onKeyDown={keys}
      onPointerMove={(event) => lean(event.clientX, event.clientY)}
    >
      <AuroraCanvas className="mode-aurora" focus={0.4} look={look} />
      <h1>{t("O que você quer jogar?")}</h1>
      <div className="mode-lynx" onClick={() => void enter()}>
        <LynxMorph look={look} side={block * BLOCKS} blink={active} />
      </div>
      <p aria-live="polite" key={active}>
        {mode.about}
      </p>
      <div className="mode-options">
        {modes.map(({ id, name }) => (
          <button
            key={id}
            data-mode={id}
            aria-pressed={active === id}
            disabled={leaving}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") select(id);
            }}
            onFocus={() => setActive(id)}
            // A finger has no hover: its first tap shows the mode.
            onPointerDown={(event) => {
              if (event.pointerType !== "mouse" && active !== id)
                event.currentTarget.dataset.shown = "true";
            }}
            onClick={(event) => {
              const button = event.currentTarget;
              if (button.dataset.shown) {
                delete button.dataset.shown;
                return select(id);
              }
              void enter();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {onClose && (
        <button
          className="mode-close"
          aria-label={t("Fechar")}
          disabled={leaving}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
}
