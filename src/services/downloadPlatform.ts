import type { SourceMatch } from "../types";

/**
 * Consoles a release names in its title or links, such as "PS3-Redump" in an
 * archive.org path. Sources search by title only, and the same game usually
 * exists on several consoles.
 */
const consoles: [string, RegExp][] = [
  ["ps2", /\b(ps2|playstation 2)\b/],
  ["ps3", /\b(ps3|playstation 3)\b/],
  ["ps4", /\b(ps4|playstation 4)\b/],
  ["ps5", /\b(ps5|playstation 5)\b/],
  ["vita", /\b(ps ?vita|psv)\b/],
  ["psp", /\b(psp|playstation portable)\b/],
  [
    "psx",
    /\b(psx|ps1|playstation 1|playstation(?! ?(2|3|4|5|portable|vita)\b))\b/,
  ],
  ["wiiu", /\bwii ?u\b/],
  ["wii", /\bwii\b(?! ?u\b)/],
  ["gamecube", /\b(gamecube|ngc|gcn)\b/],
  ["xbox360", /\b(xbox ?360|x360)\b/],
  ["xboxone", /\bxbox (one|series)\b/],
  ["xbox", /\bxbox\b(?! ?(360|one|series)\b)/],
  ["switch", /\b(nintendo switch|nsw)\b/],
  ["n64", /\b(n64|nintendo 64)\b/],
  ["nds", /\b(nds|nintendo ds)\b/],
  ["gba", /\b(gba|game ?boy advance)\b/],
  ["gbc", /\b(gbc|game ?boy colou?r)\b/],
  ["gb", /\bgame ?boy\b(?! ?(advance|colou?r)\b)/],
  ["snes", /\b(snes|super nintendo|super famicom)\b/],
  ["nes", /\b(nes|famicom)\b/],
  ["genesis", /\b(genesis|mega ?drive)\b/],
  ["sms", /\bmaster system\b/],
  ["gg", /\bgame ?gear\b/],
  ["pc", /\b(pc(?! ?engine\b)|windows|win ?(32|64))\b/],
  ["dos", /\bms-?dos\b/],
];

/** Who releases only PC games, and so never says "PC" on any of them. */
const pcOnly =
  /\b(fit ?girl|dodi|steam ?rip|gog|elamigos|online-? ?fix|kaos ?krew|xatab|tiny ?repacks?|empress|steam)\b/;

/**
 * Marks of a console dump: "(USA)", "(Disc 1)" and console file formats.
 * PC releases are not named this way.
 */
const consoleDump =
  /\((usa|europe|japan|world|brazil|en,[a-z,]+|disc \d|rev \w+)\b[^)]*\)|\.(nsp|xci|nsz|xcz|chd|cso|pbp|pkg|wbfs|rvz|sfc|smc|nes|gba|gbc?|n64|z64|nds|3ds|cia)\b/;

function text(match: Pick<SourceMatch, "title" | "uris">) {
  const links = match.uris.map((uri) => {
    try {
      // A magnet's trackers and hash say nothing about the game.
      if (uri.startsWith("magnet:"))
        return new URL(uri).searchParams.get("dn") ?? "";
      return decodeURIComponent(uri);
    } catch {
      return uri;
    }
  });
  return [match.title, ...links].join(" ").toLowerCase().replace(/[_+]/g, " ");
}

export function namedConsoles(
  match: Pick<SourceMatch, "title" | "uris">,
): string[] {
  const haystack = text(match);
  return consoles
    .filter(([, pattern]) => pattern.test(haystack))
    .map(([id]) => id);
}

/**
 * Whether a release says it is from another time, as "DOOM (1993)" does for
 * the game of 2016. Ports come out a year or two after the original.
 */
function fromAnotherYear(
  release: string,
  game: { title: string; year?: number },
) {
  if (!game.year) return false;
  const years = [
    ...release.matchAll(/(?<![\d.])(?:19[89]|20[0-3])\d(?![\d.])/g),
  ]
    .map(([year]) => year)
    .filter((year) => !game.title.includes(year));
  return (
    years.length > 0 &&
    years.every((year) => Math.abs(Number(year) - game.year!) > 2)
  );
}

/**
 * Drops releases that name only other consoles and lists the ones confirmed
 * for this console first; releases that name no console stay, after those.
 * Consoles in the game's own title, as in "Sonic Genesis", say nothing.
 */
export function releasesFor(
  matches: SourceMatch[],
  game: { title: string; platformId: string; year?: number },
) {
  const platformId = game.platformId;
  const inTitle = namedConsoles({ title: game.title, uris: [] });
  // A source for one console often doesn't repeat it on every release.
  const bySource = new Map<string, string[]>();
  const sourceConsoles = (name: string) => {
    if (!bySource.has(name))
      bySource.set(
        name,
        pcOnly.test(name.toLowerCase())
          ? ["pc"]
          : namedConsoles({ title: name, uris: [] }),
      );
    return bySource.get(name)!;
  };
  const ranked = matches.flatMap((match) => {
    if (fromAnotherYear(match.title, game)) return [];
    let named = namedConsoles(match).filter((id) => !inTitle.includes(id));
    if (!named.length) {
      if (platformId === "pc" && consoleDump.test(text(match))) return [];
      named = sourceConsoles(match.sourceName);
    }
    const confirmed = named.includes(platformId);
    // MS-DOS games are commonly released as "PC".
    const possible =
      !named.length || (platformId === "dos" && named.includes("pc"));
    return confirmed || possible ? [{ match, confirmed }] : [];
  });
  return [
    ...ranked.filter((r) => r.confirmed),
    ...ranked.filter((r) => !r.confirmed),
  ].map(({ match, confirmed }) => ({ ...match, confirmed }));
}

export type PlatformRelease = ReturnType<typeof releasesFor>[number];

/** Sites that show a page with a button instead of sending the file. */
const filePages =
  /(^|\.)(1fichier|bowfile|buzzheavier|datanodes|filecrypt|fuckingfast|gofile|hitfile|katfile|krakenfiles|mediafire|mega|megaup|mixdrop|multiup|nitroflare|pixeldrain|qiwi|rapidgator|send|sendspace|turbobit|uploadhaven|vikingfile|zippyshare)\.[a-z.]+$/;

function linkOrder(uri: string) {
  if (uri.startsWith("magnet:")) return 1;
  try {
    const url = new URL(uri);
    if (filePages.test(url.hostname)) return 3;
    const file = url.searchParams.get("file") ?? url.pathname;
    return /\.(?!(?:html?|php|aspx?)$)[a-z0-9]{2,4}$/i.test(file) ||
      url.pathname.startsWith("/api/games/")
      ? 0
      : 2;
  } catch {
    return 3;
  }
}

/** The link most likely to download: a file, then a torrent, then a page. */
export function bestLink(uris: readonly string[]) {
  let best = 0;
  uris.forEach((uri, index) => {
    if (linkOrder(uri) < linkOrder(uris[best])) best = index;
  });
  return best;
}
