// The on-screen controller. One listener follows every finger, so a thumb can
// roll from B to A, press both, or slide around the d-pad without lifting.
import { useEffect, useRef } from "react";
import { t } from "../../../i18n";
import { directions, DPAD, PADS, pressedValue, STICK } from "./pads";

export interface PadSettings {
  size: number;
  opacity: number;
  vibrate: boolean;
}
const SETTINGS_KEY = "lince-web-play-pad-v1";
export const defaultPadSettings: PadSettings = {
  size: 1,
  opacity: 0.7,
  vibrate: true,
};
export function readPadSettings(): PadSettings {
  try {
    return {
      ...defaultPadSettings,
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}"),
    };
  } catch {
    return defaultPadSettings;
  }
}
export const savePadSettings = (settings: PadSettings) =>
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));

export function TouchPad({
  platformId,
  settings,
  onInput,
}: {
  platformId: string;
  settings: PadSettings;
  /** 0 is released; analog inputs go up to 0x7fff. */
  onInput: (input: number, value: number) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const send = useRef(onInput);
  send.current = onInput;
  const vibrate = useRef(settings.vibrate);
  vibrate.current = settings.vibrate;
  const pad = PADS[platformId] ?? PADS.gb;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const cross = element.querySelector<HTMLElement>(".touch-dpad")!;
    const buttons = [...element.querySelectorAll<HTMLElement>("[data-input]")];
    const thumb = element.querySelector<HTMLElement>(".touch-thumb");
    let held = new Set<number>();
    /** What each side of the stick was last sent. */
    const tilt = new Map<number, number>();
    const lean = (x: number, y: number) => {
      // The full range is reached a little before the rim.
      const reach = Math.max(1, Math.hypot(x, y) / 0.8) * 0.8;
      const sides: [number, number][] = [
        [STICK.right, x],
        [STICK.left, -x],
        [STICK.down, y],
        [STICK.up, -y],
      ];
      for (const [input, amount] of sides) {
        const value = Math.round(Math.max(0, amount / reach) * 0x7fff);
        if (value === (tilt.get(input) ?? 0)) continue;
        tilt.set(input, value);
        send.current(input, value);
      }
      if (thumb)
        thumb.style.transform = `translate(${(x / reach) * 45}%, ${(y / reach) * 45}%)`;
    };
    /** Fingers that started on the d-pad keep steering it anywhere. */
    const steering = new Set<number>();

    const update = (event: TouchEvent) => {
      // Also keeps iOS from reading a thumb near the edge as "go back".
      event.preventDefault();
      const crossBox = cross.getBoundingClientRect();
      const boxes = buttons.map((button) => button.getBoundingClientRect());
      const next = new Set<number>();
      const onCross = (touch: Touch) =>
        touch.clientX > crossBox.left - 24 &&
        touch.clientX < crossBox.right + 24 &&
        touch.clientY > crossBox.top - 24 &&
        touch.clientY < crossBox.bottom + 24;
      if (event.type === "touchstart")
        for (const touch of event.changedTouches)
          if (onCross(touch)) steering.add(touch.identifier);
      const alive = new Set<number>();
      for (const touch of event.touches) {
        alive.add(touch.identifier);
        if (steering.has(touch.identifier)) {
          const half = crossBox.width / 2;
          const x = (touch.clientX - crossBox.left - half) / half;
          const y = (touch.clientY - crossBox.top - half) / half;
          if (thumb) lean(x, y);
          else for (const input of directions(x, y)) next.add(input);
          continue;
        }
        boxes.forEach((box, i) => {
          // A little past the edge still counts: that is what lets one thumb
          // hold two neighbours at once.
          const slack = Math.min(box.width, box.height) * 0.2;
          const x = Math.max(
            box.left - touch.clientX,
            touch.clientX - box.right,
            0,
          );
          const y = Math.max(
            box.top - touch.clientY,
            touch.clientY - box.bottom,
            0,
          );
          if (Math.hypot(x, y) <= slack)
            next.add(Number(buttons[i].dataset.input));
        });
      }
      for (const id of steering) if (!alive.has(id)) steering.delete(id);
      if (thumb && !steering.size) lean(0, 0);
      apply(next);
    };
    const apply = (next: Set<number>) => {
      let pressed = false;
      for (const input of held) if (!next.has(input)) send.current(input, 0);
      for (const input of next)
        if (!held.has(input)) {
          pressed = true;
          send.current(input, pressedValue(input));
        }
      held = next;
      for (const button of buttons)
        button.toggleAttribute(
          "data-down",
          next.has(Number(button.dataset.input)),
        );
      for (const [name, input] of Object.entries(DPAD))
        cross.toggleAttribute(`data-${name}`, next.has(input));
      if (pressed && vibrate.current) navigator.vibrate?.(8);
    };
    const release = () => {
      steering.clear();
      lean(0, 0);
      apply(new Set());
    };
    const events = [
      "touchstart",
      "touchmove",
      "touchend",
      "touchcancel",
    ] as const;
    for (const name of events)
      element.addEventListener(name, update, { passive: false });
    window.addEventListener("blur", release);
    return () => {
      release();
      for (const name of events) element.removeEventListener(name, update);
      window.removeEventListener("blur", release);
    };
  }, [platformId]);

  return (
    <div
      className="touch-pad"
      ref={root}
      data-through={pad.touchScreen}
      role="group"
      aria-label={t("Controle na tela")}
      style={
        {
          "--pad-size": settings.size,
          "--pad-opacity": settings.opacity,
        } as React.CSSProperties
      }
      onContextMenu={(event) => event.preventDefault()}
    >
      {pad.shoulders &&
        (["left", "right"] as const).map((side) => (
          <div key={side} className={`touch-shoulders ${side}`}>
            {pad.shoulders![side].map((button) => (
              <i key={button.label} data-input={button.input}>
                {button.label}
              </i>
            ))}
          </div>
        ))}
      <div className={`touch-dpad ${pad.stick ? "stick" : ""}`}>
        {pad.stick ? (
          <span className="touch-thumb" />
        ) : (
          <svg viewBox="0 0 90 90" aria-hidden="true">
            <path
              className="touch-cross"
              d="M34 3h22a4 4 0 0 1 4 4v23h23a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H60v23a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4V60H7a4 4 0 0 1-4-4V34a4 4 0 0 1 4-4h23V7a4 4 0 0 1 4-4Z"
            />
            <path className="touch-arrow up" d="m45 10 7 10H38Z" />
            <path className="touch-arrow down" d="m45 80 7-10H38Z" />
            <path className="touch-arrow left" d="m10 45 10-7v14Z" />
            <path className="touch-arrow right" d="m80 45-10-7v14Z" />
          </svg>
        )}
      </div>
      <div className="touch-face" data-count={pad.face.length}>
        {pad.face.map((button) => (
          <i
            key={button.label}
            data-input={button.input}
            style={{ "--x": button.x, "--y": button.y } as React.CSSProperties}
          >
            {button.label}
          </i>
        ))}
      </div>
      <div className="touch-meta">
        {pad.meta.map((button) => (
          <i key={button.label} data-input={button.input}>
            {button.label}
          </i>
        ))}
      </div>
    </div>
  );
}
