// The lynx drawn in characters, lit by a slow aurora shimmer. Where the
// pointer passes, the letters bend away from it and scramble, then settle.
import { useEffect, useRef } from "react";
import { LYNX } from "../../src/components/Brand";

const VIEWBOX = { x: -10.5, y: -52.5, size: 880 };
/** Darkest to brightest. */
const RAMP = " .,:;-=+*#%@";
const GLITCH = "01<>/\\|#%@$&";
/** How strongly each of the three brightness levels shows. */
const STRENGTH = [0.6, 0.85, 1];
/** The green the lynx is painted in, from its ears down to its chin. */
const GRADIENT: [number, string][] = [
  [0.15, "#e8fff4"],
  [0.4, "#7dffc4"],
  [0.65, "#25bf9a"],
  [0.9, "#0b5e50"],
];
const CELL_W = 7;
const CELL_H = 12;
/** How far, in CSS pixels, the pointer bends the letters. */
const REACH = 120;

export function AsciiLynx() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // The lynx's coverage, soft at the edges, sampled anywhere in the box.
    let field = new Float32Array(0);
    let fieldSize = 0;
    let paint: CanvasGradient | string = "#4fe3a0";
    // The part of the field the lynx covers, so it fills the canvas.
    let crop = { x: 0, y: 0, size: 1 };
    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    const layout = () => {
      const box = canvas.getBoundingClientRect();
      width = box.width;
      height = box.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = `600 ${CELL_H - 1}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      paint = context.createLinearGradient(0, 0, width * 0.2, height);
      for (const [stop, color] of GRADIENT) paint.addColorStop(stop, color);
      cols = Math.floor(width / CELL_W);
      rows = Math.floor(height / CELL_H);

      fieldSize = Math.max(64, Math.round(Math.min(width, 640)));
      const shape = document.createElement("canvas");
      shape.width = shape.height = fieldSize;
      const pen = shape.getContext("2d");
      if (!pen) return;
      pen.filter = `blur(${fieldSize / 160}px)`;
      const scale = fieldSize / VIEWBOX.size;
      pen.setTransform(
        scale,
        0,
        0,
        scale,
        -VIEWBOX.x * scale,
        -VIEWBOX.y * scale,
      );
      pen.fill(new Path2D(LYNX), "evenodd");
      const pixels = pen.getImageData(0, 0, fieldSize, fieldSize).data;
      field = new Float32Array(fieldSize * fieldSize);
      let left = fieldSize;
      let top = fieldSize;
      let right = 0;
      let bottom = 0;
      for (let i = 0; i < field.length; i++) {
        field[i] = pixels[i * 4 + 3] / 255;
        if (field[i] < 0.05) continue;
        const x = i % fieldSize;
        const y = (i / fieldSize) | 0;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      const size = Math.max(right - left, bottom - top) * 1.04;
      crop = {
        x: (left + right) / 2 - size / 2,
        y: (top + bottom) / 2 - size / 2,
        size,
      };
    };
    const coverage = (x: number, y: number) => {
      // The square of the lynx sits centered in the canvas.
      const side = Math.min(width, height);
      const u = crop.x + ((x - (width - side) / 2) / side) * crop.size;
      const v = crop.y + ((y - (height - side) / 2) / side) * crop.size;
      if (u < 0 || v < 0 || u >= fieldSize || v >= fieldSize) return 0;
      return field[(v | 0) * fieldSize + (u | 0)];
    };

    // The pointer, and how strongly it is felt right now (eased in and out).
    const pointer = { x: -9999, y: -9999, inside: false, pull: 0 };
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      pointer.inside = true;
      wake();
    };
    const leave = () => {
      pointer.inside = false;
      wake();
    };

    const buckets: [number, number, string][][] = [[], [], []];
    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      for (const bucket of buckets) bucket.length = 0;
      const t = still ? 0 : time;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const cx = (col + 0.5) * CELL_W + (width - cols * CELL_W) / 2;
          const cy = (row + 0.5) * CELL_H + (height - rows * CELL_H) / 2;
          let sx = cx;
          let sy = cy;
          let bend = 0;
          if (pointer.pull > 0.01) {
            const dx = cx - pointer.x;
            const dy = cy - pointer.y;
            const distance = Math.hypot(dx, dy);
            if (distance < REACH) {
              bend = (1 - distance / REACH) ** 2 * pointer.pull;
              // A lens that swells under the pointer, with a ripple through it.
              sx =
                cx -
                dx * bend * 1.1 +
                Math.sin(t * 0.012 + cy * 0.09) * bend * 26;
              sy =
                cy -
                dy * bend * 1.1 +
                Math.cos(t * 0.01 + cx * 0.08) * bend * 10;
            }
          }
          const cover = coverage(sx, sy);
          if (cover < 0.04) continue;
          // A slow aurora shimmer across the head.
          const light =
            0.7 +
            0.3 *
              Math.sin(cx * 0.018 + cy * 0.011 + t * 0.0011) *
              Math.cos(cy * 0.024 - t * 0.0008);
          const level = Math.min(1, cover * (0.35 + 0.65 * light) + bend * 0.6);
          let char =
            RAMP[
              Math.min(RAMP.length - 1, Math.round(level * (RAMP.length - 1)))
            ];
          if (char === " ") continue;
          if (bend > 0.12 && Math.random() < bend * 0.6)
            char = GLITCH[(Math.random() * GLITCH.length) | 0];
          const shade = bend > 0.25 || level > 0.82 ? 2 : level > 0.45 ? 1 : 0;
          buckets[shade].push([cx, cy, char]);
        }
      }
      // The letters first, in white at their strength; then the green
      // gradient poured over them, kept only where a letter is.
      context.fillStyle = "#fff";
      buckets.forEach((bucket, shade) => {
        context.globalAlpha = STRENGTH[shade];
        for (const [x, y, char] of bucket) context.fillText(char, x, y);
      });
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-in";
      context.fillStyle = paint;
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = "source-over";
    };

    // Draws only while on screen, and only while something moves.
    let frame = 0;
    let visible = false;
    let drawn = 0;
    const tick = (time: number) => {
      frame = 0;
      const target = pointer.inside ? 1 : 0;
      pointer.pull += (target - pointer.pull) * 0.12;
      // The shimmer alone is slow: 20 frames a second is plenty for it.
      if (pointer.pull > 0.01 || time - drawn > 50) {
        draw(time);
        drawn = time;
      }
      const settling = Math.abs(target - pointer.pull) > 0.005;
      if (visible && (!still || settling || pointer.inside)) wake();
    };
    function wake() {
      if (!frame && visible) frame = requestAnimationFrame(tick);
    }
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    const resize = new ResizeObserver(() => {
      layout();
      draw(performance.now());
    });
    resize.observe(canvas);
    watch.observe(canvas);
    // Asked for less motion: the lynx stays still, and so does the pointer.
    if (!still) {
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerleave", leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      resize.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <canvas ref={canvasRef} className="ascii-lynx" aria-hidden="true" />;
}
