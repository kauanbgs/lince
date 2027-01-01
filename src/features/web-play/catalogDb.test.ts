import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogCommand, findGame, findGames, normalize } from "./catalogDb";

const files: Record<string, unknown> = {
  index: {
    updated: "2027-01-01",
    part: 2,
    genres: ["Action", "Puzzle"],
    games: { snes: 4, gb: 1 },
  },
  snes: [
    [1, "Alpha", 1994, "a.jpg", [0], 2, 1, 4.5, 900],
    [2, "The Alpha Quest", 1995, "b.jpg", [1], 1, 0, 5, 6, 0, ["Beta"]],
    [3, "Gamma Alpha", 1996, 0, [0], 4, 0, 4.9, 400],
    [4, "Beta", 1997, "d.jpg", [], 1, 0, 0, 0, 1],
  ],
  gb: [[9, "Alpha", 1990, "g.jpg", [1], 1, 0, 3, 50]],
  art: { 1: ["wide.jpg", "Studio"] },
  "snes-0": {
    2: { about: "A quest.", shots: ["s.png"], video: "abcdefghijk" },
  },
};
beforeEach(() => {
  vi.stubGlobal("location", { href: "https://lince.test/play/" });
  vi.stubGlobal("fetch", async (url: URL) => {
    const name = /catalog\/(.+)\.json/.exec(url.pathname)![1];
    return { ok: true, json: async () => files[name] ?? [] };
  });
});
const titles = async (args: object) =>
  (
    (await catalogCommand("catalog_browse", {
      platform: "consoles",
      ...args,
    })) as {
      games: { id: string }[];
    }
  ).games.map((x) => x.id);

describe("the web catalog", () => {
  it("compares names as the app does", () => {
    expect(normalize("Legend of Zelda, The - A Link to the Past (USA)")).toBe(
      "legend of zelda a link to the past",
    );
    expect(normalize("The Legend of Zelda: A Link to the Past")).toBe(
      "legend of zelda a link to the past",
    );
    expect(normalize("Pokémon [!]")).toBe("pokemon");
  });
  it("browses games with a cover, best known first", async () => {
    expect(await titles({})).toEqual(["lb-1", "lb-9", "lb-2", "lb-4"]);
    expect(await titles({ platform: "gb" })).toEqual(["lb-9"]);
    expect(await titles({ genreId: 2 })).toEqual(["lb-9", "lb-2"]);
    expect(await titles({ players: "coop" })).toEqual(["lb-1"]);
    // Six perfect votes don't beat nine hundred good ones.
    expect(await titles({ sort: "rating" })).toEqual(["lb-1", "lb-2", "lb-9"]);
  });
  it("searches every game, the closest names first", async () => {
    expect(await titles({ query: "alpha" })).toEqual([
      "lb-1",
      "lb-9",
      "lb-2",
      "lb-3",
    ]);
  });
  it("finds a console's own game, by title before other names", async () => {
    expect((await findGame("gb", "Alpha (Europe)"))?.id).toBe("lb-9");
    expect((await findGame("snes", "Alpha Quest, The"))?.id).toBe("lb-2");
    expect(await findGame("ps2", "Alpha")).toBeUndefined();
    const found = await findGames([
      { key: "x", platformId: "snes", title: "Gamma Alpha" },
      { key: "y", platformId: "snes", title: "Nothing" },
    ]);
    expect([...found]).toEqual([
      ["x", { id: 3, title: "Gamma Alpha", coverUrl: undefined }],
    ]);
  });
  it("reads a game's details from its part", async () => {
    expect(await catalogCommand("catalog_game", { id: 2 })).toMatchObject({
      title: "The Alpha Quest",
      description: "A quest.",
      genres: ["Puzzle"],
      trailers: [{ id: "abcdefghijk" }],
      screenshots: ["https://images.launchbox-app.com/s.png"],
    });
  });
});
