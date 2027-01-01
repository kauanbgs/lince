import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Lynx } from "./lynx";

vi.mock("../../utils/motion", () => ({ motionEnabled: () => false }));

const element = () =>
  ({
    dataset: {},
    style: { setProperty() {} },
    classList: { add() {}, remove() {} },
  }) as unknown as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", { hidden: false, querySelector: () => null });
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("removeEventListener", () => {});
  vi.stubGlobal("cancelAnimationFrame", () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("fishes one star each time it goes fishing", () => {
  const lynx = new Lynx(element(), element());
  const caught = vi.fn();
  lynx.onCatch = caught;
  lynx.perform("fishing", 8000);
  vi.advanceTimersByTime(60_000);
  expect(caught).toHaveBeenCalledTimes(1);
  lynx.perform("fishing", 8000);
  vi.advanceTimersByTime(60_000);
  expect(caught).toHaveBeenCalledTimes(2);
  lynx.destroy();
});

it("fishes nothing in its other pastimes, or when it stops halfway", () => {
  const lynx = new Lynx(element(), element());
  const caught = vi.fn();
  lynx.onCatch = caught;
  for (const act of [
    "game",
    "guitar",
    "drum",
    "headphones",
    "coffee",
  ] as const) {
    lynx.perform(act, 8000);
    vi.advanceTimersByTime(20_000);
  }
  lynx.perform("fishing", 8000);
  vi.advanceTimersByTime(4000);
  lynx.quit();
  vi.advanceTimersByTime(20_000);
  expect(caught).not.toHaveBeenCalled();
  lynx.destroy();
});
