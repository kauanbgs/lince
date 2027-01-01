import { motionEnabled } from "../../utils/motion";
import {
  bedSpot,
  doneWidth,
  fits,
  gone,
  groundOf,
  holds,
  perches,
  pullSpot,
  spotOn,
  SIZE,
  type Spot,
} from "./perches";

import { ACTS, type Act } from "./LynxArt";

export type Mood = "calm" | "happy" | "surprised" | "asleep";
type Move =
  | {
      kind: "leap";
      at: number;
      from: Point;
      to: Spot;
      time: number;
      up: number;
    }
  | {
      kind: "fall";
      at: number;
      vx: number;
      vy: number;
      last: number;
      spin: number;
    };
interface Point {
  x: number;
  y: number;
}

const CROUCH = 110;
const LAND = 300;
/** How long after a key, a wheel or a click before it moves by itself. */
const QUIET = 1300;
const DROWSY = 75_000;
const between = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * The lynx's body: where it stands, how it gets to the next place, and where
 * it looks. It writes to the elements directly, and only runs frames while it
 * is moving; standing still costs four short checks a second.
 */
export class Lynx {
  private spot?: Spot;
  private at: Point = { x: innerWidth - 120, y: innerHeight };
  private move?: Move;
  private landed = 0;
  private frame = 0;
  private timer = 0;
  private held?: { x: number; y: number; t: number; vx: number; vy: number };
  private lastInput = performance.now();
  private nextIdea = performance.now() + 2500;
  private mood: Mood = "calm";
  private moodUntil = 0;
  private sleepAfterLanding = false;
  private blinkAt = 0;
  private pointer?: Point;
  private stop: () => void;
  /** Kept in its bed: it never leaves by itself. */
  private settled = false;
  /** Saying something: it waits for the words to be read. */
  talking = false;
  onRest?: () => void;
  /** What it is busy with changed, or ended. */
  onAct?: (act?: Act) => void;
  private act?: Act;
  private actUntil = 0;
  /** Pastimes come when they please, whatever the player is doing. */
  private nextAct = performance.now() + between(9000, 14_000);

  constructor(
    private body: HTMLElement,
    private shape: HTMLElement,
  ) {
    const input = (event: Event) => {
      this.lastInput = performance.now();
      if (event.type === "scroll") this.scrolled();
      if (event.type === "focusin") this.watch(event.target as Element);
    };
    const look = (event: PointerEvent) => {
      this.pointer = { x: event.clientX, y: event.clientY };
      if (this.mood === "asleep" && !this.sleepAfterLanding) this.wake();
      this.lastMoved = performance.now();
      this.request();
    };
    const events = ["keydown", "pointerdown", "wheel", "scroll", "focusin"];
    for (const name of events)
      addEventListener(name, input, { capture: true, passive: true });
    addEventListener("pointermove", look, { passive: true });
    this.timer = window.setInterval(() => this.tick(), 250);
    this.stop = () => {
      for (const name of events) removeEventListener(name, input, true);
      removeEventListener("pointermove", look);
      clearInterval(this.timer);
      cancelAnimationFrame(this.frame);
    };
    this.goTo(bedSpot(), true);
    this.place();
  }
  private lastMoved = performance.now();

  destroy() {
    this.stop();
  }

  /** In the air, or in someone's hand. */
  get busy() {
    return Boolean(this.held || this.move || this.talking);
  }

  /** The game it is standing on, by catalog id. */
  get game() {
    return this.spot?.perch.el.closest<HTMLElement>("[data-game]")?.dataset
      .game;
  }

  feel(mood: Mood, ms = 0) {
    this.mood = mood;
    this.moodUntil = ms ? performance.now() + ms : 0;
    this.body.dataset.mood = mood;
  }

  wake() {
    this.sleepAfterLanding = false;
    if (this.mood === "asleep") this.feel("calm");
    this.lastMoved = performance.now();
    this.nextIdea = performance.now() + between(1500, 3000);
  }

  /** To its bed, to sleep there. `stay` keeps it until told otherwise. */
  sleep(stay = false) {
    this.settled = stay;
    this.quit();
    this.sleepAfterLanding = true;
    const bed = bedSpot();
    if (!bed || this.inBed()) return this.feel("asleep");
    this.goTo(bed);
  }

