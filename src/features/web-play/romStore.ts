// What the web build keeps in IndexedDB, on this device only: the ROMs the
// player opened or downloaded, where each game stopped, and the sources added
// on the phone. Nothing is uploaded anywhere.
import type { SourceGame, WebSource } from "./webSources";

export type StoredRom = {
  /** A list game's copy keeps its library id ("web:..."). */
  id: string;
  title: string;
  platformId: string;
  fileName: string;
  coverUrls: string[];
  addedAt: string;
  /** The same game in the catalog. */
  catalogId?: number;
  rom: Blob;
};

/** Where a game stopped. "auto" is written while playing, "manual" on ask. */
export type StoredState = {
  /** `${game id}|${slot}` */
  id: string;
  savedAt: string;
  state: Uint8Array;
  /** PNG of the screen at that moment. */
  shot?: Uint8Array;
};
export type StateSlot = "auto" | "manual";

const DB_NAME = "lince-web-play";
/** A game the player's torrent app is downloading. */
export type Waiting = {
  /** The source game's id. */
  id: string;
  game: SourceGame;
  magnet: string;
  since: string;
};
/** The folder the torrent app saves to, as the player picked it. */
type StoredFolder = { id: "torrents"; handle: FileSystemDirectoryHandle };

const STORES = {
  roms: "id",
  states: "id",
  sources: "id",
  waiting: "id",
  folders: "id",
} as const;
type StoreName = keyof typeof STORES;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 3);
    request.onupgradeneeded = () => {
      for (const [name, keyPath] of Object.entries(STORES))
        if (!request.result.objectStoreNames.contains(name))
          request.result.createObjectStore(name, { keyPath });
    };
    request.onsuccess = () => {
      // Another tab on a newer version must not wait for this one.
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(name, mode);
      const request = action(transaction.objectStore(name));
      // Only a finished transaction is really on disk.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const listRoms = () =>
  run<StoredRom[]>("roms", "readonly", (s) => s.getAll());
export const getRom = (id: string) =>
  run<StoredRom | undefined>("roms", "readonly", (s) => s.get(id));
export const saveRom = (rom: StoredRom) =>
  run("roms", "readwrite", (s) => s.put(rom));
export const deleteRom = (id: string) =>
  run("roms", "readwrite", (s) => s.delete(id));

export const getState = (gameId: string, slot: StateSlot) =>
  run<StoredState | undefined>("states", "readonly", (s) =>
    s.get(`${gameId}|${slot}`),
  );
export const saveState = (
  gameId: string,
  slot: StateSlot,
  state: Uint8Array,
  shot?: Uint8Array,
) =>
  run("states", "readwrite", (s) =>
    s.put({
      id: `${gameId}|${slot}`,
      savedAt: new Date().toISOString(),
      state,
      shot,
    } satisfies StoredState),
  );
export const deleteState = (gameId: string, slot: StateSlot) =>
  run("states", "readwrite", (s) => s.delete(`${gameId}|${slot}`));

export const listSources = () =>
  run<WebSource[]>("sources", "readonly", (s) => s.getAll());
export const putSource = (source: WebSource) =>
  run("sources", "readwrite", (s) => s.put(source));
export const deleteSource = (id: string) =>
  run("sources", "readwrite", (s) => s.delete(id));

export const listWaiting = () =>
  run<Waiting[]>("waiting", "readonly", (s) => s.getAll());
export const putWaiting = (game: Waiting) =>
  run("waiting", "readwrite", (s) => s.put(game));
export const deleteWaiting = (id: string) =>
  run("waiting", "readwrite", (s) => s.delete(id));

export const getFolder = () =>
  run<StoredFolder | undefined>("folders", "readonly", (s) =>
    s.get("torrents"),
  ).then((found) => found?.handle);
export const putFolder = (handle: FileSystemDirectoryHandle) =>
  run("folders", "readwrite", (s) =>
    s.put({ id: "torrents", handle } satisfies StoredFolder),
  );
