import { describe, expect, it } from "vitest";
import type { DownloadJob, LibraryGame, PlaySession } from "../../types";
import { confided, followUps, questions, suggest } from "./chat";
import { choose, emptyDiary, nameOf, stale, type Diary } from "./diary";
import { afterGame, openings, rivals, streak, type Memory } from "./memory";
import { arrived, whileWaiting } from "./voice";

const now = new Date(2026, 5, 20, 21);
const at = (back: number, hour = 20) => new Date(2026, 5, 20 - back, hour);
const game = (id: string, title: string, hours = 0) =>
  ({
    game: { id: `lb-${id}`, title },
    item: {
      id,
      playtime: hours * 3600,
      addedAt: at(2).toISOString(),
      installed: true,
    },
  }) as LibraryGame;
const session = (id: string, back: number, minutes: number): PlaySession => ({
  libraryItemId: id,
  startedAt: at(back).toISOString(),
  duration: minutes * 60,
});
const answered = (about: string, answer: string, back: number): Diary => ({
  ...emptyDiary(at(100).getTime()),
  answers: { [about]: { answer, at: at(back, 22).getTime() } },
});
const keys = (lines: { key: string }[]) => lines.map((line) => line.key);
const hades = game("h", "Hades", 12);
const celeste = game("c", "Celeste", 4);
const fresh = game("n", "Novo");
const memory = (sessions: PlaySession[], more: Partial<Memory> = {}) => ({
  library: [hades, celeste, fresh],
  sessions,
  ...more,
});
const none = emptyDiary(at(100).getTime());

describe("conversations with the lynx", () => {
  const left = memory([session("h", 40, 90)]);

  it("asks about a game left behind, once", () => {
    expect(questions(left, none, now)[0]).toMatchObject({
      key: "fate",
      entry: hades,
    });
    for (const fate of ["return", "finished", "dropped"])
      expect(
        keys(questions(left, answered("fate:h", fate, 2), now)),
      ).not.toContain("fate");
  });

  it("holds the player to a promise after a week, until it is kept", () => {
    const promise = (back: number) => answered("fate:h", "return", back);
    expect(followUps(left, promise(3), now)).toEqual([]);
    expect(keys(followUps(left, promise(8), now))).toEqual(["promise"]);
    const back = memory([session("h", 40, 90), session("h", 1, 60)]);
    expect(followUps(back, promise(8), now)).toEqual([]);
    expect(afterGame(hades, back, 0, promise(8))?.key).toBe("kept");
  });

  it("remembers being tired of a game, and only until it is played", () => {
    const diary = answered("tired:h", "yes", 5);
    expect(keys(followUps(memory([session("h", 5, 200)]), diary, now))).toEqual(
      ["rested"],
    );
    const again = memory([session("h", 5, 200), session("h", 2, 30)]);
    expect(followUps(again, diary, now)).toEqual([]);
  });

  it("tells of a game what it was told", () => {
    expect(
      keys(confided(hades, answered("fate:h", "finished", 9), now)),
    ).toEqual(["told-finished"]);
    expect(confided(hades, none, now)).toEqual([]);
  });
});

