import { DEFAULT_LAYOUT, type KeyActionId } from "../settings/keyboardBindings";

/** EmulatorJS's inputs in order, by RetroPad id: the app's action and the
 * controller button EmulatorJS gives it. */
const INPUTS: [KeyActionId, string][] = [
  ["b", "BUTTON_2"],
  ["y", "BUTTON_4"],
  ["select", "SELECT"],
  ["start", "START"],
  ["up", "DPAD_UP"],
  ["down", "DPAD_DOWN"],
  ["left", "DPAD_LEFT"],
  ["right", "DPAD_RIGHT"],
  ["a", "BUTTON_1"],
  ["x", "BUTTON_3"],
  ["l", "LEFT_TOP_SHOULDER"],
  ["r", "RIGHT_TOP_SHOULDER"],
  ["l2", "LEFT_BOTTOM_SHOULDER"],
  ["r2", "RIGHT_BOTTOM_SHOULDER"],
  ["l3", "LEFT_STICK"],
  ["r3", "RIGHT_STICK"],
  ["l_x_plus", "LEFT_STICK_X:+1"],
  ["l_x_minus", "LEFT_STICK_X:-1"],
  ["l_y_plus", "LEFT_STICK_Y:+1"],
  ["l_y_minus", "LEFT_STICK_Y:-1"],
  ["r_x_plus", "RIGHT_STICK_X:+1"],
  ["r_x_minus", "RIGHT_STICK_X:-1"],
  ["r_y_plus", "RIGHT_STICK_Y:+1"],
  ["r_y_minus", "RIGHT_STICK_Y:-1"],
];

const SWAP: Partial<Record<KeyActionId, KeyActionId>> = {
  up: "l_y_minus",
  down: "l_y_plus",
  left: "l_x_minus",
  right: "l_x_plus",
  l_y_minus: "up",
  l_y_plus: "down",
  l_x_minus: "left",
  l_x_plus: "right",
};

const ARROWS = ["up", "down", "left", "right"];

/** The app's default keys for EmulatorJS. Of the consoles that run in the
 * browser only the N64 moves with a stick; in the others WASD is the D-pad. */
export function webControls(platformId: string) {
  const player: Record<number, { value?: string; value2?: string }> = {};
  INPUTS.forEach(([action, value2], id) => {
    const key =
      DEFAULT_LAYOUT[(platformId !== "n64" && SWAP[action]) || action];
    player[id] = { value: ARROWS.includes(key) ? `${key} arrow` : key, value2 };
  });
  // Quick save, quick load, slot, fast forward, rewind and slow motion.
  ["1", "2", "3"].forEach((value, i) => (player[24 + i] = { value }));
  for (const id of [27, 28, 29]) player[id] = {};
  return { 0: player, 1: {}, 2: {}, 3: {} };
}
