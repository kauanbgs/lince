// Games that only come by torrent. A browser can't talk to ordinary torrent
// peers, so the player's torrent app downloads them: Lince opens the magnet
// there, watches the folder the player picked, and takes the game into the
// library once its file is complete. Watching needs the File System Access
// API (Chrome and Edge on a computer); elsewhere the player picks the file.
import { useSyncExternalStore } from "react";
import { failed, readNotice } from "../../utils/notice";
import { plain } from "./mobile/catalog";
import { addSourceFile } from "./mobile/files";
import {
  deleteWaiting,
  getFolder,
  listWaiting,
  putFolder,
  putWaiting,
  type Waiting,
} from "./romStore";
import {
  consoleOfFile,
  readMagnet,
  splitTitle,
  type SourceGame,
} from "./webSources";

/** TypeScript's DOM types don't have these yet. */
type Folder = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemDirectoryHandle | FileSystemFileHandle>;
  queryPermission(mode: { mode: "read" }): Promise<PermissionState>;
  requestPermission(mode: { mode: "read" }): Promise<PermissionState>;
};
type PickerWindow = Window & {
  showDirectoryPicker?: (options: {
    id: string;
    mode: "read";
    startIn: "downloads";
  }) => Promise<Folder>;
};

export const canWatch = () => "showDirectoryPicker" in window;

export interface Magnets {
  waiting: Waiting[];
  /** The chosen folder's name. */
  folder?: string;
  /** Whether the browser wants the player to allow the folder again. */
  locked: boolean;
  /** What is happening to a waiting game: its file was seen and is still
   * growing, or it couldn't be used. */
  seen: Record<string, { state: "arriving" } | { state: "bad"; why: string }>;
}

