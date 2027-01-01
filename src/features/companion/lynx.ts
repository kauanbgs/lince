import { motionEnabled } from "../../utils/motion";
import { ACTS, type Act } from "./LynxArt";

export type Mood = "calm" | "happy" | "asleep";

/** How far above the window's edge the cushion holds it, in px. */
const CUSHION = 9;
const HALF = 28;
const DROWSY = 75_000;
const between = (a: number, b: number) => a + Math.random() * (b - a);

const EYES: Record<Act, [number, number]> = {
  game: [0, 0.9],
  guitar: [0, 0],
  drum: [0, 0.3],
  headphones: [0, 0],
  fishing: [1, 0.7],
  coffee: [0.5, 0.8],
};

/**
 * The lynx's life in its bed: where it looks, what it takes up to do and when
 * it sleeps. It writes to the elements directly, and sitting still costs one
 * short check four times a second.
 */
export class Lynx {
  private frame = 0;
  private mood: Mood = "calm";
  private moodUntil = 0;
  private blinkAt = 0;
  private pointer?: { x: number; y: number };
  private x = 0;
  private lastSeen = performance.now();
  /** Sent to sleep: passing the mouse by doesn't wake it. */
  private deep = false;
  private act?: Act;
  private lastAct?: Act;
  private actUntil = 0;
  /** This time out fishing already gave its star. */
  private caught = false;
  /** Pastimes come when they please, whatever the player is doing. */
  private nextAct = performance.now() + between(9000, 14_000);
  private nextGlance = performance.now() + between(4000, 7000);
  private stop: () => void;
  /** Saying something: it waits for the words to be read. */
  talking = false;
  /** What it is busy with changed, or ended. */
  onAct?: (act?: Act) => void;
  /** Something bit. */
  onCatch?: () => void;

  constructor(
    private body: HTMLElement,
    private shape: HTMLElement,
  ) {
    const seen = () => {
      this.lastSeen = performance.now();
      if (this.mood === "asleep" && !this.deep) this.feel("calm");
    };
    const look = (event: PointerEvent) => {
      seen();
      this.pointer = { x: event.clientX, y: event.clientY };
      if (!this.frame) this.frame = requestAnimationFrame(this.follow);
    };
    const place = () => this.place();
    const events = ["keydown", "pointerdown", "wheel"];
    for (const name of events)
      addEventListener(name, seen, { capture: true, passive: true });
    addEventListener("pointermove", look, { passive: true });
    addEventListener("resize", place);
    const timer = window.setInterval(() => this.tick(), 250);
    this.stop = () => {
      for (const name of events) removeEventListener(name, seen, true);
      removeEventListener("pointermove", look);
      removeEventListener("resize", place);
      clearInterval(timer);
      cancelAnimationFrame(this.frame);
    };
    this.place();
  }

  destroy() {
    this.stop();
  }

  feel(mood: Mood, ms = 0) {
    this.mood = mood;
    this.moodUntil = ms ? performance.now() + ms : 0;
    this.body.dataset.mood = mood;
  }

  /** Someone used the app in the last minute. */
  get company() {
    return performance.now() - this.lastSeen < 60_000;
  }
  /** Sent to sleep by the player. */
  get resting() {
    return this.deep;
  }
  get asleep() {
    return this.mood === "asleep";
  }

  wake() {
    this.deep = false;
    this.lastSeen = performance.now();
    if (this.asleep) this.feel("calm");
  }

  /** Sent to sleep, until it is called. */
  sleep() {
    this.quit();
    this.deep = true;
    this.feel("asleep");
  }

  /** Takes up something to do, until told or tired. */
  perform(act: Act, ms = between(8000, 13_000)) {
    this.quit();
    this.wake();
    this.feel("calm");
    this.act = act;
    this.caught = false;
    this.actUntil = performance.now() + ms;
    this.body.dataset.act = act;
    this.face(...EYES[act]);
    this.onAct?.(act);
  }

