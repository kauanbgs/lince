/** What the lynx keeps between visits: what it said and what it was told.
 * It stays in this computer, like everything it knows. */
export interface Diary {
  /** The day they met, and the last time the app was open. */
  met: number;
  seen: number;
  /** When each thing was last said, by line. */
  heard: Record<string, number>;
  /** What the player answered, such as `fate:<item>` → "finished". */
  answers: Record<string, { answer: string; at: number }>;
  /** Stars it fished. */
  stars: number;
  /** Speaks only when asked. */
  quiet?: boolean;
}

const KEY = "lince-companion-diary";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const emptyDiary = (now = Date.now()): Diary => ({
  met: now,
  seen: now,
  heard: {},
  answers: {},
  stars: 0,
});

export function readDiary(now = Date.now()): Diary {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return { ...emptyDiary(now), ...saved };
  } catch {
    return emptyDiary(now);
  }
}

export function writeDiary(diary: Diary, now = Date.now()) {
  const heard = Object.fromEntries(
    Object.entries(diary.heard).filter(([, at]) => now - at < 60 * DAY),
  );
  localStorage.setItem(KEY, JSON.stringify({ ...diary, heard }));
}

/** How long before it says the same thing again by itself. */
const REST: Record<string, number> = {
  yesterday: 20 * HOUR,
  streak: 20 * HOUR,
  night: 20 * HOUR,
  absence: 20 * HOUR,
  friend: 12 * HOUR,
  party: 2 * HOUR,
  wait: 2 * HOUR,
  anniversary: 20 * HOUR,
  met: 20 * HOUR,
  day: 3 * DAY,
  week: 6 * DAY,
  habit: 6 * DAY,
  fate: 14 * DAY,
  feel: 30 * DAY,
};

export const nameOf = (line: {
  key: string;
  entry?: { item: { id: string } };
}) => `${line.key}:${line.entry?.item.id ?? ""}`;

/** Said recently enough to be tiresome. */
export function stale(
  diary: Diary,
  line: { key: string; entry?: { item: { id: string } } },
  now = Date.now(),
) {
  const at = diary.heard[nameOf(line)];
  return at !== undefined && now - at < (REST[line.key] ?? 3 * DAY);
}
