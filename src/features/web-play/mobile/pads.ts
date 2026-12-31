// The buttons each console had, for the on-screen controller. The numbers are
// the RetroPad inputs EmulatorJS expects.
export interface PadButton {
  label: string;
  input: number;
  /** Position in the cluster, in button widths from its centre. */
  x: number;
  y: number;
}
interface MetaButton {
  label: string;
  input: number;
}
export interface Pad {
  face: PadButton[];
  /** Above the d-pad and above the buttons, from top to bottom. */
  shoulders?: { left: MetaButton[]; right: MetaButton[] };
  /** An analog stick in the d-pad's place. */
  stick?: boolean;
  /** The console has a touch screen: fingers go through to it. */
  touchScreen?: boolean;
  /** Left to right. */
  meta: MetaButton[];
  /** Width over height of the console's picture. */
  screen: number;
}

export const DPAD = { up: 4, down: 5, left: 6, right: 7 };
/** The left stick: one input for each way, from 0 to 0x7fff. */
export const STICK = { right: 16, left: 17, down: 18, up: 19 };
/** Inputs from 16 on are analog: fully pressed is not 1. */
export const pressedValue = (input: number) => (input >= 16 ? 0x7fff : 1);

const single = {
  left: [{ label: "L", input: 10 }],
  right: [{ label: "R", input: 11 }],
};

const button = (
  label: string,
  input: number,
  x: number,
  y: number,
): PadButton => ({ label, input, x, y });
const start = { label: "Start", input: 3 };
const select = { label: "Select", input: 2 };

/** B on the left and lower, A on the right, as on every Nintendo handheld. */
const nintendo = [button("B", 0, -0.6, 0.3), button("A", 8, 0.6, -0.3)];
const sega = [button("1", 0, -0.6, 0.15), button("2", 8, 0.6, -0.15)];

/** Left, bottom, top and right, as on the SNES. */
const diamond = (left: string, bottom: string, top: string, right: string) => [
  button(left, 1, -0.98, 0),
  button(bottom, 0, 0, 0.82),
  button(top, 9, 0, -0.82),
  button(right, 8, 0.98, 0),
];

export const PADS: Record<string, Pad> = {
  nes: {
    face: [button("B", 0, -0.6, 0), button("A", 8, 0.6, 0)],
    meta: [select, start],
    screen: 4 / 3,
  },
  gb: {
    face: nintendo,
    meta: [select, start],
    screen: 10 / 9,
  },
  gbc: {
    face: nintendo,
    meta: [select, start],
    screen: 10 / 9,
  },
  gba: {
    face: nintendo,
    shoulders: single,
    meta: [select, start],
    screen: 3 / 2,
  },
  snes: {
    face: diamond("Y", "B", "X", "A"),
    shoulders: single,
    meta: [select, start],
    screen: 4 / 3,
  },
  genesis: {
    face: [
      button("A", 1, -1.05, 0.68),
      button("B", 0, 0, 0.5),
      button("C", 8, 1.05, 0.32),
      button("X", 10, -1.05, -0.38),
      button("Y", 9, 0, -0.56),
      button("Z", 11, 1.05, -0.74),
    ],
    meta: [start],
    screen: 4 / 3,
  },
  sms: { face: sega, meta: [start], screen: 4 / 3 },
  psx: {
    face: diamond("□", "✕", "△", "○"),
    shoulders: {
      left: [
        { label: "L2", input: 12 },
        { label: "L1", input: 10 },
      ],
      right: [
        { label: "R2", input: 13 },
        { label: "R1", input: 11 },
      ],
    },
    meta: [select, start],
    screen: 4 / 3,
  },
  nds: {
    face: diamond("Y", "B", "X", "A"),
    shoulders: single,
    touchScreen: true,
    meta: [select, start],
    // Both screens, one over the other.
    screen: 2 / 3,
  },
  n64: {
    face: [
      button("B", 1, -1.3, -0.1),
      button("A", 0, -0.6, 0.8),
      button("C▴", 23, 0.45, -1.2),
      button("C▾", 22, 0.45, 0.3),
      button("C◂", 21, -0.3, -0.45),
      button("C▸", 20, 1.2, -0.45),
    ],
    shoulders: {
      left: [
        { label: "L", input: 10 },
        { label: "Z", input: 12 },
      ],
      right: [{ label: "R", input: 11 }],
    },
    stick: true,
    meta: [start],
    screen: 4 / 3,
  },
  gg: { face: sega, meta: [start], screen: 10 / 9 },
};

/** The directions of a thumb at (x, y) from the d-pad's centre, in halves of
 * its width. Diagonals take a third of each quarter turn. */
export function directions(x: number, y: number): number[] {
  if (Math.hypot(x, y) < 0.2) return [];
  const slope = Math.tan((30 * Math.PI) / 180);
  const pressed: number[] = [];
  if (Math.abs(x) > Math.abs(y) * slope)
    pressed.push(x < 0 ? DPAD.left : DPAD.right);
  if (Math.abs(y) > Math.abs(x) * slope)
    pressed.push(y < 0 ? DPAD.up : DPAD.down);
  return pressed;
}
