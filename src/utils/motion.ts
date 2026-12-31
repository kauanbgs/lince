import { useLayoutEffect, useRef, type RefObject } from "react";

/** Off by the player's setting, by the system, or while a game is running. */
export function motionEnabled(): boolean {
  const { animations, playing } = document.documentElement.dataset;
  return (
    animations !== "false" &&
    playing !== "true" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Long enough for the `leaving` animations in motion.css. */
const LEAVE_MS = 140;

/** Lets an element fade out after React has removed it: the same node goes
 * back in its place for a moment, inert, with the `leaving` class. */
export function useLeave(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const node = ref.current;
    const parent = node?.parentElement;
    if (!node || !parent) return;
    return () => {
      if (!motionEnabled()) return;
      const scrolled = [node, ...node.querySelectorAll<HTMLElement>("*")]
        .filter((element) => element.scrollTop > 0)
        .map((element) => [element, element.scrollTop] as const);
      queueMicrotask(() => {
        // Still there: only the effect ran again. Or its whole page is gone.
        if (node.isConnected || !parent.isConnected) return;
        node.classList.add("leaving");
        node.inert = true;
        // Nothing that looks for an open dialog may find this one.
        for (const element of [
          node,
          ...node.querySelectorAll('[role="dialog"], [role="alert"]'),
        ]) {
          element.removeAttribute("role");
          element.removeAttribute("aria-modal");
        }
        parent.append(node);
        for (const [element, top] of scrolled) element.scrollTop = top;
        setTimeout(() => node.remove(), LEAVE_MS);
      });
    };
  }, [ref]);
}

/** Slides the sidebar's highlight from the last current item to the new one.
 * It borrows the look of the active item, so themes need no rule for it. */
export function useNavSlide(
  nav: RefObject<HTMLElement | null>,
  current: string | undefined,
) {
  const last = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const from = last.current;
    const to = nav.current?.querySelector<HTMLElement>("button.active") ?? null;
    last.current = to;
    if (!nav.current || !to || !from?.isConnected || from === to) return;
    if (!motionEnabled()) return;
    const { background, boxShadow, borderRadius } = getComputedStyle(to);
    const marker = document.createElement("i");
    marker.className = "nav-slide";
    marker.ariaHidden = "true";
    Object.assign(marker.style, {
      width: `${to.offsetWidth}px`,
      height: `${to.offsetHeight}px`,
      background,
      boxShadow,
      borderRadius,
    });
    nav.current.append(marker);
    const timing = { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" };
    const at = (item: HTMLElement) =>
      `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
    const slide = marker.animate(
      [{ transform: at(from) }, { transform: at(to) }],
      timing,
    );
    // The item's own highlight waits for the marker to arrive.
    const plain = { background: "transparent", boxShadow: "none" };
    const hide = to.animate([plain, plain], timing);
    slide.onfinish = () => marker.remove();
    return () => {
      slide.cancel();
      hide.cancel();
      marker.remove();
    };
  }, [nav, current]);
}
