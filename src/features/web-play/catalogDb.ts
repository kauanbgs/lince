// The game catalog of the web build: the consoles that run in a browser, from
// files made by scripts/build-web-catalog.mjs. It answers the same commands
// the app's catalog does (src-tauri/src/metadata/mod.rs), with the same order
// and the same matching, so the app's pages work on it unchanged.
import { t } from "../../i18n";
import type { GameMetadata } from "../../types";
import { MOBILE_PLATFORMS } from "./webSources";

const IMAGES = "https://images.launchbox-app.com/";
const PAGE_SIZE = 24;

/** id, title, year, cover, genres, players, co-op, rating, ratings,
 * homebrew, other names. Defaults at the end are left out. */
type Row = [
  id: number,
  title: string,
  year: number,
  cover: string | 0,
  genres?: number[],
  players?: number,
  coop?: number,
  rating?: number,
  count?: number,
  homebrew?: number,
  names?: string[],
];
interface Index {
  updated: string;
  part: number;
  genres: string[];
  games: Record<string, number>;
}
interface Details {
  about?: string;
  by?: string;
  from?: string;
  art?: string;
  shots?: string[];
  video?: string;
}
interface Game {
  id: number;
  platform: string;
  title: string;
  year: number;
  cover?: string;
  genres: number[];
  players: number;
  coop: boolean;
  rating: number;
  count: number;
  homebrew: boolean;
  /** Names to compare, the title's first. */
  names: string[];
  /** Its place in the console's list, which says the file of its details. */
  at: number;
}

/** Same as `normalize` in the app: no region tags, accents, case, leading or
 * trailing "The", or punctuation. */
export function normalize(name: string): string {
  let depth = 0;
  let text = "";
  for (const c of name) {
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    else if (!depth) text += c;
  }
  text = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const words = text.split(/[^a-z0-9]+/).filter(Boolean);
  if (words[0] === "the") words.shift();
  // "Legend of Zelda, The - A Link to the Past"
  const article = text.indexOf(", the");
  if (article >= 0) {
    const before = text
      .slice(0, article)
      .split(/[^a-z0-9]+/)
      .filter(Boolean).length;
    if (words[before] === "the") words.splice(before, 1);
  }
  return words.join(" ");
}

/** Reads a file once; a failure is tried again the next time. */
const files = new Map<string, Promise<unknown>>();
function read<T>(name: string, version?: string): Promise<T> {
  let file = files.get(name);
  if (!file) {
    const url = new URL(
      `${import.meta.env.BASE_URL}play/catalog/${name}.json`,
      location.href,
    );
    if (version) url.searchParams.set("v", version);
    file = fetch(url, { cache: version ? "default" : "no-cache" }).then(
      (response) => {
        if (!response.ok)
          throw new Error(t("Não foi possível carregar o catálogo."));
        return response.json();
      },
    );
    files.set(name, file);
    file.catch(() => files.delete(name));
  }
  return file as Promise<T>;
}
const index = () => read<Index>("index");

const consoles = new Map<string, Promise<Game[]>>();
function gamesOf(platform: string): Promise<Game[]> {
  let games = consoles.get(platform);
  if (!games) {
    games = index()
      .then(({ updated }) => read<Row[]>(platform, updated))
      .then((rows) =>
        rows.map(
          (
            [
              id,
              title,
              year,
              cover,
              genres = [],
              players = 0,
              coop = 0,
              rating = 0,
              count = 0,
              homebrew = 0,
              names = [],
            ],
            at,
          ) => ({
            id,
            platform,
            title,
            year,
            cover: cover || undefined,
            genres,
            players,
            coop: coop === 1,
            rating,
            count,
            homebrew: homebrew === 1,
            names: [title, ...names].map(normalize),
            at,
          }),
        ),
      );
    consoles.set(platform, games);
    games.catch(() => consoles.delete(platform));
  }
  return games;
}
const gamesIn = async (platform = "all") =>
  platform === "all" || platform === "consoles"
    ? (await Promise.all(MOBILE_PLATFORMS.map(gamesOf))).flat()
    : MOBILE_PLATFORMS.includes(platform)
      ? gamesOf(platform)
      : [];

