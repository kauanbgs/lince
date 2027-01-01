// Download sources in the web build. They use the same JSON as the desktop
// app ({ name, downloads: [{ title, uris, fileSize }] }), but a browser doesn't
// run every console: only games of the consoles below are kept, and nothing
// else is shown. Lince downloads direct HTTPS links itself; a magnet goes to
// the player's torrent app, and the file is picked up from there (magnets.ts).
import { WEB_PLATFORMS } from "./platforms";

/** Heavier consoles: a good phone runs them, a simple one may not. */
export const EXPERIMENTAL_PLATFORMS = ["psx", "nds", "n64"];
/** Consoles the phone offers. All but the last three run at full speed on an
 * ordinary phone. */
export const MOBILE_PLATFORMS = [
  "nes",
  "snes",
  "gb",
  "gbc",
  "gba",
  "genesis",
  "sms",
  "gg",
  ...EXPERIMENTAL_PLATFORMS,
];
const MB = 1024 * 1024;
/** The biggest game of a console: a CD, a DS card, or for all the others a
 * cartridge that no game outgrew. */
export const maxGameBytes = (platformId?: string) =>
  (platformId === "psx" ? 800 : platformId === "nds" ? 512 : 64) * MB;
/** A .bin over this is a CD's, not a Mega Drive cartridge's. */
const BIGGEST_GENESIS = 16 * MB;

export interface SourceGame {
  /** Stable across refreshes, so a downloaded game is recognised. */
  id: string;
  title: string;
  /** Region, version and languages, as written in the source. */
  details: string;
  platformId: string;
  /** Direct links. Empty when the game only comes by torrent. */
  uris: string[];
  /** Sources stored before magnets were kept don't have it. */
  magnets?: string[];
  fileSize: string;
  sourceName: string;
}
export interface WebSource {
  id: string;
  name: string;
  /** Empty when the source came from a file. */
  url: string;
  updatedAt: string;
  games: SourceGame[];
  /** Entries left out because they don't run in a browser. */
  skipped: number;
}

const EXTENSIONS: Record<string, string> = {
  nes: "nes",
  sfc: "snes",
  smc: "snes",
  gb: "gb",
  gbc: "gbc",
  gba: "gba",
  md: "genesis",
  gen: "genesis",
  smd: "genesis",
  sms: "sms",
  gg: "gg",
  z64: "n64",
  n64: "n64",
  v64: "n64",
  nds: "nds",
  chd: "psx",
  pbp: "psx",
};
/** Extensions several consoles share. */
const SHARED = ["zip", "bin", "iso", "img"];
/** The longer names come first: "Game Boy Advance" also holds "Game Boy". */
const NAMES: [RegExp, string][] = [
  [/game ?boy ?advance|\bgba\b/, "gba"],
  [/game ?boy ?colou?r|\bgbc\b/, "gbc"],
  [/game ?boy|\bgb\b/, "gb"],
  [/nintendo ?64|\bn64\b/, "n64"],
  [/nintendo ?ds\b|\bnds\b/, "nds"],
  [/playstation(?! ?(?:[2-9]|portable|vita))|\bpsx\b|\bps1\b|\bpsone\b/, "psx"],
  [/super ?nintendo|super ?famicom|super ?nes|\bsnes\b|\bsfc\b/, "snes"],
  [/nintendo ?entertainment ?system|\bfamicom\b|\bnes\b/, "nes"],
  [/mega ?drive|\bgenesis\b|\bsmd\b/, "genesis"],
  [/master ?system|\bsms\b/, "sms"],
  [/game ?gear/, "gg"],
];

const extensionOf = (name: string) =>
  /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? "";

/** The console of a file by its name, for the consoles phones run. */
export function consoleOfFile(name: string, size = 0): string | undefined {
  const extension = extensionOf(name);
  if (extension === "bin" && size)
    return size > BIGGEST_GENESIS ? "psx" : "genesis";
  return EXTENSIONS[extension];
}

