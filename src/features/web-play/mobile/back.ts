// The phone's back gesture closes what is open instead of leaving the site.
// Every open layer (a game's page, a sheet, the running game) registers here,
// and the browser's history is kept as deep as the layers are.
import { useEffect, useRef } from "react";

interface Layer {
  /** Returns true to stay open, as a running game does. */
  close: () => boolean | void;
}
const layers: Layer[] = [];
const depth = () => (history.state?.linceDepth as number | undefined) ?? 0;
/** Traversals this file asked for: their popstate closes nothing. */
let own = 0;
let timer: number | undefined;

function sync() {
  // Waits for the render to settle: a layer replaced by another is no change.
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    const now = depth();
    if (layers.length > now)
      for (let i = now + 1; i <= layers.length; i++)
        history.pushState({ linceDepth: i }, "");
    else if (layers.length < now) {
      own++;
      history.go(layers.length - now);
    }
  }, 0);
}

function back() {
  if (own) {
    own--;
    return;
  }
  while (layers.length > depth()) {
    const top = layers[layers.length - 1];
    if (top.close()) break;
    layers.pop();
  }
  sync();
}

if (typeof window !== "undefined") window.addEventListener("popstate", back);

/** Closes with the back gesture while `open`. */
export function useBack(open: boolean, close: () => boolean | void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const layer: Layer = { close: () => latest.current() };
    layers.push(layer);
    sync();
    return () => {
      const at = layers.indexOf(layer);
      if (at >= 0) layers.splice(at, 1);
      sync();
    };
  }, [open]);
}
