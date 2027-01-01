// What the phone can play, in one list: the open-licensed games of the site
// and the games of the player's sources, one tile per game.
import type { LibraryGame } from "../../../types";
import { isOnDevice, webCovers } from "../library";
import { runsOnPhone, type SourceGame, type WebSource } from "../webSources";
import { coversFor } from "./files";

export interface Tile {
  key: string;
  title: string;
  platformId: string;
  covers: string[];
  /** Screenshots fill the tile; box art is shown whole. */
  screenshot: boolean;
  /** A game that can be played now. */
  entry?: LibraryGame;
  /** The releases of a source's game, best one first. */
  versions?: SourceGame[];
}

/** A title without accents, case and punctuation, to compare. */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u9fff]+/g, " ")
    .trim();

export const entryTile = (entry: LibraryGame): Tile => ({
  key: entry.item.id,
  title: entry.game.title,
  platformId: entry.game.platformId,
  covers: entry.item.id.startsWith("web:")
    ? entry.game.coverUrl
      ? [entry.game.coverUrl]
      : []
    : webCovers(entry.item.id),
  screenshot: entry.item.id.startsWith("web:"),
  entry,
});

/** Releases that are not the finished game come last. */
const UNFINISHED = /\b(beta|proto|prototype|demo|sample|hack|pirate|unl)\b/i;
const REGIONS = [/bra[sz]il/i, /usa/i, /world/i, /europe/i, /japan/i];
export function versionRank({ details }: SourceGame): number {
  const region = REGIONS.findIndex((name) => name.test(details));
  return (
    (region < 0 ? REGIONS.length : region) +
    (UNFINISHED.test(details) ? 100 : 0)
  );
}

export function sourceTiles(sources: WebSource[]): Tile[] {
  const groups = new Map<string, SourceGame[]>();
  for (const source of sources)
    for (const game of source.games) {
      const key = `${game.platformId}:${plain(game.title) || game.title}`;
      const group = groups.get(key);
      if (!group) groups.set(key, [game]);
      else if (!group.some((x) => x.id === game.id)) group.push(game);
    }
  return [...groups]
    .map(([key, versions]): Tile => {
      versions.sort((a, b) => versionRank(a) - versionRank(b));
      const [best] = versions;
      return {
        key: `source:${key}`,
        title: best.title,
        platformId: best.platformId,
        covers: coversFor(best.platformId, best.title, best.details),
        screenshot: false,
        versions,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

/** The library entry of a source's game, once one of its releases is here. */
export const ownedEntry = (tile: Tile, library: LibraryGame[]) =>
  tile.versions &&
  library.find((x) =>
    tile.versions!.some((version) => x.item.id === `local:${version.id}`),
  );

/** Tiles whose title holds every word typed; the closest titles first. */
export function searchTiles(tiles: Tile[], query: string): Tile[] {
  const wanted = plain(query);
  if (!wanted) return tiles;
  const words = wanted.split(" ");
  const rank = (title: string) =>
    title === wanted ? 0 : title.startsWith(wanted) ? 1 : 2;
  return tiles
    .map((tile) => ({ tile, title: plain(tile.title) }))
    .filter(({ title }) => words.every((word) => title.includes(word)))
    .sort((a, b) => rank(a.title) - rank(b.title))
    .map(({ tile }) => tile);
}

/** The phone's library: games on the device, favourites and games played. */
export const inPhoneLibrary = (entry: LibraryGame) =>
  isOnDevice(entry) || entry.item.favorite || Boolean(entry.item.lastPlayedAt);

export const phoneGames = (library: LibraryGame[]) =>
  library.filter((x) => runsOnPhone(x.game.platformId));
