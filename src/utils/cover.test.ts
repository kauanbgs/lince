import { describe, expect, it } from "vitest";
import { coverOf } from "./cover";

describe("coverOf", () => {
  it("prefers Steam's artwork and falls back to the box", () => {
    const [box, steam] = ["https://b/box.jpg", "https://s/library.jpg"];
    expect(coverOf({ coverUrl: box, steamCoverUrl: steam })).toBe(steam);
    expect(coverOf({ coverUrl: box, steamCoverUrl: null })).toBe(box);
    expect(coverOf({ steamCoverUrl: steam })).toBe(steam);
    expect(coverOf({ coverUrl: null })).toBeUndefined();
  });
});
