import { useCallback, useRef, useState } from "react";
import { failed, readNotice } from "../../../utils/notice";
import { BlockedDownload } from "./files";

export type Transfer =
  | { state: "downloading"; title: string; progress?: number }
  | { state: "blocked"; title: string; url: string }
  | { state: "failed"; title: string; message: string };

/** Downloads in this visit, by the key of the game's tile. */
export function useTransfers() {
  const [transfers, setTransfers] = useState<Record<string, Transfer>>({});
  const running = useRef(new Map<string, AbortController>());
  const set = useCallback((key: string, transfer?: Transfer) => {
    setTransfers((all) => {
      const next = { ...all };
      if (transfer) next[key] = transfer;
      else delete next[key];
      return next;
    });
  }, []);

  /** Resolves to whether the game arrived. */
  const start = useCallback(
    async (
      key: string,
      title: string,
      work: (
        onProgress: (fraction: number | undefined) => void,
        signal: AbortSignal,
      ) => Promise<void>,
    ) => {
      if (running.current.has(key)) return false;
      const controller = new AbortController();
      running.current.set(key, controller);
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
        running.current.delete(key);
      }
    },
    [set],
  );
  const cancel = useCallback(
    (key: string) => running.current.get(key)?.abort(),
    [],
  );
  return { transfers, start, cancel, clear: set };
}
