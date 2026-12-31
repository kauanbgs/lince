import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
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
/** A first draw slower than this, in ms, means a GPU too weak to animate it. */
const TOO_SLOW = 120;

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAGMENT = `
precision mediump float;
uniform vec2 size;
uniform float time;
uniform float focus;
uniform vec3 night;
uniform vec3 mid;
uniform vec3 bright;
// Side of a pixel-art block, 0 for smooth light, and how far it has turned.
uniform float cell;
uniform float retro;
// How much the light fades at the top and bottom, where words sit.
uniform float edges;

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

// The 4x4 ordered dither old consoles mixed colours with.
float dither2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float dither(vec2 a) { return dither2(0.5 * a) * 0.25 + dither2(a); }

void main() {
  vec2 block = floor((gl_FragCoord.xy - 0.5 * size) / max(cell, 1.0));
  vec2 at = cell > 1.0 ? (block + 0.5) * cell + 0.5 * size : gl_FragCoord.xy;
  vec2 p = (at - 0.5 * size) / size.y;
  float s = time * 0.06;

  // Lean the ribbons diagonally, then bend the space so they fold like silk.
  p = mat2(0.87, 0.5, -0.5, 0.87) * p;
  vec2 q = vec2(fbm(p * 1.6 + vec2(0.0, s)), fbm(p * 1.6 + vec2(5.2, -s)));
  p += (q - 0.5) * 0.45;

  float light = ribbon(p, 0.32, 1.0, s) * 0.9
              + ribbon(p, -0.05, 7.0, -s * 0.8) * 1.0
              + ribbon(p, -0.42, 13.0, s * 0.7) * 0.75;
  light *= 0.55 + 0.6 * fbm(p * 2.2 + vec2(s * 0.5, 3.0));

  // Quieter in the middle, behind the name and the lynx.
  vec2 m = (at - 0.5 * size) / size.y;
  float calm = mix(1.0 - focus, 1.0, smoothstep(0.05, 0.5, length(m)));

  float y = at.y / size.y;
  light *= 1.0 - edges * max(smoothstep(0.42, 0.1, y), 0.8 * smoothstep(0.76, 0.92, y));

  // Pixel art has few colours: the light falls into steps, dithered between.
  float steps = floor(light * calm * 5.0 + dither(block)) / 5.0;
  light = mix(light, steps, retro);
  calm = mix(calm, 1.0, retro);

  vec3 c = mix(night, mid, clamp(light * 1.1, 0.0, 1.0));
  c = mix(c, bright, smoothstep(0.55, 1.1, light));
  c = mix(night, c, calm);

  c += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) * 0.03 * (1.0 - retro);
  gl_FragColor = vec4(c, 1.0);
}
`;

export type Rgb = readonly [number, number, number];
/** The aurora's colours, and how much of it is pixel art. */
export interface AuroraLook {
  night: Rgb;
  mid: Rgb;
  bright: Rgb;
  /** 0 is smooth light, 1 is pixel art. */
  retro: number;
  /** Side of a pixel-art block, in CSS pixels. */
  cell: number;
}
export const greenAurora: AuroraLook = {
  night: [0.024, 0.075, 0.115],
  mid: [0.08, 0.44, 0.48],
  bright: [0.42, 0.95, 0.66],
  retro: 0,
  cell: 0,
};

