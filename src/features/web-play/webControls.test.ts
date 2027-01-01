import { expect, it } from "vitest";
import { webControls } from "./webControls";

const values = (platform: string, ids: number[]) =>
  ids.map((id) => webControls(platform)[0][id].value);

it("moves with WASD in every console of the web player", () => {
  const dpad = [4, 5, 6, 7];
  const stick = [19, 18, 17, 16];
  expect(values("snes", dpad)).toEqual(["w", "s", "a", "d"]);
  expect(values("n64", stick)).toEqual(["w", "s", "a", "d"]);
  expect(values("n64", dpad)).toEqual([
    "up arrow",
    "down arrow",
    "left arrow",
    "right arrow",
  ]);
  // B, A, Start and Select, and no key used twice.
  expect(values("gba", [0, 8, 3, 2])).toEqual(["k", "l", "enter", "backspace"]);
  const keys = values("psx", [...Array(27).keys()]);
  expect(new Set(keys).size).toBe(27);
});