describe("the lynx's suggestions", () => {
  const usual = memory([
    session("h", 2, 120),
    session("h", 3, 120),
    session("c", 2, 25),
    session("c", 3, 25),
  ]);
  const pick = (minutes: number, more = {}, diary = none) =>
    suggest(usual, diary, { minutes, ...more }, now, () => 0);

  it("fits the time there is", () => {
    expect(pick(30).entry).toBe(celeste);
    expect(pick(0).entry).toBe(hades);
  });

  it("offers each game once, then gives up", () => {
    const tried = ["c", "n"];
    expect(pick(30, { tried }).entry).toBe(hades);
    const last = pick(30, { tried: [...tried, "h"] });
    expect(last).toMatchObject({ key: "out" });
    expect(last.replies).toBeUndefined();
  });

  it("leaves out what is over, or was not liked", () => {
    for (const [about, answer] of [
      ["fate:c", "finished"],
      ["fate:c", "dropped"],
      ["feel:c", "disliked"],
    ])
      expect(pick(30, {}, answered(about, answer, 9)).entry).not.toBe(celeste);
  });

  it("finds a game that fits in a download", () => {
    const job = (remainingSeconds: number) =>
      [
        { state: "DOWNLOADING", name: "Portal 2", remainingSeconds },
      ] as DownloadJob[];
    expect(whileWaiting(job(40 * 60), usual)?.entry).toBe(celeste);
    expect(whileWaiting(job(5 * 60), usual)).toBeUndefined();
    expect(whileWaiting([], usual)).toBeUndefined();
  });
});

describe("what the lynx counts", () => {
  it("counts days in a row up to last night", () => {
    const row = [1, 2, 3, 5].map((back) => session("h", back, 60));
    expect(streak(row, now)).toBe(3);
    expect(streak([session("h", 2, 60)], now)).toBe(0);
  });

  it("knows the game of a day of the week", () => {
    const weeks = (list: number[]) =>
      keys(openings(memory(list.map((w) => session("h", w * 7, 60))), now));
    expect(weeks([1, 2, 4])).toContain("habit");
    expect(weeks([1, 2])).not.toContain("habit");
  });

  it("marks round hours when they are crossed, not after", () => {
    const close = game("h", "Hades", 9.5);
    const after = (entry: LibraryGame) =>
      afterGame(entry, memory([session("h", 1, 60), session("h", 0, 60)]))?.key;
    expect(after(close)).toBe("mark");
    expect(after(hades)).not.toBe("mark");
  });

  it("compares a friend's last time with the player's own record", () => {
    const friends = [
      {
        id: "f",
        name: "Ana",
        online: false,
        played: [
          { title: "hades", seconds: 7200 },
          { title: "Outro", seconds: 7200 },
        ],
      },
    ];
    const lines = rivals(memory([session("h", 2, 90)], { friends }));
    expect(keys(lines)).toEqual(["rival"]);
    expect(lines[0].text).toContain("1h 30min");
    expect(rivals(memory([], { friends }))).toEqual([]);
  });

  it("only says how many wait when they are many", () => {
    expect(arrived(fresh, memory([])).text).not.toMatch(/\d/);
  });

  it("has no fixed order, and leaves what it said last alone", () => {
    const lines = [
      { key: "week" },
      { key: "small" },
      { key: "undecided" },
      ...[hades, celeste, fresh].map((entry) => ({ key: "last", entry })),
    ];
    const talk = () => {
      const diary = { ...none, heard: {} as Diary["heard"] };
      return Array.from({ length: 60 }, (_, index) => {
        const next = choose(lines, diary)!;
        diary.heard[nameOf(next)] = now.getTime() + index;
        return next;
      });
    };
    const said = talk();
    for (let i = 2; i < said.length; i++) {
      expect(said[i].key).not.toBe(said[i - 1].key);
      expect(said[i].key).not.toBe(said[i - 2].key);
    }
    expect(new Set(said.map(nameOf)).size).toBe(lines.length);
    expect(talk().map(nameOf)).not.toEqual(said.map(nameOf));
    expect(choose([], none)).toBeUndefined();
    const only = { ...none, heard: { "week:": 5 } };
    expect(choose([{ key: "week" }], only)?.key).toBe("week");
  });

  it("does not repeat itself too soon", () => {
    const line = { key: "week" };
    const diary = { ...none, heard: { "week:": now.getTime() } };
    const later = (days: number) => now.getTime() + days * 86_400_000;
    expect(stale(diary, line, later(2))).toBe(true);
    expect(stale(diary, line, later(7))).toBe(false);
    expect(stale(none, line, later(0))).toBe(false);
  });
});
