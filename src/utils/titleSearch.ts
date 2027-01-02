// Finds titles by what players type: words in any order or missing, typing
// mistakes, "2" for "II", "gta" for its name. The same rules as the catalog's
// search in src-tauri/src/metadata/search.rs, for the lists already on screen.

/** Words that say little: a search may leave them out. */
const SMALL = new Set(["the", "of", "and", "a", "s"]);
const ROMAN = "i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi".split(
  " ",
);
const SHORT: [string, string][] = [
  ["ac", "assassin creed"],
  ["botw", "breath wild"],
  ["cod", "call duty"],
  ["cs", "counter strike"],
  ["csgo", "counter strike"],
  ["dbz", "dragon ball z"],
  ["dkc", "donkey kong country"],
  ["dmc", "devil may cry"],
  ["ff", "final fantasy"],
  ["gow", "god war"],
  ["gta", "grand theft auto"],
  ["kh", "kingdom hearts"],
  ["mgs", "metal gear solid"],
  ["mk", "mortal kombat"],
  ["mk", "mario kart"],
  ["nfs", "need speed"],
  ["oot", "ocarina time"],
  ["pes", "pro evolution soccer"],
  ["rdr", "red dead redemption"],
  ["re", "resident evil"],
  ["sf", "street fighter"],
  ["smb", "super mario bros"],
  ["smw", "super mario world"],
  ["tlou", "last us"],
  ["totk", "tears kingdom"],
];

/** Without accents and case; the length can change only for rare letters. */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const split = (text: string) =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
function meaningful(words: string[]) {
  const kept = words.filter((word) => !SMALL.has(word));
  return kept.length ? kept : words;
}

/** Mistakes between two words, a swap of neighbours counting as one: in the
 * whole word, and in its start, for one still being typed. */