  roam() {
    this.settled = false;
    this.wake();
  }

  /** Takes up something to do, where it stands, until told or tired. */
  perform(act: Act, ms = between(8000, 13000)) {
    if (!this.spot || this.move) return;
    if (this.mood !== "calm") this.feel("calm");
    this.act = act;
    this.actUntil = performance.now() + ms;
    this.body.dataset.act = act;
    const eyes = {
      game: [0, 0.9],
      guitar: [0, 0],
      drum: [0, 0.3],
      headphones: [0, 0],
      fishing: [1, 0.7],
      coffee: [0.5, 0.8],
    }[act];
    this.face(eyes[0], eyes[1]);
    this.onAct?.(act);
  }
  quit() {
    if (!this.act) return;
    this.act = undefined;
    delete this.body.dataset.act;
    this.onAct?.();
    this.nextIdea = performance.now() + between(1500, 4000);
    this.nextAct = performance.now() + between(7000, 17_000);
  }
  /** Asked for from the wardrobe: once it is on its feet. */
  ask(act: Act) {
    this.wake();
    this.quit();
    if (this.move) {
      this.onRest = () => {
        this.onRest = undefined;
        this.perform(act, 14_000);
      };
      return;
    }
    this.perform(act, 14_000);
  }

  /** A hop on the spot, for good news. */
  celebrate() {
    this.quit();
    this.feel("happy", 2200);
    if (this.spot && !this.move && motionEnabled())
      this.goTo({ ...this.spot }, false, 46);
  }

  private inBed() {
    const bed = bedSpot();
    return Boolean(
      bed &&
      this.spot?.perch.el === bed.perch.el &&
      Math.abs(this.spot.dx - bed.dx) < 6,
    );
  }

  // --- held by the pointer -------------------------------------------------
  grab(x: number, y: number) {
    this.quit();
    this.move = undefined;
    this.spot = undefined;
    this.sleepAfterLanding = false;
    this.held = { x, y, t: performance.now(), vx: 0, vy: 0 };
    this.feel("surprised");
    this.at = { x, y: y + SIZE * 0.45 };
    this.request();
  }
  drag(x: number, y: number) {
    if (!this.held) return;
    const now = performance.now();
    const dt = Math.max(8, now - this.held.t) / 1000;
    const ease = 0.35;
    this.held = {
      x,
      y,
      t: now,
      vx: this.held.vx * (1 - ease) + ((x - this.held.x) / dt) * ease,
      vy: this.held.vy * (1 - ease) + ((y - this.held.y) / dt) * ease,
    };
    this.at = { x, y: y + SIZE * 0.45 };
    this.request();
  }
  drop() {
    if (!this.held) return;
    const still = performance.now() - this.held.t > 90;
    const { vx, vy } = this.held;
    this.held = undefined;
    this.lastInput = performance.now();
    const limit = (v: number) =>
      still ? 0 : Math.max(-1500, Math.min(1500, v));
    this.fall(limit(vx), limit(vy));
  }

  // --- deciding ------------------------------------------------------------
  private tick() {
    const now = performance.now();
    if (document.hidden || this.held) return;
    if (this.moodUntil && now > this.moodUntil) this.feel("calm");
    if (now > this.blinkAt && this.mood === "calm") {
      this.blinkAt = now + between(2000, 4500);
      this.shape.classList.remove("blink");
      void this.shape.offsetWidth;
      this.shape.classList.add("blink");
    }
    if (this.move) return;
    if (this.act && now > this.actUntil) this.finish();
    if (!this.spot || !holds(this.spot)) return this.lose();
    this.place();
    if (this.act || this.talking || this.mood === "asleep") return;
    if (now - Math.max(this.lastMoved, this.lastInput) > DROWSY)
      return this.sleep(this.settled);
    const calm = !document.querySelector("[aria-modal='true'],.modal-backdrop");
    if (motionEnabled() && calm && now > this.nextAct && !this.spot.pull)
      return this.pastime();
    if (this.settled) return;
    if (!motionEnabled()) {
      if (!this.inBed()) this.goTo(bedSpot());
      return;
    }
    if (now < this.nextIdea || now - this.lastInput < QUIET) return;
    if (this.pointer && this.near(this.pointer, 56)) return;
    if (document.querySelector("[aria-modal='true'],.modal-backdrop")) return;
    this.nextIdea = now + between(2600, 6200);
    this.idea();
  }