let now: Magnets = { waiting: [], locked: false, seen: {} };
let handle: Folder | undefined;
const listeners = new Set<() => void>();
const change = (next: Partial<Magnets>) => {
  now = { ...now, ...next };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useMagnets = () => useSyncExternalStore(subscribe, () => now);

let loaded: Promise<void> | undefined;
const load = () =>
  (loaded ??= (async () => {
    const waiting = await listWaiting().catch(() => []);
    if (canWatch())
      handle = (await getFolder().catch(() => undefined)) as Folder | undefined;
    change({ waiting, folder: handle?.name });
  })());

/** Notes that the torrent app has this game, so its file is looked for. */
export async function expectGame(game: SourceGame, magnet: string) {
  const entry: Waiting = {
    id: game.id,
    game,
    magnet,
    since: new Date().toISOString(),
  };
  change({ waiting: [...now.waiting.filter((x) => x.id !== game.id), entry] });
  await putWaiting(entry);
}

export async function forgetGame(id: string) {
  const seen = { ...now.seen };
  delete seen[id];
  change({ waiting: now.waiting.filter((x) => x.id !== id), seen });
  await deleteWaiting(id);
}

/** Asks for the torrent app's folder. False when the player gave up. */
export async function chooseFolder(): Promise<boolean> {
  try {
    handle = await (window as PickerWindow).showDirectoryPicker!({
      id: "torrents",
      mode: "read",
      startIn: "downloads",
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") return false;
    throw error;
  }
  change({ folder: handle.name, locked: false });
  files.clear();
  await putFolder(handle);
  return true;
}

/** Only works from a click: the browser asks the player. */
export async function unlockFolder() {
  const answer = await handle?.requestPermission({ mode: "read" });
  change({ locked: answer !== "granted" });
}

// ---------- Finding the file ----------

export interface Found {
  /** Folders and name, from the chosen folder. */
  path: string[];
  size: number;
}

/** What torrent apps and browsers add to a file they haven't finished. */
const UNFINISHED = /\.(!qb|!ut|bc!|part|partial|aria2|crdownload|download)$/i;
const ARCHIVE = /\.(zip|7z|rar)$/i;
const stem = (name: string) =>
  plain(
    splitTitle(name.replace(ARCHIVE, "").replace(/\.[a-z0-9]{2,4}$/i, ""))
      .title,
  );

/** How well a file answers to a waiting game; 0 is not at all. */
export function matchScore(
  { game, magnet }: Pick<Waiting, "game" | "magnet">,
  { path, size }: Found,
): number {
  const name = path[path.length - 1];
  const platform = consoleOfFile(name, size);
  const disc = game.platformId === "psx" && /\.(iso|img)$/i.test(name);
  if (platform !== game.platformId && !ARCHIVE.test(name) && !disc) return 0;
  const torrent = plain(readMagnet(magnet)?.name ?? "");
  const title = plain(game.title);
  let score = 0;
  // The torrent's name is the name of its file, or of its folder.
  if (
    torrent &&
    path.some(
      (part) =>
        plain(part) === torrent ||
        plain(part.replace(/\.[a-z0-9]{2,4}$/i, "")) === torrent,
    )
  )
    score += 4;
  if (path.some((part) => stem(part) === title)) score += 2;
  if (!score) return 0;
  if (stem(name) === title) score += 1;
  if (game.details && plain(splitTitle(name).details) === plain(game.details))
    score += 1;
  return score;
}

/** The best file for a waiting game: of equals, the biggest. */
export function bestMatch<T extends Found>(
  waiting: Pick<Waiting, "game" | "magnet">,
  found: T[],
): T | undefined {
  let best: { file: T; score: number } | undefined;
  for (const file of found) {
    const score = matchScore(waiting, file);
    if (
      score &&
      (!best ||
        score > best.score ||
        (score === best.score && file.size > best.file.size))
    )
      best = { file, score };
  }
  return best?.file;
}

const BLOCK = 4096;
/** Whether the file has a stretch of nothing where a torrent app may still
 * have to write: it creates the file whole and fills it out of order. */
export async function hasHole(file: Blob): Promise<boolean> {
  const part = 4 * 1024 * 1024;
  for (let at = 0; at < file.size; at += part) {
    const data = await file.slice(at, at + part).arrayBuffer();
    const words = new Uint32Array(data, 0, data.byteLength >> 2);
    for (let i = 0; i + BLOCK / 4 <= words.length; i += BLOCK / 4) {
      let j = i;
      while (j < i + BLOCK / 4 && words[j] === 0) j++;
      if (j === i + BLOCK / 4) return true;
    }
  }
  return false;
}

/** Nothing written for this long: the download is probably over. */
const QUIET = 15_000;
/** With a hole in it, it takes longer to believe: some games do have them. */
const QUIET_HOLE = 10 * 60_000;
/** Compressed files never have one, so there it means unfinished. */
const SOLID = /\.(zip|7z|rar|chd|pbp)$/i;
const DEPTH = 4;
const MOST_FILES = 20_000;
const EVERY = 5_000;

type Local = Found & { handle: FileSystemFileHandle };
/** What is known of each file, so nothing is read twice. */
const files = new Map<
  string,
  { stamp: string; hole?: boolean; bad?: boolean }
>();

async function walk(
  folder: Folder,
  found: Local[],
  partial: string[][],
  path: string[] = [],
) {
  for await (const entry of folder.values()) {
    if (found.length + partial.length >= MOST_FILES) return;
    if (entry.name.startsWith(".")) continue;
    const here = [...path, entry.name];
    if (entry.kind === "directory") {
      if (here.length < DEPTH)
        await walk(entry as Folder, found, partial, here).catch(() => {});
    } else if (UNFINISHED.test(entry.name)) partial.push(here);
    else if (
      consoleOfFile(entry.name, 1) ||
      /\.(zip|7z|rar|iso|img)$/i.test(entry.name)
    )
      found.push({
        path: here,
        size: 0,
        handle: entry as FileSystemFileHandle,
      });
  }
}

/** Looks once for every waiting game. Returns the ones that came in. */
async function look(): Promise<Waiting[]> {
  if (!handle || !now.waiting.length) return [];
  if ((await handle.queryPermission({ mode: "read" })) !== "granted") {
    if (!now.locked) change({ locked: true });
    return [];
  }
  if (now.locked) change({ locked: false });
  const found: Local[] = [];
  const partial: string[][] = [];
  await walk(handle, found, partial);
  // A .bin is a CD or a cartridge by its size, which costs opening it.
  for (const file of found)
    if (/\.bin$/i.test(file.path[file.path.length - 1]))
      file.size = (await file.handle.getFile().catch(() => null))?.size ?? 0;

  const arrived: Waiting[] = [];
  const seen: Magnets["seen"] = {};
  for (const waiting of now.waiting) {
    const usable = found.filter((x) => !files.get(x.path.join("/"))?.bad);
    const match = bestMatch(waiting, usable);
    if (!match) {
      const growing = partial.some((path) =>
        matchScore(waiting, {
          path: [
            ...path.slice(0, -1),
            path[path.length - 1].replace(UNFINISHED, ""),
          ],
          size: Number.MAX_SAFE_INTEGER,
        }),
      );
      if (growing) seen[waiting.id] = { state: "arriving" };
      else if (now.seen[waiting.id]?.state === "bad")
        seen[waiting.id] = now.seen[waiting.id];
      continue;
    }
    const key = match.path.join("/");
    const name = match.path[match.path.length - 1];
    try {
      const file = await match.handle.getFile();
      const stamp = `${file.size}|${file.lastModified}`;
      const known = files.get(key);
      seen[waiting.id] = { state: "arriving" };
      if (known?.stamp !== stamp) {
        // New or still changing: the next look compares again.
        files.set(key, { stamp });
        continue;
      }
      const quiet = Date.now() - file.lastModified;
      if (!file.size || quiet < QUIET) continue;
      known.hole ??= await hasHole(file);
      if (known.hole && (SOLID.test(name) || quiet < QUIET_HOLE)) continue;
      try {
        await addSourceFile(waiting.game, file, name, true);
      } catch (error) {
        known.bad = true;
        seen[waiting.id] = {
          state: "bad",
          why: readNotice(failed(error)).text,
        };
        continue;
      }
      delete seen[waiting.id];
      arrived.push(waiting);
    } catch {
      // Being moved or written right now: the next look tries again.
    }
  }
  for (const { id } of arrived) await forgetGame(id);
  if (JSON.stringify(seen) !== JSON.stringify(now.seen)) change({ seen });
  return arrived;
}

/** Keeps looking while it is on; calls back with each game that came in. */
export function watchFolder(onArrived: (games: Waiting[]) => void) {
  let on = true;
  let timer: ReturnType<typeof setTimeout>;
  const turn = async () => {
    await load();
    const arrived = await look().catch(() => []);
    if (arrived.length) onArrived(arrived);
    if (on) timer = setTimeout(() => void turn(), EVERY);
  };
  void turn();
  return () => {
    on = false;
    clearTimeout(timer);
  };
}
