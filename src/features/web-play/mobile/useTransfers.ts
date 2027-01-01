import { useSyncExternalStore } from "react";
import { failed, readNotice } from "../../../utils/notice";
import { BlockedDownload } from "./files";

export type Transfer =
  | { state: "downloading"; title: string; progress?: number }
  | { state: "blocked"; title: string; url: string }
  | { state: "failed"; title: string; message: string };

// Downloads in this visit, by the key of the game's tile. They outlive the
// page that started them, so they are kept here and not in a component.
let transfers: Record<string, Transfer> = {};
const running = new Map<string, AbortController>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function set(key: string, transfer?: Transfer) {
  const next = { ...transfers };
  if (transfer) next[key] = transfer;
  else delete next[key];
  transfers = next;
  listeners.forEach((listener) => listener());
}

/** Resolves to whether the game arrived. */
async function start(
  key: string,
  title: string,
  work: (
    onProgress: (fraction: number | undefined) => void,
    signal: AbortSignal,
  ) => Promise<void>,
) {
  if (running.has(key)) return false;
  const controller = new AbortController();
  running.set(key, controller);
  set(key, { state: "downloading", title });
  let shown = 0;
  try {
    await work((progress) => {
      // A fast download reports hundreds of times a second.
      const now = Date.now();
      if (now - shown < 100) return;
      shown = now;
      set(key, { state: "downloading", title, progress });
    }, controller.signal);
    set(key);
    return true;
  } catch (error) {
    if (controller.signal.aborted) set(key);
    else if (error instanceof BlockedDownload)
      set(key, { state: "blocked", title, url: error.url });
    else
      set(key, {
        state: "failed",
        title,
        message: readNotice(failed(error)).text,
      });
    return false;
  } finally {
    running.delete(key);
  }
}
const cancel = (key: string) => running.get(key)?.abort();

export function useTransfers() {
  const current = useSyncExternalStore(subscribe, () => transfers);
  return { transfers: current, start, cancel, clear: set };
}
