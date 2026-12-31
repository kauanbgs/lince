import type { GameScope, Platform } from "../types";
export const platforms: Platform[] = [
  {
    // A Windows program; its header tells it from a DOS one.
    id: "pc",
    name: "PC",
    shortName: "PC",
    extensions: ["exe"],
  },
  {
    id: "nes",
    name: "Nintendo Entertainment System",
    shortName: "NES",
    manufacturer: "Nintendo",
    extensions: ["nes"],
  },
  {
    id: "snes",
    name: "Super Nintendo",
    shortName: "SNES",
    manufacturer: "Nintendo",
    extensions: ["sfc", "smc"],
  },
  {
    id: "n64",
    name: "Nintendo 64",
    shortName: "N64",
    manufacturer: "Nintendo",
    extensions: ["z64", "n64", "v64"],
  },
  {
    id: "gb",
    name: "Game Boy",
    shortName: "GB",
    manufacturer: "Nintendo",
    extensions: ["gb"],
  },
  {
    id: "gbc",
    name: "Game Boy Color",
    shortName: "GBC",
    manufacturer: "Nintendo",
    extensions: ["gbc"],
  },
  {
    id: "gba",
    name: "Game Boy Advance",
    shortName: "GBA",
    manufacturer: "Nintendo",
    extensions: ["gba"],
  },
  {
    id: "nds",
    name: "Nintendo DS",
    shortName: "NDS",
    manufacturer: "Nintendo",
    extensions: ["nds"],
  },
  {
    id: "sms",
    name: "Master System",
    shortName: "SMS",
    manufacturer: "Sega",
    extensions: ["sms"],
  },
  {
    id: "genesis",
    name: "Mega Drive / Genesis",
    shortName: "GEN",
    manufacturer: "Sega",
    extensions: ["md", "gen", "bin"],
  },
  {
    id: "gg",
    name: "Game Gear",
    shortName: "GG",
    manufacturer: "Sega",
    extensions: ["gg"],
  },
  {
    id: "psx",
    name: "PlayStation",
    shortName: "PS1",
    manufacturer: "Sony",
    extensions: ["cue", "chd", "pbp", "bin"],
    biosRequired: true,
  },
  {
    id: "psp",
    name: "PlayStation Portable",
    shortName: "PSP",
    manufacturer: "Sony",
    extensions: ["iso", "cso", "pbp"],
  },
  {
    id: "ps2",
    name: "PlayStation 2",
    shortName: "PS2",
    manufacturer: "Sony",
    extensions: ["iso", "chd"],
    biosRequired: true,
  },
  {
    id: "ps3",
    name: "PlayStation 3",
    shortName: "PS3",
    manufacturer: "Sony",
    // Games are found by content: a disc folder's EBOOT.BIN or a PS3 disc image.
    extensions: [],
  },
  {
    id: "switch",
    name: "Nintendo Switch",
    shortName: "NSW",
    manufacturer: "Nintendo",
    extensions: ["nsp", "xci", "nsz", "xcz"],
  },
  { id: "arcade", name: "Arcade", shortName: "ARC", extensions: ["zip"] },
  {
    id: "dos",
    name: "DOS",
    shortName: "DOS",
    extensions: ["exe", "com", "conf"],
  },
];
/** Runs as a program of its own: no emulator, states, patches or netplay. */
export const isNative = (platformId: string) => platformId === "pc";
/** The app keeps PC games and console games in two separate spaces. */
export type Space = "pc" | "consoles";
export const spaceOf = (platformId: string): Space =>
  isNative(platformId) ? "pc" : "consoles";
/** The spaces a choice of games leaves in the catalog. */
export const spacesOf = (scope: GameScope): Space[] =>
  scope === "all" ? ["pc", "consoles"] : [scope === "pc" ? "pc" : "consoles"];
/** Whether the catalog shows a platform. The Switch still gets new games, so
 * it is not a classic. */
export const inScope = (scope: GameScope, platformId: string) =>
  scope === "all" ||
  (scope === "pc"
    ? isNative(platformId)
    : !isNative(platformId) && platformId !== "switch");
const SPACE_KEY = "lince-space";
/** The space the player was last in, on any screen. */
export const lastSpace = (spaces: Space[]): Space =>
  spaces.find((space) => space === localStorage.getItem(SPACE_KEY)) ??
  spaces[0];
export const rememberSpace = (space: Space) =>
  localStorage.setItem(SPACE_KEY, space);
export const consolePlatforms = platforms.filter((p) => !isNative(p.id));
/** Whether a platform passes a filter: "all", "consoles" or a platform id. */
export const matchesPlatform = (filter: string, platformId: string) =>
  filter === "all" ||
  filter === platformId ||
  (filter === "consoles" && !isNative(platformId));
/** Width over height of each system's box; the rest came upright, like a DVD
 * case. Covers keep the shape the game was sold in. */
const boxes: Record<string, number> = {
  snes: 1.37,
  n64: 1.37,
  gb: 1,
  gbc: 1,
  gba: 1,
  nds: 1.12,
  psx: 1,
  psp: 0.58,
  ps3: 0.87,
  switch: 0.62,
  dos: 0.8,
};
export const boxRatio = (platformId: string) => boxes[platformId] ?? 0.71;
/** Whether a list has boxes of more than one shape. */
export const mixesSystems = (games: { platformId: string }[]) =>
  new Set(games.map((x) => boxRatio(x.platformId))).size > 1;
export const platformById = (id: string) => platforms.find((p) => p.id === id);
export const detectPlatforms = (filename: string): string[] =>
  platforms
    .filter((p) =>
      p.extensions.includes(filename.split(".").pop()?.toLowerCase() ?? ""),
    )
    .map((p) => p.id);