  private idea() {
    if (!this.spot) return;
    const roll = Math.random();
    if (this.spot.pull && roll < 0.8) return this.tug();
    if (!this.spot.pull && roll < 0.6) {
      const bar = pullSpot();
      if (bar) return this.goTo(bar);
    }
    if (roll < 0.14 && !this.inBed()) return this.glance();
    if (roll < 0.4 && !this.inBed() && this.step()) return;
    this.explore();
  }

  /** A win, a fish: some things end with a smile. */
  private finish() {
    if (this.act === "fishing" && this.mood !== "happy") {
      this.feel("happy", 2100);
      this.actUntil = performance.now() + 2000;
      return;
    }
    const won = this.act === "game";
    this.quit();
    if (won) this.celebrate();
  }

  /** Something that suits the place and the hour. */
  private pastime() {
    const hour = new Date().getHours();
    const choices = ACTS.filter((act) => {
      if (act === this.lastAct) return false;
      if (act === "fishing") return this.spot && !this.spot.perch.inside;
      if (act === "coffee") return hour >= 5 && hour < 11;
      if (act === "drum") return hour >= 8 && hour < 23;
      return true;
    });
    this.lastAct = choices[Math.floor(Math.random() * choices.length)];
    this.perform(this.lastAct);
  }
  private lastAct?: Act;

  /** A few short hops along the same edge. */
  private step() {
    const { perch, dx } = this.spot!;
    const { left } = groundOf(perch);
    const way = Math.random() < 0.5 ? -1 : 1;
    for (const side of [way, -way]) {
      const to = { perch, dx: dx + side * between(28, 46) };
      if (!fits(perch, left + to.dx)) continue;
      this.goTo(to, false, 12);
      if (Math.random() < 0.55) this.nextIdea = performance.now() + 420;
      return true;
    }
    return false;
  }

  /** To another place, more often a near one. */
  private explore() {
    const options = perches()
      .filter(({ el }) => el !== this.spot?.perch.el)
      .map((perch) => {
        const { left, width, y } = groundOf(perch);
        const x = Math.max(left, Math.min(left + width, this.at.x));
        return {
          perch,
          far: Math.hypot(x - this.at.x, y - this.at.y) * between(0.5, 1.8),
          x: between(left, left + width),
        };
      })
      .sort((a, b) => a.far - b.far);
    for (const { perch, x } of options.slice(0, 8)) {
      const spot = spotOn(perch, x);
      if (spot) return this.goTo(spot);
    }
  }

  private glance() {
    this.face(between(-1, 1), between(-0.6, 0.4));
    this.shape.animate(
      [
        { rotate: "0deg" },
        { rotate: `${between(-7, 7)}deg` },
        { rotate: "0deg" },
      ],
      { duration: 1600, easing: "ease-in-out" },
    );
  }

  /** Heaves at the bar, three short pulls. */
  private tug() {
    this.face(1, 0.1);
    const pull = [
      { transform: "rotate(0) translateX(0)" },
      { transform: "rotate(13deg) translateX(7px) scale(1.07, 0.92)" },
    ];
    this.shape.firstElementChild?.animate(pull, {
      duration: 260,
      iterations: 6,
      direction: "alternate",
      easing: "cubic-bezier(0.3, 0.1, 0.2, 1)",
    });
    this.nextIdea = performance.now() + between(2400, 4200);
  }

  /** Someone starts a search: it goes up to the bar to see. */
  private watch(target: Element) {
    if (this.settled || this.mood === "asleep" || !motionEnabled()) return;
    const field = target.closest?.(".header-search");
    const el = target.closest<HTMLElement>(".header");
    if (!field || !el || this.spot?.perch.el === el || this.talking) return;
    const spot = spotOn(
      { el, inside: true },
      field.getBoundingClientRect().left - 30,
    );
    if (!spot) return;
    this.goTo(spot);
    this.nextIdea = performance.now() + 6000;
  }