function decoded(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The console of a link: by its extension, or for a ZIP or a disc image by
 * what the names around it say. One that names no console could be anything:
 * undefined. */
export function consoleOfLink(uri: string, title: string): string | undefined {
  let path: string;
  try {
    const url = new URL(uri);
    if (url.protocol !== "https:" || url.username || url.password)
      return undefined;
    path = decoded(url.pathname);
  } catch {
    return undefined;
  }
  const file = path.split("/").pop() ?? "";
  const known = consoleOfFile(file);
  if (known) return known;
  const extension = extensionOf(file);
  if (!SHARED.includes(extension)) return undefined;
  const inner = consoleOfFile(file.slice(0, -4));
  if (inner) return inner;
  const disc = extension === "iso" || extension === "img";
  // The nearest name wins: the title, then the file, then its folders.
  const named = consoleNamed([title, ...path.split("/").reverse()]);
  // Cartridges don't come as disc images.
  return disc && named !== "psx" ? undefined : named;
}

/** The console the first of these names mentions. */
function consoleNamed(places: string[]): string | undefined {
  for (const place of places) {
    const text = place.toLowerCase().replace(/[_+.-]+/g, " ");
    const found = NAMES.find(([name]) => name.test(text));
    if (found) return found[1];
  }
  return undefined;
}

/** A magnet's torrent and the name its files are saved under, or undefined
 * when it is no magnet of a torrent. */
export function readMagnet(
  uri: string,
): { torrent: string; name: string } | undefined {
  if (!/^magnet:\?/i.test(uri)) return undefined;
  const fields = new URLSearchParams(uri.slice(uri.indexOf("?") + 1));
  const torrent = fields
    .getAll("xt")
    .map((x) => /^urn:(?:btih|btmh):([a-z0-9]{32,80})$/i.exec(x)?.[1])
    .find(Boolean);
  return torrent
    ? { torrent: torrent.toLowerCase(), name: fields.get("dn")?.trim() ?? "" }
    : undefined;
}

/** The console of a magnet, by what its name and the title say. */
export function consoleOfMagnet(
  uri: string,
  title: string,
): string | undefined {
  const magnet = readMagnet(uri);
  if (!magnet) return undefined;
  const file = magnet.name.replace(/\.(zip|7z|rar)$/i, "");
  return consoleOfFile(file) ?? consoleNamed([title, magnet.name]);
}

/** "Game (USA) [GBA]" as its name and the rest. */
export function splitTitle(raw: string): { title: string; details: string } {
  const clean = raw.replace(/\.(zip|[a-z]{2,3}|[nvz]64)$/i, "").trim();
  const at = clean.search(/\s*[([]/);
  if (at <= 0) return { title: clean, details: "" };
  const details = [...clean.slice(at).matchAll(/[([]([^)\]]+)[)\]]/g)]
    .map((match) => match[1].trim())
    // The console has its own place on the page.
    .filter(
      (tag) => tag && !NAMES.some(([name]) => name.test(tag.toLowerCase())),
    )
    .join(", ");
  return { title: clean.slice(0, at).trim(), details };
}

export function parseSize(text: string): number | undefined {
  const match = /([\d.,]+)\s*([kmgt])?i?b/i.exec(text);
  if (!match) return undefined;
  const value = Number(match[1].replace(",", "."));
  const unit = { k: 1, m: 2, g: 3, t: 4 }[
    (match[2] ?? "").toLowerCase() as "k"
  ];
  return Number.isFinite(value) ? value * 1024 ** (unit ?? 0) : undefined;
}

/** A short, stable id (cyrb53). Not for security. */
export function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a =
    Math.imul(a ^ (a >>> 16), 2246822507) ^
    Math.imul(b ^ (b >>> 13), 3266489909);
  b =
    Math.imul(b ^ (b >>> 16), 2246822507) ^
    Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export class SourceError extends Error {
  constructor(readonly reason: "json" | "empty" | "unreachable") {
    super(reason);
  }
}

export function parseSource(text: string, url = ""): WebSource {
  let raw: { name?: unknown; downloads?: unknown };
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new SourceError("json");
  }
  const name = typeof raw?.name === "string" ? raw.name.trim() : "";
  if (!name || name.length > 200 || !Array.isArray(raw.downloads))
    throw new SourceError("json");
  const games = new Map<string, SourceGame>();
  let skipped = 0;
  for (const value of raw.downloads.slice(0, 100_000)) {
    const entry = value as {
      title?: unknown;
      uris?: unknown;
      fileSize?: unknown;
    } | null;
    const full = typeof entry?.title === "string" ? entry.title.trim() : "";
    const links = (Array.isArray(entry?.uris) ? entry.uris : [])
      .filter((uri): uri is string => typeof uri === "string")
      .map((uri) => uri.trim())
      .filter((uri) => uri.length <= 16_384);
    const platformId =
      links.map((uri) => consoleOfLink(uri, full)).find(Boolean) ??
      links.map((uri) => consoleOfMagnet(uri, full)).find(Boolean);
    const fileSize = typeof entry?.fileSize === "string" ? entry.fileSize : "";
    if (
      !full ||
      full.length > 1000 ||
      !platformId ||
      (parseSize(fileSize) ?? 0) > maxGameBytes(platformId)
    ) {
      skipped++;
      continue;
    }
    const uris = links
      .filter((uri) => consoleOfLink(uri, full) === platformId)
      .sort();
    const magnets = links
      .filter((uri) => consoleOfMagnet(uri, full) === platformId)
      .sort();
    // A magnet's trackers change; its torrent doesn't.
    const same = uris.length
      ? uris
      : magnets.map((uri) => readMagnet(uri)!.torrent);
    const id = `src-${hash(`${full}\n${same.join("\n")}`)}`;
    const { title, details } = splitTitle(full);
    games.set(id, {
      id,
      title: title || full,
      details,
      platformId,
      uris,
      magnets,
      fileSize: fileSize.slice(0, 40),
      sourceName: name,
    });
  }
  if (!games.size) throw new SourceError("empty");
  return {
    id: hash(url || name),
    name,
    url,
    updatedAt: new Date().toISOString(),
    games: [...games.values()],
    skipped,
  };
}

/** Reads a source from its address. A browser may only read servers that
 * allow it, which looks the same as being offline: "unreachable". */
export async function fetchSource(address: string): Promise<WebSource> {
  let url: URL;
  try {
    url = new URL(address.trim());
  } catch {
    throw new SourceError("unreachable");
  }
  if (url.protocol !== "https:" || url.username || url.password)
    throw new SourceError("unreachable");
  let text: string;
  try {
    const response = await fetch(url, { credentials: "omit" });
    if (!response.ok) throw new Error(String(response.status));
    text = await response.text();
  } catch {
    throw new SourceError("unreachable");
  }
  return parseSource(text, url.href);
}

export const runsOnPhone = (platformId: string) =>
  MOBILE_PLATFORMS.includes(platformId) && platformId in WEB_PLATFORMS;
