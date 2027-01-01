// Builds the game catalog of the web version from the LaunchBox Games
// Database dump, keeping only the consoles that run in a browser:
//   node scripts/build-web-catalog.mjs [Metadata.zip] [output folder]
// Without a file it downloads the dump (about 115 MB). The app does the same
// on each PC (src-tauri/src/metadata/mod.rs); the two must agree.
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createInflateRaw } from "node:zlib";

const DUMP = "https://gamesdb.launchbox-app.com/Metadata.zip";
const PLATFORMS = {
  "Nintendo Entertainment System": "nes",
  "Super Nintendo Entertainment System": "snes",
  "Nintendo 64": "n64",
  "Nintendo Game Boy": "gb",
  "Nintendo Game Boy Color": "gbc",
  "Nintendo Game Boy Advance": "gba",
  "Nintendo DS": "nds",
  "Sega Master System": "sms",
  "Sega Genesis": "genesis",
  "Sega Game Gear": "gg",
  "Sony Playstation": "psx",
};
const HIDDEN = new Set(["ROM Hack", "DLC", "Free"]);
const REGIONS = {
  "North America": 0,
  "United States": 1,
  World: 2,
  "": 3,
  Europe: 4,
  Japan: 6,
};
/** Games in each file of details. */
const PART = 250;
const SCREENSHOTS = 8;
/** Games with wide art at hand in lists. */
const SHOWCASE = 2500;

/** The bytes of one file of a zip, inflated as they are read. */
async function unzip(path, wanted) {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    const tail = Buffer.alloc(Math.min(size, 66_000));
    await file.read(tail, 0, tail.length, size - tail.length);
    const end = tail.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
    if (end < 0) throw new Error("This is not a zip file.");
    const directory = Buffer.alloc(tail.readUInt32LE(end + 12));
    await file.read(
      directory,
      0,
      directory.length,
      tail.readUInt32LE(end + 16),
    );
    for (let at = 0; at < directory.length;) {
      const names = directory.readUInt16LE(at + 28);
      const next =
        at +
        46 +
        names +
        directory.readUInt16LE(at + 30) +
        directory.readUInt16LE(at + 32);
      if (directory.toString("utf8", at + 46, at + 46 + names) === wanted) {
        const start = directory.readUInt32LE(at + 42);
        const local = Buffer.alloc(30);
        await file.read(local, 0, 30, start);
        const data =
          start + 30 + local.readUInt16LE(26) + local.readUInt16LE(28);
        return createReadStream(path, {
          start: data,
          end: data + directory.readUInt32LE(at + 20) - 1,
        }).pipe(createInflateRaw());
      }
      at = next;
    }
    throw new Error(`${wanted} is not in the zip.`);
  } finally {
    await file.close();
  }
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const text = (value) =>
  value
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, name) =>
      name[0] === "#"
        ? String.fromCodePoint(
            /^#x/i.test(name)
              ? parseInt(name.slice(2), 16)
              : Number(name.slice(1)),
          )
        : (ENTITIES[name] ?? all),
    )
    .trim();
/** The fields of a record; they hold no other elements. */
function fields(record) {
  const found = {};
  for (const [, name, value] of record.matchAll(/<(\w+)>([^<]*)<\/\1>/g))
    found[name] = text(value);
  return found;
}

async function* records(stream) {
  stream.setEncoding("utf8");
  let rest = "";
  const record = /<(Game|GameAlternateName|GameImage)>([\s\S]*?)<\/\1>/g;
  for await (const chunk of stream) {
    rest += chunk;
    let last = 0;
    for (const match of rest.matchAll(record)) {
      yield [match[1], fields(match[2])];
      last = match.index + match[0].length;
    }
    rest = rest.slice(last);
  }
  if (!rest.includes("</LaunchBox>"))
    throw new Error("The game database is incomplete.");
}

const youtube = (url = "") => /(?:v=|youtu\.be\/)([\w-]{6,20})/.exec(url)?.[1];