  /** What it stood on left: it drops to whatever is below. */
  private lose() {
    this.spot = undefined;
    this.quit();
    if (!motionEnabled()) {
      this.goTo(bedSpot(), true);
      return;
    }
    if (this.mood !== "asleep") this.feel("surprised", 700);
    this.at.y = Math.max(SIZE, Math.min(innerHeight, this.at.y));
    this.fall(0, -180);
  }

  private scrolled() {
    if (!this.spot || this.move) return;
    const before = this.at.y;
    this.place();
    if (!motionEnabled()) return;
    const slide = Math.max(-16, Math.min(16, this.at.y - before));
    if (Math.abs(slide) > 3)
      this.shape.animate(
        [
          {
            scale: `${1 - Math.abs(slide) / 160} ${1 + Math.abs(slide) / 110}`,
          },
          { scale: "1 1" },
        ],
        { duration: 260, easing: "ease-out" },
      );
  }

  // --- moving --------------------------------------------------------------
  private goTo(to?: Spot, now = false, up?: number) {
    if (!to) return;
    this.quit();
    if (now || !motionEnabled()) {
      this.move = undefined;
      this.spot = to;
      this.place();
      return this.rest();
    }
    const { left, y } = groundOf(to.perch);
    const far = Math.hypot(left + to.dx - this.at.x, y - this.at.y);
    this.move = {
      kind: "leap",
      at: performance.now(),
      from: { ...this.at },
      to,
      time: up && far < 60 ? 260 + up * 3 : Math.min(820, 420 + far * 0.45),
      up: up ?? Math.min(120, 42 + far * 0.1),
    };
    this.face(
      Math.sign(left + to.dx - this.at.x),
      y < this.at.y - 20 ? -0.8 : 0,
    );
    this.request();
  }

  private fall(vx: number, vy: number) {
    const now = performance.now();
    this.move = { kind: "fall", at: now, last: now, vx, vy, spin: 0 };
    this.request();
  }

  private rest() {
    this.landed = performance.now();
    if (this.sleepAfterLanding) {
      this.sleepAfterLanding = false;
      this.feel("asleep");
    } else if (this.mood === "surprised") this.feel("calm");
    this.onRest?.();
    this.request();
  }

  private request() {
    if (!this.frame) this.frame = requestAnimationFrame(this.draw);
  }

