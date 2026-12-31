import { useSyncExternalStore } from "react";
import { isWebPlay } from "../../../services/webPlay";

/** A phone, upright or on its side. Wider screens keep the desktop layout. */
const PHONE = "(max-width: 760px), (pointer: coarse) and (max-height: 500px)";
const query =
  isWebPlay && typeof matchMedia === "function" ? matchMedia(PHONE) : undefined;

export const useMobileWeb = () =>
  useSyncExternalStore(
    (changed) => {
      query?.addEventListener("change", changed);
      return () => query?.removeEventListener("change", changed);
    },
    () => query?.matches ?? false,
  );
