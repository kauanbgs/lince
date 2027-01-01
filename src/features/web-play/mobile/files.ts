// Games coming into the browser's library: downloaded from a source or from the
// list, or picked from the device's own files.
import { findGame } from "../catalogDb";
import { t } from "../../../i18n";
import type { LibraryGame } from "../../../types";
import { firstImage, listRomUrl, thumbnailUrls } from "../library";
import { saveRom, type StoredRom } from "../romStore";
import { consoleOfFile, maxGameBytes, type SourceGame } from "../webSources";
import { isZip, zipEntries } from "../zip";

/** The server doesn't let a browser read the file: it has to be saved by the
 * phone's own browser and then picked. */
export class BlockedDownload extends Error {
  constructor(readonly url: string) {
    super("blocked");
  }
}

const REGIONS = ["USA", "USA, Europe", "World", "Europe", "Japan"];

/** Cover addresses to try, best first. No-Intro names match exactly. */
export function coversFor(platformId: string, title: string, details = "") {
  const region = details.split(", ")[0];
  return thumbnailUrls(platformId, [
    ...new Set([
      ...(region ? [`${title} (${details.split(", ").join(") (")})`] : []),
      ...(region ? [`${title} (${region})`] : []),
      ...REGIONS.map((name) => `${title} (${name})`),
    ]),
  ]);
}

/** Asks the browser not to clear the games by itself. It may say no. */
const keep = () => void navigator.storage?.persist?.().catch(() => false);

const tooBig = () =>
  new Error(t("Esse arquivo é grande demais para rodar no navegador."));

/** Whether it is a 7z or RAR archive. */
async function isPacked(file: Blob) {
  const head = new Uint8Array(await file.slice(0, 6).arrayBuffer());
  const text = String.fromCharCode(...head);
  return text === "7z\xBC\xAF\x27\x1C" || text.startsWith("Rar!\x1A\x07");
}

/** The cover that exists goes first, where pages with one address look. */
async function settled(urls: string[]) {
  const found = await Promise.race([
    firstImage(urls.slice(0, 5)),
    new Promise<undefined>((done) => setTimeout(done, 4000)),
  ]);
  return found ? [found, ...urls.filter((x) => x !== found)] : urls;
}

/** The game in a file: the file itself, or the first one in a ZIP. */
export async function romIn(
  file: Blob,
  name: string,
  /** The console, when the source already said it. */
  expected?: string,
): Promise<{ rom: Blob; name: string; platformId: string }> {
  const isGame = (name: string, size: number) =>
    consoleOfFile(name, size) ??
    (/\.(iso|img)$/i.test(name) && expected === "psx" ? "psx" : undefined);
  if (await isZip(file)) {
    const entries = await zipEntries(file).catch(() => {
      throw new Error(t("Não deu para abrir esse ZIP."));
    });
    // A CD in several files only works together: EmulatorJS opens the ZIP.
    if (entries.some((x) => /\.cue$/i.test(x.name))) {
      if (file.size > maxGameBytes("psx")) throw tooBig();
      return { rom: file, name, platformId: "psx" };
    }
    const entry = entries.find((x) => isGame(x.name, x.size));
    if (!entry)
      throw new Error(
        t("Não há um jogo que rode no navegador dentro desse ZIP."),
      );
    const platformId = isGame(entry.name, entry.size)!;
    if (entry.size > maxGameBytes(platformId)) throw tooBig();
    const rom = await entry.read().catch(() => {
      throw new Error(t("Não deu para abrir esse ZIP."));
    });
    return {
      rom,
      name: entry.name.split("/").pop() ?? entry.name,
      platformId,
    };
  }
  // EmulatorJS opens these itself; only the source can tell what is inside.
  if (expected && (await isPacked(file))) {
    if (file.size > maxGameBytes(expected)) throw tooBig();
    return { rom: file, name, platformId: expected };
  }
  if (/\.cue$/i.test(name))
    throw new Error(
      t(
        "O arquivo .cue é só o índice do CD. Escolha o .bin, ou um ZIP com os dois.",
      ),
    );
  const platformId = isGame(name, file.size);
  if (!platformId)
    throw new Error(
      t("{name} não é de um console que roda no navegador.", { name }),
    );
  if (file.size > maxGameBytes(platformId)) throw tooBig();
  return { rom: file, name, platformId };
}

/** Stores a game, saying so when the phone has no room for it. */
async function store(rom: StoredRom) {
  keep();
  try {
    await saveRom(rom);
  } catch {
    throw new Error(
      t("Não deu para guardar o jogo. O aparelho pode estar sem espaço."),
    );
  }
}