  private draw = (now: number) => {
    this.frame = 0;
    let sx = 1;
    let sy = 1;
    let turn = 0;
    const { move } = this;
    if (this.held) {
      turn = Math.max(-22, Math.min(22, this.held.vx / 45));
      sy = 1.08;
      sx = 0.95;
      // The swing dies down while the hand is still.
      this.held.vx *= 0.92;
      if (Math.abs(this.held.vx) > 5) this.request();
    } else if (move?.kind === "leap") {
      const since = now - move.at;
      if (since < CROUCH) {
        const k = Math.sin(((since / CROUCH) * Math.PI) / 2);
        sx = 1 + 0.14 * k;
        sy = 1 - 0.2 * k;
      } else {
        const p = Math.min(1, (since - CROUCH) / move.time);
        // Aimed again every frame: the page may be scrolling.
        const { left, y } = groundOf(move.to.perch);
        const x = left + move.to.dx;
        if (gone(move.to.perch)) {
          this.lose();
        } else {
          const rise = Math.max(0, move.from.y - y) + move.up;
          const drop = rise - (move.from.y - y);
          // Two halves of a throw: up to the top, then down to the spot.
          const top = Math.sqrt(rise) / (Math.sqrt(rise) + Math.sqrt(drop));
          const height =
            p < top
              ? rise * (1 - (1 - p / top) ** 2)
              : rise - drop * ((p - top) / (1 - top)) ** 2;
          this.at = {
            x: move.from.x + (x - move.from.x) * p,
            y: move.from.y - height,
          };
          const fast = Math.abs(p - top) * 2;
          sy = 1 + 0.11 * Math.min(1, fast);
          sx = 1 - 0.09 * Math.min(1, fast);
          turn =
            Math.max(-13, Math.min(13, (x - move.from.x) / 14)) *
            Math.sin(p * Math.PI);
          if (p >= 1) this.land(move.to);
        }
      }
      this.request();
    } else if (move?.kind === "fall") {
      this.falling(move, now);
      turn = Math.max(-20, Math.min(20, move.vx / 40));
      sy = 1.08;
      sx = 0.94;
      this.request();
    }
    if (!this.move && !this.held && this.landed) {
      const since = now - this.landed;
      if (since < LAND) {
        // Squash on contact, one small rebound, still.
        const k = Math.exp(-since / 75) * Math.cos(since / 42);
        sx = 1 + 0.16 * k;
        sy = 1 - 0.21 * k;
        this.request();
      } else this.landed = 0;
    }
    if (
      !this.move &&
      !this.held &&
      this.pointer &&
      !this.act &&
      this.mood !== "asleep"
    ) {
      const dx = this.pointer.x - this.at.x;
      const dy = this.pointer.y - (this.at.y - SIZE / 2);
      const far = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, far / 90);
      this.face((dx / far) * k, (dy / far) * k);
      this.pointer = undefined;
    }
    this.show(turn, sx, sy);
  };

  private falling(move: Extract<Move, { kind: "fall" }>, now: number) {
    const dt = Math.min(0.032, (now - move.last) / 1000);
    move.last = now;
    move.vy = Math.min(1700, move.vy + 2600 * dt);
    const before = this.at.y;
    let x = this.at.x + move.vx * dt;
    const y = before + move.vy * dt;
    const edge = SIZE / 2;
    if (x < edge || x > innerWidth - edge) {
      move.vx *= -0.45;
      x = Math.max(edge, Math.min(innerWidth - edge, x));
    }
    this.at = { x, y };
    if (move.vy <= 0) return;
    const below = perches()
      .map((perch) => ({ perch, ...groundOf(perch) }))
      .filter((p) => p.y >= before - 1 && p.y <= y)
      .sort((a, b) => a.y - b.y);
    for (const { perch, left } of below)
      if (fits(perch, x)) return this.land({ perch, dx: x - left });
    if (y < innerHeight) return;
    // On the bar but over one of its buttons: one more hop to a free place.
    this.at.y = innerHeight;
    const bar = document.querySelector<HTMLElement>(".bottom-panel");
    this.goTo((bar && spotOn({ el: bar, inside: true }, x)) || bedSpot());
  }

  private land(spot: Spot) {
    this.move = undefined;
    this.spot = spot;
    this.place();
    // Put into bed by hand: it takes the hint.
    if (this.inBed() && this.dropped) this.sleepAfterLanding = true;
    this.dropped = false;
    this.rest();
  }
  /** Set by the hand that let it go, until it lands. */
  dropped = false;

  private near(p: Point, far: number) {
    return Math.hypot(p.x - this.at.x, p.y - (this.at.y - SIZE / 2)) < far;
  }

  private face(x: number, y: number) {
    this.shape.style.setProperty("--look-x", x.toFixed(2));
    this.shape.style.setProperty("--look-y", y.toFixed(2));
  }

  /** Back on its spot, wherever the page has taken it. */
  private place() {
    // Gone with its page: the last place it was is where it falls from.
    if (!this.spot || gone(this.spot.perch)) return;
    const { left, y } = groundOf(this.spot.perch);
    if (this.spot.pull)
      this.spot.dx = doneWidth(this.spot.perch.el as HTMLProgressElement);
    this.at = { x: left + this.spot.dx, y };
    this.show(0, 1, 1);
  }

  private show(turn: number, sx: number, sy: number) {
    const { x, y } = this.at;
    this.body.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    this.shape.style.transform = `rotate(${turn.toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    // The words keep inside the window and off what is above a high place.
    this.body.classList.toggle("low", y < 190);
    this.body.style.setProperty(
      "--shift",
      `${Math.max(146 - x, Math.min(innerWidth - 146 - x, 0)).toFixed(0)}px`,
    );
  }
}
