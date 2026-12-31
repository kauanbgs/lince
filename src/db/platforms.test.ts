import { expect, test } from "vitest";
import {
  boxRatio,
  consolePlatforms,
  inScope,
  matchesPlatform,
  platforms,
  spaceOf,
} from "./platforms";

test("every platform belongs to one space, and only PC to the PC space", () => {
  expect(spaceOf("pc")).toBe("pc");
  expect(spaceOf("dos")).toBe("consoles");
  expect(consolePlatforms).toHaveLength(platforms.length - 1);
  expect(consolePlatforms.some((p) => p.id === "pc")).toBe(false);
});

test("a platform filter is everything, the consoles or one platform", () => {
  expect(matchesPlatform("all", "pc")).toBe(true);
  expect(matchesPlatform("consoles", "snes")).toBe(true);
  expect(matchesPlatform("consoles", "pc")).toBe(false);
  expect(matchesPlatform("pc", "pc")).toBe(true);
  expect(matchesPlatform("pc", "snes")).toBe(false);
  expect(matchesPlatform("snes", "n64")).toBe(false);
});

test("boxes keep the shape their system used", () => {
  expect(boxRatio("snes")).toBeGreaterThan(1);
  expect(boxRatio("gb")).toBe(1);
  expect(boxRatio("pc")).toBeLessThan(1);
});
test("keeps the PC and the Switch out of the classics", () => {
  expect(platforms.filter((p) => inScope("all", p.id))).toHaveLength(
    platforms.length,
  );
  expect(["pc", "switch"].some((id) => inScope("classics", id))).toBe(false);
  expect(["nes", "ps3", "dos"].every((id) => inScope("classics", id))).toBe(
    true,
  );
  expect(platforms.filter((p) => inScope("pc", p.id))).toHaveLength(1);
});