async function download(
  url: string,
  most: number,
  onProgress: (fraction: number | undefined) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "omit", signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new BlockedDownload(url);
  }
  if (!response.ok)
    throw new Error(
      t("O servidor respondeu com o erro {status}.", {
        status: response.status,
      }),
    );
  const total = Number(response.headers.get("content-length")) || 0;
  if (total > most) throw tooBig();
  if (!response.body) return response.blob();
  const reader = response.body.getReader();
  const parts: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    if (received > most) {
      void reader.cancel();
      throw tooBig();
    }
    // A compressed answer may be longer than the size it announced.
    onProgress(total && received <= total ? received / total : undefined);
  }
  return new Blob(parts);
}

const fileNameOf = (url: string) => {
  const name = new URL(url).pathname.split("/").pop() ?? "";
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

/** What the catalog knows of a game, and its covers, a working one first. */
async function known(platformId: string, title: string, details: string) {
  const game = await findGame(platformId, title).catch(() => undefined);
  return {
    /** Sources write "Legend of Zelda, The". */
    title: game?.title ?? title,
    catalogId: game?.externalId,
    coverUrls: await settled([
      ...(game?.coverUrl ? [game.coverUrl] : []),
      ...coversFor(platformId, title, details),
    ]),
  };
}

/** Puts a source's game in the library from a file the player already has. */
export async function addSourceFile(
  game: SourceGame,
  file: Blob,
  name: string,
  /** Refuses a file of another console: it was found, not chosen. */
  strict = false,
) {
  const found = await romIn(file, name, game.platformId);
  if (strict && found.platformId !== game.platformId)
    throw new Error(t("{name} é de outro console.", { name: found.name }));
  await store({
    id: game.id,
    platformId: found.platformId,
    fileName: found.name,
    ...(await known(found.platformId, game.title, game.details)),
    addedAt: new Date().toISOString(),
    rom: found.rom,
  });
}

/** Downloads a source's game into the library, trying each of its links. */
export async function downloadSourceGame(
  game: SourceGame,
  onProgress: (fraction: number | undefined) => void,
  signal?: AbortSignal,
) {
  let failure: unknown;
  for (const uri of game.uris) {
    try {
      const file = await download(
        uri,
        maxGameBytes(game.platformId),
        onProgress,
        signal,
      );
      await addSourceFile(game, file, fileNameOf(uri));
      return;
    } catch (error) {
      if (signal?.aborted) throw error;
      // A link that can still be saved by hand beats any other failure.
      if (!(failure instanceof BlockedDownload)) failure = error;
    }
  }
  throw failure;
}

/** Keeps a list game's file on the phone. */
export async function downloadListGame(
  { game, item }: LibraryGame,
  onProgress: (fraction: number | undefined) => void,
  signal?: AbortSignal,
) {
  const url = listRomUrl(item.id);
  if (!url) throw new Error(t("Esse jogo não está mais disponível."));
  const rom = await download(
    url,
    maxGameBytes(game.platformId),
    onProgress,
    signal,
  );
  await store({
    id: item.id,
    title: game.title,
    platformId: game.platformId,
    fileName: fileNameOf(url),
    coverUrls: [],
    addedAt: new Date().toISOString(),
    rom,
  });
}

/** Opens the phone's files. No type filter: iOS greys out the extensions it
 * doesn't know, and it knows none of these. */
export function pickFiles(multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple;
    input.oncancel = () => resolve([]);
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}

/** Adds games from the phone's files. Returns their library ids. */
export async function addOwnFiles(files: File[]): Promise<string[]> {
  const ids: string[] = [];
  // A CD's index picked along with the CD adds nothing.
  if (files.some((file) => /\.bin$/i.test(file.name)))
    files = files.filter((file) => !/\.cue$/i.test(file.name));
  for (const file of files) {
    const found = await romIn(file, file.name);
    const base = found.name.replace(/\.[^.]+$/, "");
    const title = base.replace(/\s*[([].*$/, "").trim() || base;
    const details = [...base.matchAll(/\(([^)]+)\)/g)]
      .map((match) => match[1])
      .join(", ");
    const id = crypto.randomUUID();
    await store({
      id,
      platformId: found.platformId,
      fileName: found.name,
      ...(await known(found.platformId, title, details)),
      addedAt: new Date().toISOString(),
      rom: found.rom,
    });
    ids.push(`local:${id}`);
  }
  return ids;
}
