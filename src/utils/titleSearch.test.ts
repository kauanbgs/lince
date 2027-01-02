import { describe, expect, it } from "vitest";
import { filterByTitle, findByName, matchedParts } from "./titleSearch";

const titles = [
  "Super Mario 64",
  "Grand Theft Auto V",
  "Spider-Man 2",
  "Assassin's Creed II",
  "Crash Bandicoot",
  "The Legend of Zelda: Ocarina of Time",
  "Minecraft",
  "Resident Evil 4",
  "Resident Evil",
  "Red Dead Redemption 2",
  "Pokémon Emerald",
  "ゼルダの伝説",
];
const filter = (query: string) => filterByTitle(titles, query, (x) => x);

describe("title search", () => {
  it.each([
    ["64 mario", "Super Mario 64"],
    ["gta 5", "Grand Theft Auto V"],
    ["spiderman", "Spider-Man 2"],
    ["assassins creed 2", "Assassin's Creed II"],
    ["crash bandicot", "Crash Bandicoot"],
    ["zelda ocarina", "The Legend of Zelda: Ocarina of Time"],
    ["craft", "Minecraft"],
    ["mine craft", "Minecraft"],
    ["re4", "Resident Evil 4"],
    ["red dead 2", "Red Dead Redemption 2"],
    ["pokemon", "Pokémon Emerald"],
    ["ゼルダ", "ゼルダの伝説"],
  ])("finds %s", (query, title) => {
    expect(filter(query)).toEqual([title]);
  });
  it("keeps the order of the list, and all of it without a search", () => {
    expect(filter("resident")).toEqual(["Resident Evil 4", "Resident Evil"]);
    expect(filter("  ")).toEqual(titles);
    expect(filter("qwerty")).toEqual([]);
    // A word is no number, so it is not a zero either.
    expect(filterByTitle(["Ninja Five-0"], "zelda", (x) => x)).toEqual([]);
    // Only marks: nothing to look for.
    expect(filter("!?")).toEqual([]);
  });
  it("puts the closest and best known first", () => {
    const games: [string, number][] = [
      ["super sonic racing", 900],
      ["sonic spinball", 10],
      ["sonic", 0],
    ];
    expect(
      findByName(games, "sonic", (x) => [x[0]], { votes: (x) => x[1] }),
    ).toEqual([games[2], games[1], games[0]]);
  });
  it("marks each word found", () => {
    const marked = (title: string, query: string) =>
      matchedParts(title, query).map(([from, to]) => title.slice(from, to));
    expect(marked("Pokémon Emerald", "pokem em")).toEqual(["Pokém", "Em"]);
    expect(marked("God of War II", "god war 2")).toEqual(["God", "War", "II"]);
    expect(marked("Minecraft", "doom")).toEqual([]);
  });
});
