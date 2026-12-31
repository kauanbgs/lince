import { useEffect, useRef, type RefObject } from "react";
import { LYNX } from "../../components/Brand";
import type { AuroraLook, Rgb } from "../../../shared/AuroraCanvas";

/** Blocks across the pixel-art lynx. */
export const BLOCKS = 48;
/** The logo's drawing area, from its viewBox. */
const LEFT = -10.5;
const TOP = -52.5;
const SIDE = 880;
const [HEAD, ...EYES] = LYNX.split(/(?<=Z) /);
const CENTERS = [
  [307, 460],
  [628, 423],
] as const;

const css = (color: Rgb, alpha = 1) =>
  `rgba(${color.map((c) => Math.round(Math.min(1, c) * 255)).join(",")},${alpha})`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const WHITE: Rgb = [0.97, 0.97, 0.96];

/** The logo: a white head with dark eyes. */
function drawLynx(
  ctx: CanvasRenderingContext2D,
  side: number,
  look: AuroraLook,
  open: number,
) {
  const k = side / SIDE;
  ctx.setTransform(k, 0, 0, k, -LEFT * k, -TOP * k);
  ctx.globalCompositeOperation = "source-over";
  const coat = ctx.createLinearGradient(0, 0, 0, 780);
  coat.addColorStop(0, css(WHITE));
  coat.addColorStop(0.5, css(WHITE));
  coat.addColorStop(1, css(mix(WHITE, look.bright, 0.55)));
  ctx.fillStyle = coat;
  ctx.fill(new Path2D(HEAD));
  EYES.forEach((eye, i) => {
    const [, y] = CENTERS[i];
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.translate(0, y);
    ctx.scale(1, Math.max(0.04, open));
    ctx.translate(0, -y);
    ctx.fill(new Path2D(eye));
    ctx.restore();
  });
  // Plain dark eyes: the aurora never shows through them.
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = css(look.night);
  for (const [x, y] of CENTERS) {
    ctx.beginPath();
    ctx.arc(x, y, 92, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** The same head on a grid, in four flat colours, lit from the top left. */
function drawBlocks(
  small: HTMLCanvasElement,
  blocks: number,
  look: AuroraLook,
  open: number,
  retro: number,
) {
  small.width = small.height = blocks;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  const k = blocks / SIDE;
  ctx.setTransform(k, 0, 0, k, -LEFT * k, -TOP * k);
  ctx.fill(new Path2D(HEAD));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const image = ctx.getImageData(0, 0, blocks, blocks);
  const head = Array.from(
    { length: blocks * blocks },
    (_, i) => image.data[i * 4 + 3] > 127,
  );
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < blocks && y < blocks && head[y * blocks + x];
  const tones = {
    light: [1, 1, 1] as Rgb,
    coat: mix(WHITE, look.bright, 0.12),
    shade: mix(WHITE, look.mid, 0.5),
    eye: look.night,
  };
  for (let y = 0; y < blocks; y++)
    for (let x = 0; x < blocks; x++) {
      if (!at(x, y)) {
        image.data[(y * blocks + x) * 4 + 3] = 0;
        continue;
      }
      let tone = tones.coat;
      if (!at(x, y + 1) || !at(x + 1, y) || !at(x + 1, y + 1))
        tone = tones.shade;
      else if (!at(x, y - 1) || !at(x - 1, y)) tone = tones.light;
      const px = (x + 0.5) / k + LEFT;
      const py = (y + 0.5) / k + TOP;
      for (const [cx, cy] of CENTERS) {
        // Centred on a corner of the grid, so both eyes come out alike.
        const snap = (v: number, from: number) =>
          Math.round((v - from) * k) / k + from;
        const dx = (px - snap(cx, LEFT)) / 74;
        const dy = (py - snap(cy, TOP)) / (74 * Math.max(0.1, open));
        const far = dx * dx + dy * dy;
        if (far <= 1) tone = tones.eye;
      }
      const smooth = mix(WHITE, tone, tone === tones.light ? 1 : retro);
      const color = tone === tones.coat || tone === tones.shade ? smooth : tone;
      image.data.set(
        color.map((c) => c * 255).concat(255),
        (y * blocks + x) * 4,
      );
    }
  ctx.putImageData(image, 0, 0);
}

/**
 * Lince's logo, turning into pixel art and back as `look.retro` moves. It
 * blinks now and then, and whenever `blink` changes.
 */
export function LynxMorph({
  look,
  side,
  blink,
}: {
  look: RefObject<AuroraLook>;
  /** Size in CSS pixels. */
  side: number;
  blink: unknown;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const blinkAt = useRef(0);
  useEffect(() => {
    blinkAt.current = performance.now();
  }, [blink]);
  useEffect(() => {
    const target = canvas.current;
    const ctx = target?.getContext("2d");
    if (!target || !ctx) return;
    const calm =
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.animations === "false";
    const size = Math.round(side * Math.min(2, devicePixelRatio || 1));
    target.width = target.height = size;
    const small = document.createElement("canvas");
    let frame = 0;
    let drawn = "";
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - blinkAt.current > 5200) blinkAt.current = now;
      const since = (now - blinkAt.current) / 220;
      const open = calm || since > 1 ? 1 : Math.abs(1 - 2 * since);
      const { retro, mid } = look.current;
      const state = `${retro.toFixed(3)} ${mid.map((c) => c.toFixed(3))} ${open.toFixed(2)}`;
      if (state === drawn) return;
      drawn = state;
      ctx.clearRect(0, 0, size, size);
      if (retro < 0.04) return drawLynx(ctx, size, look.current, open);
      // Blocks grow evenly to the eye, from too small to see to full size.
      const fine = Math.min(220, size);
      const blocks = Math.round(fine * (BLOCKS / fine) ** retro);
      drawBlocks(small, blocks, look.current, open, retro);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, size, size);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [look, side]);
  return (
    <canvas
      ref={canvas}
      style={{ width: side, height: side }}
      aria-hidden="true"
    />
  );
}