const numberOf = (id: string) => Number(/^lb-(\d+)/.exec(id)?.[1]);
async function byId(id: number): Promise<Game | undefined> {
  return (await gamesIn()).find((game) => game.id === id);
}

const image = (file?: string) => (file ? IMAGES + file : undefined);

async function metadata(game: Game, details?: Details): Promise<GameMetadata> {
  const { genres: known, updated } = await index();
  const art = details
    ? undefined
    : (
        await read<Record<string, [string, string]>>("art", updated).catch(
          () => undefined,
        )
      )?.[game.id];
  const genres = game.genres.map((genre) => known[genre]);
  return {
    id: `lb-${game.id}`,
    externalId: game.id,
    metadataProvider: "launchbox",
    title: game.title,
    platformId: game.platform,
    platformIds: [game.platform],
    year: game.year,
    developer: details?.by ?? art?.[1] ?? "",
    publisher: details?.from,
    description: details?.about ?? "",
    genre: genres.join(" · "),
    genres,
    artwork: "neutral",
    color: "#cced94",
    coverUrl: image(game.cover),
    backgroundUrl: image(details?.art ?? details?.shots?.[0] ?? art?.[0]),
    screenshots: details?.shots?.map((file) => IMAGES + file),
    sourceUrl: `https://gamesdb.launchbox-app.com/games/details/${game.id}`,
    rating: game.count ? Math.round(game.rating * 20) : undefined,
    ratingCount: game.count,
    maxPlayers: game.players || undefined,
    trailers: details?.video
      ? [{ id: details.video, name: "Trailer" }]
      : undefined,
  } as GameMetadata;
}

/** The names of a console's games, each leading to the one it means most. */
const names = new Map<string, Promise<Map<string, Game>>>();
function namesOf(platform: string) {
  let found = names.get(platform);
  if (!found) {
    found = gamesOf(platform).then((games) => {
      const map = new Map<string, Game>();
      // Games come best known first. Titles win over other names, and games
      // that were sold win over homemade ones.
      for (const homebrew of [false, true])
        for (const title of [true, false])
          for (const game of games)
            if (game.homebrew === homebrew)
              for (const name of title
                ? game.names.slice(0, 1)
                : game.names.slice(1))
                if (name && !map.has(name)) map.set(name, game);
      return map;
    });
    names.set(platform, found);
    found.catch(() => names.delete(platform));
  }
  return found;
}

/** The catalog's game for a title on a console. */
export async function findGame(
  platform: string,
  title: string,
): Promise<GameMetadata | undefined> {
  if (!MOBILE_PLATFORMS.includes(platform)) return undefined;
  const game = (await namesOf(platform)).get(normalize(title));
  return game && metadata(game);
}
interface Found {
  id: number;
  title: string;
  coverUrl?: string;
}
/** Just its number, title and cover, for a long list. */
export async function findGames(
  games: { key: string; platformId: string; title: string }[],
): Promise<Map<string, Found>> {
  const found = new Map<string, Found>();
  for (const platform of new Set(games.map((x) => x.platformId))) {
    const known = await namesOf(platform);
    for (const { key, platformId, title } of games) {
      if (platformId !== platform) continue;
      const game = known.get(normalize(title));
      if (game)
        found.set(key, {
          id: game.id,
          title: game.title,
          coverUrl: image(game.cover),
        });
    }
  }
  return found;
}

/** How well the names answer a search: 0 exact, 1 starts, 2 contains. */
function rank(game: Game, query: string, wordStart = false): number {
  let best = 3;
  for (const name of game.names)
    best = Math.min(
      best,
      name === query
        ? 0
        : name.startsWith(query)
          ? 1
          : name.includes(wordStart ? ` ${query}` : query)
            ? 2
            : 3,
    );
  return best;
}
const search = (games: Game[], query: string, wordStart = false) =>
  games
    .map((game) => ({ game, rank: rank(game, query, wordStart) }))
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank || b.game.count - a.game.count)
    .map((x) => x.game);

/** Pulled towards 3.5 of 5 by 30 votes, so a handful of perfect scores
 * doesn't put an unknown game above a widely loved one. */
