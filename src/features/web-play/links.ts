// Which catalog game each game of the player's sources is, so the catalog
// shows what can be downloaded and a download gets its cover and details.
import type { GameMetadata } from "../../types";
import { findGames } from "./catalogDb";
import { sourceTiles, type Tile } from "./mobile/catalog";
import { listSources } from "./romStore";

export interface Links {
  offers: Tile[];
  /** The sources' games of a catalog game, by its number. */
  byGame: Map<number, Tile[]>;
  /** A catalog game's number, by the source game's key. */
  byTile: Map<string, number>;
}

let current: Promise<Links> | undefined;
/** After the sources change. */
export const forgetLinks = () => {
  current = undefined;
};
export function links(): Promise<Links> {
  current ??= link().catch((error) => {
    current = undefined;
    throw error;
  });
  return current;
}

async function link(): Promise<Links> {
  const tiles = sourceTiles(await listSources());
  // Without the catalog the sources still work, just not as well dressed.
  const found = await findGames(tiles).catch(
    (): Awaited<ReturnType<typeof findGames>> => new Map(),
  );
  const byGame = new Map<number, Tile[]>();
  const byTile = new Map<string, number>();
  const offers = tiles.map((tile) => {
    const game = found.get(tile.key);
    if (!game) return tile;
    const dressed = {
      ...tile,
      title: game.title,
      covers: game.coverUrl ? [game.coverUrl, ...tile.covers] : tile.covers,
    };
    byTile.set(tile.key, game.id);
    byGame.set(game.id, [...(byGame.get(game.id) ?? []), dressed]);
    return dressed;
  });
  offers.sort((a, b) => a.title.localeCompare(b.title));
  return { offers, byGame, byTile };
}

/** The titles among these that the player's sources have. */
export async function availableTitles(games: GameMetadata[]) {
  const { byGame } = await links();
  return games
    .filter((x) => x.externalId !== undefined && byGame.has(x.externalId))
    .map((x) => x.title);
}
