// A lease keeps launcher shortcuts disabled through connection errors and menus.
let owner = false;
export const partyOwnsInput = () => owner;
export function acquirePartyInput() {
  owner = true;
  return () => {
    owner = false;
  };
}
/** The app's default keys (see keyboardBindings.ts), as RetroPad bits. From 16
 * on they push a stick: 16 + axis * 2, plus one towards right or down.
 * party-server/public/guest.js has the same table. */
export const partyKeys: Record<string, number> = {
  KeyA: 16,
  KeyD: 17,
  KeyW: 18,
  KeyS: 19,
  KeyV: 20,
  KeyN: 21,
  KeyG: 22,
  KeyB: 23,
  ArrowUp: 4,
  ArrowDown: 5,
  ArrowLeft: 6,
  ArrowRight: 7,
  KeyK: 0,
  KeyL: 8,
  KeyJ: 1,
  KeyI: 9,
  Enter: 3,
  Backspace: 2,
  KeyQ: 10,
  KeyE: 11,
  KeyU: 12,
  KeyO: 13,
  KeyF: 14,
  KeyH: 15,
};
/** The guest doesn't know the console, so WASD moves the left stick and the
 * D-pad at once; the PC drops the D-pad in games that move with the stick. */
const STICK_DPAD = [6, 7, 4, 5];
export type PadState = { buttons: number; axes: number[] };
export const neutralPad = (): PadState => ({ buttons: 0, axes: [0, 0, 0, 0] });
export class PartyExitGesture {
  private started?: number;
  latched = false;
  sample(pressed: boolean, now: number) {
    if (!pressed) {
      this.started = undefined;
      this.latched = false;
      return false;
    }
    this.started ??= now;
    if (!this.latched && now - this.started >= 1000) {
      this.latched = true;
      return true;
    }
    return false;
  }
}
export function readPartyPad(
  held: Iterable<number>,
  pad?: Pick<Gamepad, "buttons" | "axes" | "mapping"> | null,
  active = true,
): PadState {
  if (!active) return neutralPad();
  const state = neutralPad();
  for (const key of held) {
    const push = key - 16;
    if (push < 0) state.buttons |= 1 << key;
    else {
      state.axes[push >> 1] += push & 1 ? 32767 : -32767;
      if (push < 4) state.buttons |= 1 << STICK_DPAD[push];
    }
  }
  if (pad?.mapping === "standard") {
    // By position, like the web guest and the phone: the bottom button (✕ on
    // PlayStation) is RetroPad B, which PS3 games see as ✕.
    [0, 8, 1, 9, 10, 11, 12, 13, 2, 3, 14, 15, 4, 5, 6, 7].forEach(
      (bit, index) => {
        if (pad.buttons[index]?.pressed) state.buttons |= 1 << bit;
      },
    );
    state.axes = state.axes.map(
      (key, i) =>
        key ||
        Math.round(
          Math.max(
            -1,
            Math.min(1, Number.isFinite(pad.axes[i]) ? pad.axes[i] : 0),
          ) * 32767,
        ),
    );
  }
  return state;
}

export class PartyPadSender {
  private seq = 0;
  private last = "";
  constructor(private channel: RTCDataChannel) {}
  send(state: PadState, repeat = false) {
    const value = JSON.stringify(state);
    if (
      this.channel.readyState !== "open" ||
      this.channel.bufferedAmount > 4096 ||
      (!repeat && value === this.last)
    )
      return;
    this.channel.send(JSON.stringify({ seq: this.seq++, ...state }));
    this.last = value;
  }
}
