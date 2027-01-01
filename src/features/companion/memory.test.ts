import { describe, expect, it } from "vitest";
import type { LibraryGame, PlaySession } from "../../types";
import { aboutGame, afterGame, openings } from "./memory";

const now = new Date(2026, 5, 20, 21);
const day = (back: number, hour = 20) =>
  new Date(2026, 5, 20 - back, hour).toISOString();
const game = (id: string, title: string, added = 40, playtime = 0) =>
  ({
    game: { id: `lb-${id}`, title },
    item: { id, playtime, addedAt: day(added) },
  }) as LibraryGame;
const session = (id: string, back: number, minutes: number): PlaySession => ({
  libraryItemId: id,
  startedAt: day(back),
  duration: minutes * 60,
});
const keys = (lines: { key: string }[]) => lines.map((line) => line.key);

describe("the lynx's memory", () => {
  const hades = game("h", "Hades");
  const celeste = game("c", "Celeste");

  it("says nothing it has no record of", () => {
    expect(openings({ library: [], sessions: [] }, now)).toEqual([]);
    expect(
      openings({ library: [game("n", "Novo", 1)], sessions: [] }, now),
    ).toEqual([]);
    expect(
      keys(aboutGame(hades, { library: [hades], sessions: [] }, now)),
    ).toEqual(["unplayed"]);
  });

  it("does not count a game that only opened and closed", () => {
    const sessions = [{ ...session("h", 1, 0), duration: 20 }];
    expect(keys(aboutGame(hades, { library: [hades], sessions }, now))).toEqual(
      ["unplayed"],
    );
    expect(afterGame(hades, { library: [hades], sessions })).toBeUndefined();
  });

  it("opens with last night, and with what was left long ago", () => {
    const sessions = [session("h", 1, 92), session("c", 70, 120)];
    const lines = openings({ library: [hades, celeste], sessions }, now);
    expect(keys(lines)).toEqual(["yesterday", "left"]);
    expect(lines[0].text).toContain("1h 32min");
    expect(lines[1].entry).toBe(celeste);
  });

  it("puts an anniversary first", () => {
    const first = {
      libraryItemId: "c",
      startedAt: new Date(2025, 5, 20, 15).toISOString(),
      duration: 4000,
    };
    const lines = openings(
      { library: [hades, celeste], sessions: [session("h", 1, 92), first] },
      now,
    );
    expect(lines[0].key).toBe("anniversary");
  });

  it("knows a first time, a record and a return", () => {
    const after = (sessions: PlaySession[]) =>
      afterGame(hades, { library: [hades], sessions })?.key;
    expect(after([session("h", 0, 5)])).toBe("first");
    expect(after([session("h", 0, 30)])).toBe("feel");
    expect(
      after([session("h", 3, 30), session("h", 2, 40), session("h", 0, 90)]),
    ).toBe("record");
    expect(after([session("h", 60, 90), session("h", 0, 30)])).toBe("return");
    expect(after([session("h", 1, 90), session("h", 0, 30)])).toBe("played");
    expect(
      afterGame(hades, { library: [hades], sessions: [session("h", 0, 30)] }, 2)
        ?.key,
    ).toBe("unlocked");
  });

  it("counts achievements only once one is unlocked", () => {
    const progress = (unlocked: number) =>
      new Map([["h", { unlocked, total: 40 }]]) as never;
    const ask = (unlocked: number) =>
      keys(
        aboutGame(
          hades,
          {
            library: [hades],
            sessions: [session("h", 1, 30)],
            achievements: progress(unlocked),
          },
          now,
        ),
      );
    expect(ask(0)).toEqual(["last"]);
    expect(ask(12)).toEqual(["last", "achievements"]);
  });
});
