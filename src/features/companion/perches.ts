/** The lynx's size on screen, feet at the bottom centre. */
export const SIZE = 56;
const HALF = SIZE / 2;

/** A place to stand: the top edge of something, or the floor inside a bar. */
export interface Perch {
  el: HTMLElement;
  inside: boolean;
}
export interface Spot {
  perch: Perch;
  /** Feet, as a distance from the element's left edge. */
  dx: number;
  /** Tugging a download's bar: it keeps to the end of what is done. */
  pull?: boolean;
}

const TOPS = [
  ".game-card > .artwork",
  ".capsule > .artwork",
  ".home-continue .play-button",
  ".download-job progress",
  ".download-job",
  ".settings-layout",
  ".empty-panel",
].join(",");
const FLOORS = ".header, .bottom-panel";
const CONTROLS = "button,a,input,select,textarea,label,[role='button']";

export const bedSelector = ".companion-bed";

export function groundOf({ el, inside }: Perch) {
  const box = el.getBoundingClientRect();
  return { left: box.left, width: box.width, y: inside ? box.bottom : box.top };
}

/** Out of the page, or hidden while the next one loads: it has no place. */
export const gone = ({ el }: Perch) => !el.isConnected || !el.offsetWidth;

/** Windows pass over the page: what he stands on is still there below. */
const OVERLAYS =
  ".companion,.modal-backdrop,.context-menu,.social-layer,.social-panel,.toast";

function topmost(x: number, y: number) {
  return document.elementsFromPoint(x, y).find((el) => !el.closest(OVERLAYS));
}

/** Whether the lynx there would cover something to press or to read. */
function covers(x: number, y: number, perch: Perch) {
  const el = topmost(x, y);
  if (!el) return true;
  const control = el.closest(CONTROLS);
  if (control && !control.contains(perch.el)) return true;
  // The letters themselves: a line of text is often wider than its words.
  return [...el.childNodes].some((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim())
      return false;
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].some(
      (r) => x > r.left - 4 && x < r.right + 4 && y > r.top && y < r.bottom,
    );
  });
}

/** In view, on solid ground, and in nobody's way. */
export function fits(perch: Perch, x: number) {
  if (gone(perch)) return false;
  const { left, width, y } = groundOf(perch);
  if (x < left + 8 || x > left + width - 8) return false;
  if (x < HALF || x > innerWidth - HALF || y - SIZE < 0 || y > innerHeight)
    return false;
  const ground = topmost(x, perch.inside ? y - 3 : y + 2);
  if (!ground || !perch.el.contains(ground)) return false;
  // The tips of the ears may pass in front of something; they let clicks by.
  // The bar is lower than the lynx: only what is in the bar counts.
  const heights = perch.el.matches(".bottom-panel") ? [8] : [6, 22, SIZE - 17];
  return heights.every((up) =>
    [-HALF + 3, 0, HALF - 3].every((side) => !covers(x + side, y - up, perch)),
  );
}

/** Still holding him up after the page moved, cheap enough to ask often. */
export function holds({ perch, dx }: Spot) {
  if (gone(perch)) return false;
  const { left, y } = groundOf(perch);
  const x = left + dx;
  if (y - SIZE < 0 || y > innerHeight || x < HALF || x > innerWidth - HALF)
    return false;
  const ground = topmost(x, perch.inside ? y - 3 : y + 2);
  return Boolean(ground && perch.el.contains(ground));
}

export function perches(): Perch[] {
  return [
    ...[...document.querySelectorAll<HTMLElement>(TOPS)].map((el) => ({
      el,
      inside: false,
    })),
    ...[...document.querySelectorAll<HTMLElement>(FLOORS)].map((el) => ({
      el,
      inside: true,
    })),
  ].filter(({ el }) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.bottom > 0 && box.top < innerHeight;
  });
}

/** A free spot on the perch, as near `x` as it can be. */
export function spotOn(perch: Perch, x: number): Spot | undefined {
  const { left, width } = groundOf(perch);
  const from = Math.max(left + HALF - 8, HALF);
  const to = Math.min(left + width - HALF + 8, innerWidth - HALF);
  const wanted = Math.min(to, Math.max(from, x));
  for (let off = 0; off <= to - from; off += 24)
    for (const at of off ? [wanted + off, wanted - off] : [wanted])
      if (at >= from && at <= to && fits(perch, at))
        return { perch, dx: at - left };
}

/** The end of the bar of a download under way, when there is one in view. */
export function pullSpot(): Spot | undefined {
  for (const el of document.querySelectorAll<HTMLProgressElement>(
    ".download-job[aria-busy='true'] progress",
  )) {
    const perch = { el, inside: false };
    const dx = doneWidth(el);
    if (fits(perch, groundOf(perch).left + dx))
      return { perch, dx, pull: true };
  }
}
export const doneWidth = (el: HTMLProgressElement) =>
  Math.max(12, (el.offsetWidth * el.value) / (el.max || 1));

export function bedSpot(): Spot | undefined {
  const bed = document.querySelector<HTMLElement>(bedSelector);
  const el = bed?.closest<HTMLElement>(".bottom-panel");
  if (!bed || !el) return;
  const box = bed.getBoundingClientRect();
  return {
    perch: { el, inside: true },
    dx: box.left + box.width / 2 - el.getBoundingClientRect().left,
  };
}