export async function build(zip, output) {
  const games = new Map();
  for await (const [kind, x] of records(await unzip(zip, "Metadata.xml"))) {
    const id = Number(x.DatabaseID);
    if (kind === "Game") {
      const platform = PLATFORMS[x.Platform];
      if (!platform || !id || !x.Name) continue;
      games.set(id, { ...x, id, platform, names: [], covers: [], shots: [] });
      continue;
    }
    const game = games.get(id);
    if (!game) continue;
    if (kind === "GameAlternateName") {
      if (x.AlternateName) game.names.push(x.AlternateName);
    } else if (x.Type === "Box - Front")
      game.covers.push([REGIONS[x.Region ?? ""] ?? 5, x.FileName]);
    else if (x.Type === "Screenshot - Gameplay") game.shots.push(x.FileName);
    else if (x.Type === "Fanart - Background") game.art ??= x.FileName;
  }
  const genres = [
    ...new Set([...games.values()].flatMap((x) => list(x.Genres))),
  ].sort();
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const counts = {};
  for (const platform of Object.values(PLATFORMS)) {
    // The best known first: most visits need only the first parts.
    const own = [...games.values()]
      .filter((x) => x.platform === platform && !HIDDEN.has(x.ReleaseType))
      .sort(
        (a, b) =>
          (Number(b.CommunityRatingCount) || 0) -
            (Number(a.CommunityRatingCount) || 0) || a.id - b.id,
      );
    counts[platform] = own.length;
    await save(
      output,
      `${platform}.json`,
      own.map((x) => {
        const row = [
          x.id,
          x.Name,
          Number((x.ReleaseDate || x.ReleaseYear || "").slice(0, 4)) || 0,
          x.covers.sort((a, b) => a[0] - b[0])[0]?.[1] ?? 0,
          list(x.Genres).map((genre) => genres.indexOf(genre)),
          Number(x.MaxPlayers) || 0,
          x.Cooperative === "true" ? 1 : 0,
          Math.round((Number(x.CommunityRating) || 0) * 100) / 100,
          Number(x.CommunityRatingCount) || 0,
          x.ReleaseType === "Homebrew" ? 1 : 0,
          x.names,
        ];
        // The defaults at the end are left out.
        if (!x.names.length) row.pop();
        while (row.length > 4 && (row.at(-1) === 0 || row.at(-1)?.length === 0))
          row.pop();
        return row;
      }),
    );
    for (let part = 0; part * PART < own.length; part++)
      await save(
        output,
        `${platform}-${part}.json`,
        Object.fromEntries(
          own.slice(part * PART, (part + 1) * PART).map((x) => [
            x.id,
            {
              // No descriptions: LaunchBox states no license to publish its
              // texts elsewhere. With one, "about: x.Overview" shows them.
              by: x.Developer || undefined,
              from: x.Publisher || undefined,
              art: x.art,
              shots: x.shots.length ? x.shots.slice(0, SCREENSHOTS) : undefined,
              video: youtube(x.VideoURL),
            },
          ]),
        ),
      );
  }
  // What the opening page shows over wide art, for the games it may pick.
  await save(
    output,
    "art.json",
    Object.fromEntries(
      [...games.values()]
        .filter((x) => !HIDDEN.has(x.ReleaseType) && (x.art || x.shots[0]))
        .sort((a, b) => b.CommunityRatingCount - a.CommunityRatingCount)
        .slice(0, SHOWCASE)
        .map((x) => [x.id, [x.art ?? x.shots[0], x.Developer || ""]]),
    ),
  );
  await save(output, "index.json", {
    updated: new Date().toISOString().slice(0, 10),
    part: PART,
    genres,
    games: counts,
  });
  return counts;
}
const list = (genres = "") =>
  genres
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);
const save = (folder, name, data) =>
  writeFile(join(folder, name), JSON.stringify(data));

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  const output = process.argv[3] ?? "public/play/catalog";
  const folder = await mkdtemp(join(tmpdir(), "lince-catalog-"));
  try {
    let zip = process.argv[2];
    if (!zip) {
      zip = join(folder, "Metadata.zip");
      const response = await fetch(DUMP);
      if (!response.ok)
        throw new Error(`LaunchBox answered ${response.status}`);
      await pipeline(Readable.fromWeb(response.body), createWriteStream(zip));
    }
    const counts = await build(zip, output);
    console.log(
      `${Object.values(counts).reduce((a, b) => a + b)} games in ${output}`,
      counts,
    );
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