export function AuroraCanvas({
  className,
  offset = 0,
  focus = 0,
  during = [0, Infinity],
  play = true,
  onReady,
  look,
}: {
  className?: string;
  /** How much to darken the middle, 0 to 1, to leave room for what sits on it. */
  focus?: number;
  /** Starts this canvas further along, so two of them don't match. */
  offset?: number;
  /**
   * When it can be seen, in ms after it starts playing: outside this it draws
   * nothing, since the CSS keeps it at opacity 0 then.
   */
  during?: readonly [number, number];
  /** Holds the clock at zero until true, so a page can wait until it's ready. */
  play?: boolean;
  /** Called once it can draw without stalling (or has fallen back to still). */
  onReady?: () => void;
  /** Read on every frame, so a page can change it without drawing again. */
  look?: RefObject<AuroraLook>;
}) {
  const [from, until] = during;
  const ref = useRef<HTMLCanvasElement>(null);
  // Without WebGL (no graphics acceleration), a still aurora made of CSS
  // gradients stands in. In development, ?nogl shows it.
  const [still, setStill] = useState(
    () =>
      import.meta.env.DEV && new URLSearchParams(location.search).has("nogl"),
  );
  const playing = useRef(play);
  playing.current = play;
  const looks = useRef(look);
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    if (still) {
      ready.current?.();
      return;
    }
    const canvas = ref.current;
    // Without a real GPU (software rendering), drawing this every frame takes
    // so long that the browser resets its graphics and the window goes white:
    // the still aurora stands in instead.
    const gl = canvas?.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      failIfMajorPerformanceCaveat: !(
        import.meta.env.DEV &&
        new URLSearchParams(location.search).has("softgl")
      ),
      powerPreference: "low-power",
    });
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
    // The first compile on a machine can take a while (the shader cache is
    // empty, and the intro only plays once). Where the browser can compile in
    // the background, wait for it frame by frame instead of blocking on it.
    const parallel = gl.getExtension("KHR_parallel_shader_compile");

    let frame = 0;
    let stop = () => {};
    const begin = () => {
      if (
        parallel &&
        !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)
      ) {
        frame = requestAnimationFrame(begin);
        return;
      }
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        setStill(true);
        return;
      }
      stop = run();
    };

    const run = () => {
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
      const [night, mid, bright, cell, retro] = [
        "night",
        "mid",
        "bright",
        "cell",
        "retro",
      ].map((name) => gl.getUniformLocation(program, name));
      gl.uniform1f(
        gl.getUniformLocation(program, "edges"),
        looks.current ? 0.85 : 0,
      );
      const dress = () => {
        const now = looks.current?.current ?? greenAurora;
        gl.uniform3f(night, ...now.night);
        gl.uniform3f(mid, ...now.mid);
        gl.uniform3f(bright, ...now.bright);
        gl.uniform1f(retro, now.retro);
        gl.uniform1f(
          cell,
          (now.cell * canvas.width) / Math.max(1, canvas.clientWidth),
        );
      };

      // Size it and draw once now, while nothing shows it, so allocating the
      // buffer and the driver's first-use work happen here and not on the
      // first visible frame.
      let scale = SCALE;
      const fit = () => {
        const w = Math.max(1, Math.round(canvas.clientWidth * scale));
        const h = Math.max(1, Math.round(canvas.clientHeight * scale));
        // Setting the size reallocates the buffer even when it is the same.
        if (canvas.width === w && canvas.height === h) return;
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(size, canvas.width, canvas.height);
      };
      fit();
      gl.uniform1f(time, offset);
      dress();
      // Time one full draw: reading a pixel waits for it to finish. A GPU
      // this slow would stall the page every frame, so it shows the still one.
      const before = performance.now();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      if (
        performance.now() - before > TOO_SLOW &&
        !(import.meta.env.DEV && location.search.includes("softgl"))
      ) {
        setStill(true);
        return () => {};
      }
      ready.current?.();

      // Size the canvas when its box changes, not by reading layout every frame.
      let resized = false;
      const watch = new ResizeObserver(() => (resized = true));
      watch.observe(canvas);
      // Scrolled out of view (on the website), it draws nothing.
      let onScreen = true;
      const seen = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
      });
      seen.observe(canvas);

      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let start = performance.now();
      let last = -Infinity;
      let previous = 0; // Last callback, to time the frames.
      let spent = 0;
      let counted = 0;
      const draw = (now: number) => {
        if (!playing.current) {
          start = now; // The clock starts when it plays.
          frame = requestAnimationFrame(draw);
          return;
        }
        const elapsed = now - start;
        if (elapsed > until) return; // Faded out for good: stop.
        if (!calm || looks.current) frame = requestAnimationFrame(draw);

        // Time every frame the screen gives us while drawing. A long gap from
        // a hidden or paused window says nothing about the GPU: skipped.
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
          fit();
        }
        gl.uniform1f(time, offset + (calm ? 0 : elapsed / 1000));
        if (looks.current) dress();
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      frame = requestAnimationFrame(draw);
      return () => {
        watch.disconnect();
        seen.disconnect();
      };
    };
    frame = requestAnimationFrame(begin);
    // If the graphics reset anyway, the still one takes over.
    const lost = () => setStill(true);
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      cancelAnimationFrame(frame);
      stop();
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
