// The Nintendo DS's touch screen. The core only listens to a mouse, and only
// to how far it moved: each step moves the pen the same number of DS pixels.
// So a finger becomes the mouse movement that leads the pen under it.
import { useEffect } from "react";

const WIDTH = 256;
const HEIGHT = 192;
/** The core reads the mouse once a frame: time for it to have read it. */
const FRAMES_MS = 60;

/** Where a finger is on the lower screen, or undefined outside it. `clamp`
 * keeps a finger that slid out on the nearest edge. */
export function penAt(
  box: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
  clamp = false,
): { x: number; y: number } | undefined {
  // Both screens, one over the other, centred in the canvas.
  const scale = Math.min(box.width / WIDTH, box.height / (HEIGHT * 2));
  const left = box.left + (box.width - WIDTH * scale) / 2;
  const middle = box.top + box.height / 2;
  const pen = {
    x: Math.floor((x - left) / scale),
    y: Math.floor((y - middle) / scale),
  };
  const inside = {
    x: Math.min(Math.max(pen.x, 0), WIDTH - 1),
    y: Math.min(Math.max(pen.y, 0), HEIGHT - 1),
  };
  return clamp || (inside.x === pen.x && inside.y === pen.y)
    ? inside
    : undefined;
}

export function useStylus(on: boolean) {
  useEffect(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      "#web-player-screen canvas",
    );
    if (!on || !canvas) return;
    const mouse = (type: string, movementX = 0, movementY = 0) =>
      canvas.dispatchEvent(
        new MouseEvent(type, {
          bubbles: true,
          cancelable: true,
          movementX,
          movementY,
        }),
      );
    /** The finger holding the pen, and where it wants the pen. */
    let finger: number | undefined;
    let goal = { x: 0, y: 0 };
    let pen = { x: 0, y: 0 };
    let down = false;
    let downAt = 0;
    let homeAt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (run: () => void, ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(run, ms);
    };
    /** Against the corner, the pen's place is known for sure. */
    const home = () => {
      mouse("mousemove", -4096, -4096);
      pen = { x: 0, y: 0 };
      homeAt = performance.now();
    };
    const follow = () => {
      if (goal.x === pen.x && goal.y === pen.y) return;
      mouse("mousemove", goal.x - pen.x, goal.y - pen.y);
      pen = goal;
    };
    const press = () => {
      follow();
      mouse("mousedown");
      down = true;
      downAt = performance.now();
    };
    const lift = () => {
      mouse("mouseup");
      down = false;
      later(home, FRAMES_MS);
    };

    const onTouch = (event: TouchEvent) => {
      // Also stops the mouse events the browser would add by itself.
      event.preventDefault();
      for (const touch of event.changedTouches) {
        const ended = event.type === "touchend" || event.type === "touchcancel";
        if (event.type === "touchstart" && finger === undefined) {
          const start = penAt(
            canvas.getBoundingClientRect(),
            touch.clientX,
            touch.clientY,
          );
          if (!start) continue;
          if (down) lift();
          finger = touch.identifier;
          goal = start;
          const wait = homeAt + FRAMES_MS - performance.now();
          if (wait > 0) later(press, wait);
          else {
            clearTimeout(timer);
            press();
          }
        } else if (touch.identifier === finger) {
          goal = penAt(
            canvas.getBoundingClientRect(),
            touch.clientX,
            touch.clientY,
            true,
          )!;
          if (down) follow();
          if (!ended) continue;
          finger = undefined;
          // A quick tap lasts long enough for the game to notice.
          if (!down) press();
          later(lift, Math.max(0, downAt + FRAMES_MS - performance.now()));
        }
      }
    };
    const events = [
      "touchstart",
      "touchmove",
      "touchend",
      "touchcancel",
    ] as const;
    for (const name of events)
      canvas.addEventListener(name, onTouch, { passive: false });
    home();
    return () => {
      clearTimeout(timer);
      if (down) mouse("mouseup");
      for (const name of events) canvas.removeEventListener(name, onTouch);
    };
  }, [on]);
}
