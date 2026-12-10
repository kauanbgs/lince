import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./AuroraCanvas.css";

/**
 * Northern lights drawn on the GPU: silky green ribbons folding over a navy
 * night, with a little film grain. Drawn at half resolution, since the light
 * is soft anyway, and smaller still if the machine can't keep up.
 */
const SCALE = 0.5;
/** The least it drops to on a struggling machine; still smooth, being soft. */
const MIN_SCALE = 0.25;
/**
 * The light drifts slowly, so about 60 frames a second look the same as 144 or
 * 240; on fast screens this saves most of the GPU work. Kept a little under
 * 1000/60 so a 75 Hz screen still gets every frame.
 */
const GAP = 12;
/**
 * Frames slower than this on average (under ~40 fps) mean the machine is
 * struggling: draw smaller. Checked over each run of SAMPLE frames.
 */
const SLOW = 25;
const SAMPLE = 30;

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAGMENT = `
precision mediump float;
uniform vec2 size;
uniform float time;
uniform float focus;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// One ribbon: a bright, fairly sharp lower edge with light trailing above it,
// like a curtain seen from below.
float ribbon(vec2 p, float at, float seed, float s) {
  float edge = at + (fbm(vec2(p.x * 0.9 + s * 1.3, seed)) - 0.5) * 1.1;
  float d = p.y - edge;
  return d > 0.0 ? exp(-d * 4.5) : exp(d * 16.0);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / size.y;
  float s = time * 0.06;

  // Lean the ribbons diagonally, then bend the space so they fold like silk.
  p = mat2(0.87, 0.5, -0.5, 0.87) * p;
  vec2 q = vec2(fbm(p * 1.6 + vec2(0.0, s)), fbm(p * 1.6 + vec2(5.2, -s)));
  p += (q - 0.5) * 0.45;

  float light = ribbon(p, 0.32, 1.0, s) * 0.9
              + ribbon(p, -0.05, 7.0, -s * 0.8) * 1.0
              + ribbon(p, -0.42, 13.0, s * 0.7) * 0.75;
  light *= 0.55 + 0.6 * fbm(p * 2.2 + vec2(s * 0.5, 3.0));

  vec3 night = vec3(0.024, 0.075, 0.115);
  vec3 teal = vec3(0.08, 0.44, 0.48);
  vec3 mint = vec3(0.42, 0.95, 0.66);
  vec3 c = mix(night, teal, clamp(light * 1.1, 0.0, 1.0));
  c = mix(c, mint, smoothstep(0.55, 1.1, light));

  // Quieter in the middle, behind the name and the lynx.
  vec2 m = (gl_FragCoord.xy - 0.5 * size) / size.y;
  c = mix(night, c, mix(1.0 - focus, 1.0, smoothstep(0.05, 0.5, length(m))));

  c += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * 0.03;
  gl_FragColor = vec4(c, 1.0);
}
`;

export function AuroraCanvas({
  className,
  offset = 0,
  focus = 0,
  during = [0, Infinity],
}: {
  className?: string;
  /** How much to darken the middle, 0 to 1, to leave room for what sits on it. */
  focus?: number;
  /** Starts this canvas further along, so two of them don't match. */
  offset?: number;
  /**
   * When it can be seen, in ms after it mounts: outside this it draws nothing,
   * since the CSS keeps it at opacity 0 then.
   */
  during?: readonly [number, number];
}) {
  const [from, until] = during;
  const ref = useRef<HTMLCanvasElement>(null);
  // Without WebGL (no graphics acceleration), a still aurora made of CSS
  // gradients stands in. In development, ?nogl shows it.
  const [still, setStill] = useState(
    () =>
      import.meta.env.DEV && new URLSearchParams(location.search).has("nogl"),
  );

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
    });
    if (still) return;
    if (!canvas || !gl) {
      setStill(true);
      return;
    }

    const shader = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setStill(true);
      return;
    }
    gl.useProgram(program);

    // One triangle that covers the whole canvas.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const size = gl.getUniformLocation(program, "size");
    const time = gl.getUniformLocation(program, "time");
    gl.uniform1f(gl.getUniformLocation(program, "focus"), focus);

    // Size the canvas when its box changes, not by reading layout every frame.
    let resized = true;
    const watch = new ResizeObserver(() => (resized = true));
    watch.observe(canvas);
    // Scrolled out of view (on the website), it draws nothing.
    let onScreen = true;
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
    });
    seen.observe(canvas);

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let last = -Infinity;
    let frame = 0;
    let scale = SCALE;
    let previous = 0; // Last callback, to time the frames.
    let spent = 0;
    let counted = 0;
    const draw = (now: number) => {
      const elapsed = now - start;
      if (elapsed > until) return; // Faded out for good: stop.
      if (!calm) frame = requestAnimationFrame(draw);

      // Time every frame the screen gives us while drawing. A long gap from a
      // hidden or paused window says nothing about the GPU, so it is skipped.
      const gap = now - previous;
      previous = now;
      if (elapsed >= from && onScreen && gap < 250) {
        spent += gap;
        counted += 1;
        if (counted === SAMPLE) {
          if (spent / counted > SLOW && scale > MIN_SCALE) {
            scale = Math.max(MIN_SCALE, scale * 0.7);
            resized = true;
          }
          spent = 0;
          counted = 0;
        }
      }

      if (elapsed < from || !onScreen || now - last < GAP) return;
      last = now;
      if (resized) {
        resized = false;
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(size, canvas.width, canvas.height);
      }
      gl.uniform1f(time, offset + elapsed / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      seen.disconnect();
      // Not loseContext(): the canvas may be reused (StrictMode runs this twice).
      gl.deleteProgram(program);
    };
  }, [offset, focus, from, until, still]);

  if (still)
    return (
      <div
        className={`aurora-still ${className ?? ""}`}
        style={{ "--aurora-focus": focus } as CSSProperties}
        aria-hidden="true"
      />
    );
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