function mistakes(typed: string, word: string): [number, number] {
  let before: number[] = [];
  let last = Array.from({ length: word.length + 1 }, (_, j) => j);
  for (let i = 1; i <= typed.length; i++) {
    const row = [i];
    for (let j = 1; j <= word.length; j++) {
      const change = typed[i - 1] === word[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + change);
      if (
        i > 1 &&
        j > 1 &&
        typed[i - 1] === word[j - 2] &&
        typed[i - 2] === word[j - 1]
      )
        row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return [last[word.length], Math.min(...last)];
}

type Effort = "exact" | "close" | "partial";
interface Reading {
  words: string[];
  cost: number;
  /** For each word, what the names' words cost: most repeat across names. */
  prices?: Map<string, number>[];
}

/** The ways to read what was typed, with what each costs. */
function readings(query: string): Reading[] {
  const base = meaningful(split(query));
  if (!base.length) return [];
  const all: Reading[] = [{ words: base, cost: 0 }];
  // "tekken3", "re4"
  const apart = base.flatMap(
    (word) => /^([a-z]{2,})(\d{1,2})$/.exec(word)?.slice(1) ?? [word],
  );
  if (apart.length !== base.length) all.push({ words: apart, cost: 0.2 });
  const put = (words: string[], at: number, text: string) => [
    ...words.slice(0, at),
    ...text.split(" "),
    ...words.slice(at + 1),
  ];
  apart.forEach((word, at) => {
    for (const [short, long] of SHORT)
      if (short === word) all.push({ words: put(apart, at, long), cost: 0.3 });
  });
  base.forEach((word, at) => {
    // "assassins" for "Assassin's", which is two words without its apostrophe.
    if (word.length > 4 && word.endsWith("s"))
      all.push({ words: put(base, at, word.slice(0, -1)), cost: 0.1 });
  });
  return all;
}

const isNumber = (word: string) => /^\d+$/.test(word);
/** "II" and "2" are the same number. */
const sameNumber = (roman: string, digits: string) =>
  ROMAN.includes(roman) && ROMAN.indexOf(roman) + 1 === Number(digits);

/** What it costs to take `word` for the one typed; Infinity when it isn't. */
function cost(
  typed: string,
  word: string,
  last: boolean,
  alone: boolean,
  inside: boolean,
  effort: Effort,
): number {
  if (typed === word) return 0;
  const number = isNumber(typed);
  if (
    (number && sameNumber(word, typed)) ||
    (isNumber(word) && sameNumber(typed, word))
  )
    return 0.2;
  if (word.startsWith(typed) && (last || (typed.length > 1 && !number)))
    return last && !number ? 0.3 : 0.6;
  if (number) return Infinity;
  if (inside && typed.length >= 3 && word.includes(typed)) return 1;
  const size = typed.length;
  // With a word missing already, a short one must be right.
  const short = effort === "partial" ? 5 : alone ? 4 : 3;
  const most = size < short ? 0 : size < 8 ? 1 : 2;
  if (
    effort === "exact" ||
    !most ||
    typed[0] !== word[0] ||
    word.length + most < size ||
    (!last && word.length > size + most)
  )
    return Infinity;
  const [whole, start] = mistakes(typed, word);
  if (whole <= most) return 1.5 * whole;
  return last && size >= 4 && start <= most ? 1.5 * start + 0.5 : Infinity;
}

function score(
  name: string,
  reading: Reading,
  inside: boolean,
  effort: Effort,
): number {
  const { words } = reading;
  const all = name.split(" ");
  const spelled = meaningful(all);
  const missing = effort === "partial" && words.length >= 3 ? 1 : 0;
  let total = reading.cost;
  let lacking = 0;
  let begins = spelled.length >= words.length;
  let whole = spelled.length === words.length;
  for (let at = 0; at < words.length; at++) {
    const known = reading.prices?.[at];
    const price = (word: string) => {
      let value = known?.get(word);
      if (value === undefined) {
        value = cost(
          words[at],
          word,
          at === words.length - 1,
          words.length === 1,
          inside,
          effort,
        );
        known?.set(word, value);
      }
      return value;
    };
    let best = Infinity;
    for (const word of all) best = Math.min(best, price(word));
    if (best === Infinity) {
      if (++lacking > missing) return Infinity;
      total += 3;
      begins = false;
      continue;
    }
    total += best;
    const own = begins ? price(spelled[at]) : Infinity;
    begins &&= own < 0.5;
    whole &&= own < 0.3;
  }
  return (
    total +
    0.25 * Math.max(0, spelled.length - words.length) -
    (begins ? 3 : 0) -
    (begins && whole ? 3 : 0)
  );
}

interface Options<T> {
  /** How much its fame helps an item. */
  votes?: (item: T) => number;
  /** Take words that only contain what was typed ("craft" in "Minecraft"). */
  inside?: boolean;
  /** Below this many results, close names are added after them. */
  few?: number;
}

/** The items a text finds, the likeliest first. `namesOf` gives each item's
 * names in lower case, with single spaces and no punctuation. */
export function findByName<T>(
  items: T[],
  query: string,
  namesOf: (item: T) => string[],
  { votes = () => 0, inside = true, few = 5 }: Options<T> = {},
): T[] {
  const ways = readings(query);
  if (!ways.length) return [];
  // "spiderman" for "Spider-Man", and the other way around.
  const joined = split(query).join("");
  const found = new Map<T, true>();
  for (const effort of ["exact", "close", "partial"] as const) {
    if (found.size >= few || (effort === "partial" && found.size)) break;
    const more: { item: T; score: number }[] = [];
    for (const way of ways) way.prices = way.words.map(() => new Map());
    for (const item of items) {
      if (found.has(item)) continue;
      let best = Infinity;
      for (const name of namesOf(item)) {
        for (const way of ways)
          best = Math.min(best, score(name, way, inside, effort));
        if (best === Infinity && joined.length >= 5) {
          const at = name.replaceAll(" ", "").indexOf(joined);
          if (at === 0) best = -2.6;
          else if (at > 0 && inside) best = 1;
        }
      }
      if (best < Infinity)
        more.push({ item, score: best - 0.55 * Math.log1p(votes(item)) });
    }
    more.sort((a, b) => a.score - b.score);
    for (const { item } of more) found.set(item, true);
  }
  return [...found.keys()];
}

/** The items whose title answers a text, in the order they were. Close titles
 * appear only when none has what was typed. */
export function filterByTitle<T>(
  items: T[],
  query: string,
  titleOf: (item: T) => string,
): T[] {
  if (!query.trim()) return items;
  const found = new Set(
    findByName(items, query, (item) => [split(titleOf(item)).join(" ")], {
      few: 1,
    }),
  );
  return items.filter((item) => found.has(item));
}

/** The parts of a title that answer a text: where each starts and ends. */
export function matchedParts(title: string, query: string): [number, number][] {
  const plain = fold(title);
  // Folding can change the length (ligatures); then nothing is marked.
  if (plain.length !== title.length) return [];
  const typed = new Set(readings(query).flatMap((way) => way.words));
  return [...plain.matchAll(/[\p{L}\p{N}]+/gu)].flatMap(
    ({ 0: word, index }): [number, number][] => {
      let end = 0;
      for (const text of typed)
        if (word.startsWith(text) && (text.length > 1 || word === text))
          end = Math.max(end, text.length);
        else if (cost(text, word, false, false, false, "exact") < 0.3)
          end = word.length;
      return end ? [[index, index + end]] : [];
    },
  );
}