const score = (x: Game) => (x.rating * x.count + 105) / (x.count + 30);
const popular = (a: Game, b: Game) => b.count - a.count || b.rating - a.rating;
const SORTS: Record<string, (a: Game, b: Game) => number> = {
  popular,
  recent: popular,
  rating: (a, b) => score(b) - score(a) || b.count - a.count,
  title: (a, b) => a.title.localeCompare(b.title, "en"),
  newest: (a, b) => b.year - a.year || b.count - a.count,
  oldest: (a, b) => (a.year || 9999) - (b.year || 9999) || b.count - a.count,
};
const PLAYERS: Record<string, (game: Game) => boolean> = {
  multi: (x) => x.players > 1,
  coop: (x) => x.coop,
  party: (x) => x.players >= 3,
};

interface Browse {
  query?: string;
  platform?: string;
  page?: number;
  genreId?: number | null;
  sort?: string;
  players?: string | null;
}
async function browse(args: Browse) {
  const { platform, page = 1, genreId, sort = "popular", players } = args;
  const query = normalize(args.query ?? "");
  const thisYear = new Date().getFullYear();
  let games = (await gamesIn(platform)).filter(
    (x) =>
      (!genreId || x.genres.includes(genreId - 1)) &&
      (!players || PLAYERS[players]?.(x)),
  );
  if (query) games = search(games, query);
  else
    games = games
      .filter(
        (x) =>
          // Browsing shows only games with box art; a search finds the rest.
          x.cover &&
          (sort !== "rating" || x.count >= 5) &&
          (sort !== "recent" || x.year >= thisYear - 1) &&
          (sort !== "newest" || x.year <= thisYear),
      )
      .sort(SORTS[sort] ?? popular);
  const start = (page - 1) * PAGE_SIZE;
  return {
    games: await Promise.all(
      games.slice(start, start + PAGE_SIZE).map((x) => metadata(x)),
    ),
    hasNext: games.length > start + PAGE_SIZE,
    page,
  };
}

async function details(id: number): Promise<GameMetadata> {
  const game = await byId(id);
  if (!game) throw new Error(t("Este jogo não está no catálogo."));
  const { part, updated } = await index();
  const all = await read<Record<string, Details>>(
    `${game.platform}-${Math.floor(game.at / part)}`,
    updated,
  );
  return metadata(game, all[id] ?? {});
}

type Args = Record<string, unknown>;
const commands: Record<string, (args: Args) => unknown> = {
  catalog_status: async () => {
    try {
      const { games } = await index();
      return {
        state: "ready",
        progress: 100,
        games: Object.values(games).reduce((a, b) => a + b, 0),
      };
    } catch (error) {
      return {
        state: "failed",
        progress: 0,
        games: 0,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  },
  catalog_refresh: () => undefined,
  catalog_genres: async () =>
    (await index()).genres.map((name, i) => ({ id: i + 1, name })),
  catalog_browse: (args) => browse(args as Browse),
  catalog_game: ({ id }) => details(id as number),
  catalog_match: ({ platform, name }) =>
    findGame(
      platform as string,
      (name as string).replace(/\.[a-z][a-z0-9]{1,2}$/i, ""),
    ).then((game) => game ?? null),
  catalog_suggest: async ({ query }) => {
    const text = normalize(query as string);
    return text
      ? search(await gamesIn(), text, true)
          .slice(0, 8)
          .map((x) => ({
            id: `lb-${x.id}`,
            platformId: x.platform,
            title: x.title,
            year: x.year || null,
            coverUrl: image(x.cover) ?? null,
          }))
      : [];
  },
  catalog_players: async ({ games }) => {
    const found: Record<string, unknown> = {};
    for (const x of games as {
      id: string;
      title: string;
      platform: string;
    }[]) {
      const id = numberOf(x.id);
      const game = id
        ? await byId(id)
        : MOBILE_PLATFORMS.includes(x.platform)
          ? (await namesOf(x.platform)).get(normalize(x.title))
          : undefined;
      if (game)
        found[x.id] = {
          maxPlayers: game.players || null,
          cooperative: game.coop,
        };
    }
    return found;
  },
};

export async function catalogCommand(command: string, args: Args = {}) {
  const run = commands[command];
  if (!run) throw new Error(`${command} does not exist on the web.`);
  return run(args);
}