  quit() {
    if (!this.act) return;
    this.act = undefined;
    delete this.body.dataset.act;
    this.onAct?.();
    this.nextAct = performance.now() + between(7000, 17_000);
  }

  /** A hop on the cushion, for good news. */
  celebrate() {
    this.quit();
    this.wake();
    this.feel("happy", 2200);
    if (!motionEnabled()) return;
    this.shape.animate(
      [
        { transform: "scale(1.14, 0.8)", easing: "ease-out" },
        {
          transform: "translateY(-30px) scale(0.93, 1.1)",
          easing: "ease-in",
        },
        { transform: "scale(1.14, 0.82)", easing: "ease-out" },
        { transform: "none" },
      ],
      { duration: 560 },
    );
  }

  private tick() {
    const now = performance.now();
    if (document.hidden) return;
    this.place();
    if (this.moodUntil && now > this.moodUntil) this.feel("calm");
    if (now > this.blinkAt && this.mood === "calm") {
      this.blinkAt = now + between(2000, 4500);
      this.shape.classList.remove("blink");
      void this.shape.offsetWidth;
      this.shape.classList.add("blink");
    }
    if (this.act && now > this.actUntil) this.finish();
    if (this.act || this.talking || this.asleep) return;
    if (now - this.lastSeen > DROWSY) return this.feel("asleep");
    if (!motionEnabled()) return;
    if (document.querySelector("[aria-modal='true'],.modal-backdrop")) return;
    if (now > this.nextAct) this.pastime();
    else if (now > this.nextGlance) this.glance();
  }

  /** A win, a fish: some things end with a smile. */
  private finish() {
    if (this.act === "fishing" && !this.caught) {
      this.caught = true;
      this.feel("happy", 2100);
      this.actUntil = performance.now() + 2000;
      this.onCatch?.();
      return;
    }
    const won = this.act === "game";
    this.quit();
    if (won) this.celebrate();
  }

  /** Something that suits the hour. */
  private pastime() {
    const hour = new Date().getHours();
    const choices = ACTS.filter((act) => {
      if (act === this.lastAct) return false;
      if (act === "coffee") return hour >= 5 && hour < 11;
      if (act === "drum") return hour >= 8 && hour < 23;
      return true;
    });
    this.lastAct = choices[Math.floor(Math.random() * choices.length)];
    this.perform(this.lastAct);
  }

  /** Looks around, with a small tilt of the head. */
  private glance() {
    this.nextGlance = performance.now() + between(4000, 8000);
    this.face(between(-1, 1), between(-0.8, 0.2));
    this.shape.animate(
      [
        { rotate: "0deg" },
        { rotate: `${between(-7, 7)}deg` },
        { rotate: "0deg" },
      ],
      { duration: 1600, easing: "ease-in-out" },
    );
  }

  /** The eyes go after the pointer. */
  private follow = () => {
    this.frame = 0;
    if (!this.pointer || this.act || this.asleep) return;
    const dx = this.pointer.x - this.x;
    const dy = this.pointer.y - (innerHeight - CUSHION - HALF);
    const far = Math.max(90, Math.hypot(dx, dy));
    this.face(dx / far, dy / far);
  };

  private face(x: number, y: number) {
    this.shape.style.setProperty("--look-x", x.toFixed(2));
    this.shape.style.setProperty("--look-y", y.toFixed(2));
  }

  /** On its bed, which moves with the window and with the bar's words. */
  private place() {
    const bed = document
      .querySelector(".companion-bed")
      ?.getBoundingClientRect();
    this.body.hidden = !bed?.width;
    if (!bed?.width) return;
    const x = Math.round(bed.left + bed.width / 2);
    if (x === this.x) return;
    this.x = x;
    this.body.style.left = `${x}px`;
    // The words keep inside the window.
    this.body.style.setProperty("--room", `${innerWidth - x}px`);
  }
}
