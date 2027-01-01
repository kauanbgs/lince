import type {
  AchievementProgress,
  LibraryGame,
  PlaySession,
} from "../../types";
import { formatPlaytime, formatRelative } from "../../utils/format";
import { locale, t } from "../../i18n";
import { askFeel, askTired } from "./chat";
import { emptyDiary, type Diary } from "./diary";

/** Something the lynx says. It only ever states what was recorded. */
export interface Line {
  /** Names the kind of fact, so the same opening is not used twice running. */
  key: string;
  text: string;
  /** The game it is about, offered as a button when there are no replies. */
  entry?: LibraryGame;
  replies?: Reply[];
}
/** What a button in its words does. */
export type Deed =
  | { do: "play"; entry: LibraryGame }
  | { do: "say"; text: string }
  | { do: "answer"; about: string; answer: string; then: string }
  | { do: "ask-time" }
  | { do: "pick"; minutes: number; tried?: string[]; intro?: string }
  | { do: "downloads" }
  | { do: "party" }
  | { do: "join"; friend: string };
export interface Reply {
  label: string;
  deed: Deed;
}
export interface FriendNow {
  id: string;
  name: string;
  online: boolean;
  /** What they are playing now. */
  title?: string;
  /** Their party can be joined. */
  party?: boolean;
  /** Seconds of the last sitting in each recent game, when their history is public. */
  played?: { title: string; seconds: number }[];
}
export interface Memory {
  library: LibraryGame[];
  sessions: PlaySession[];
  achievements?: Map<string, AchievementProgress>;
  friends?: FriendNow[];
}

const DAY = 86_400_000;
/** Shorter than this, a game was opened and closed rather than played. */
const REAL = 60;

const startOf = (session: PlaySession) => new Date(session.startedAt).getTime();
const midnight = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
/** Calendar days between two moments: last night is 1, not 0. */
export const daysBetween = (from: Date, to: Date) =>
  Math.round((midnight(to) - midnight(from)) / DAY);

export function ago(date: Date, now: Date) {
  const days = daysBetween(date, now);
  const unit = (value: number, name: Intl.RelativeTimeFormatUnit) =>
    new Intl.RelativeTimeFormat(locale(), { numeric: "auto" }).format(
      -value,
      name,
    );
  if (days < 1) return formatRelative(date, now);
  if (days < 14) return unit(days, "day");
  if (days < 60) return unit(Math.round(days / 7), "week");
  if (days < 365) return unit(Math.round(days / 30.4), "month");
  return unit(Math.floor(days / 365), "year");
}

/** The sessions of one game that were really played, oldest first. */
export function playedSessions(sessions: PlaySession[], itemId: string) {
  return sessions
    .filter((s) => s.libraryItemId === itemId && s.duration >= REAL)
    .sort((a, b) => startOf(a) - startOf(b));
}

export function typical(played: PlaySession[]) {
  const sorted = played.map((s) => s.duration).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** All it remembers of one game, in the order it tells it. */
export function aboutGame(
  entry: LibraryGame,
  { sessions, achievements }: Memory,
  now = new Date(),
): Line[] {
  const { title } = entry.game;
  const played = playedSessions(sessions, entry.item.id);
  const lines: Line[] = [];
  const say = (key: string, text: string) => lines.push({ key, text, entry });
  const last = played.at(-1);
  if (!last) {
    if (entry.item.playtime >= REAL)
      say(
        "total",
        t("Você já passou {time} em {title}.", {
          time: formatPlaytime(entry.item.playtime),
          title,
        }),
      );
    else
      say(
        "unplayed",
        t("{title} chegou {when}. Ainda não abrimos.", {
          title,
          when: ago(new Date(entry.item.addedAt), now),
        }),
      );
    return lines;
  }
  say(
    "last",
    t("Última vez em {title}: {when}, por {time}.", {
      title,
      when: ago(new Date(last.startedAt), now),
      time: formatPlaytime(last.duration),
    }),
  );
  const progress = achievements?.get(entry.item.id);
  const left = progress ? progress.total - progress.unlocked : 0;
  if (progress && progress.unlocked > 0)
    say(
      "achievements",
      left === 0
        ? t("Você pegou todas as {total} conquistas. Eu vi.", {
            total: progress.total,
          })
        : t("São {unlocked} de {total} conquistas.", {
            unlocked: progress.unlocked,
            total: progress.total,
          }),
    );
  if (played.length >= 3) {
    const best = played.reduce((a, b) => (b.duration > a.duration ? b : a));
    say(
      "typical",
      t("Aqui você costuma ficar {time} por vez.", {
        time: formatPlaytime(typical(played)),
      }),
    );
    say(
      "record",
      t("Seu recorde é {time} sem parar, {when}.", {
        time: formatPlaytime(best.duration),
        when: ago(new Date(best.startedAt), now),
      }),
    );
  }
  if (played.length >= 2)
    say(
      "first",
      t("Começamos {when}. Já são {count} partidas.", {
        when: ago(new Date(played[0].startedAt), now),
        count: played.length,
      }),
    );
  return lines;
}

const sameTitle = (entry: LibraryGame, title: string) =>
  entry.game.title.toLowerCase() === title.toLowerCase();
const weekday = (date: Date) => {
  const name = new Intl.DateTimeFormat(locale(), { weekday: "long" }).format(
    date,
  );
  return name[0].toUpperCase() + name.slice(1);
};

/** Days in a row, up to today or yesterday. */
export function streak(played: PlaySession[], now = new Date()) {
  const days = new Set(
    played.map((s) => daysBetween(new Date(s.startedAt), now)),
  );
  let day = days.has(0) ? 0 : 1;
  let count = 0;
  while (days.has(day++)) count++;
  return count;
}

/** The game of this day of the week: three of the last eight, at least. */
function habit(
  games: { entry: LibraryGame; played: PlaySession[] }[],
  now: Date,
) {
  return games
    .map(({ entry, played }) => {
      const weeks = new Set(
        played
          .map((s) => daysBetween(new Date(s.startedAt), now))
          .filter((days) => days > 0 && days <= 56 && days % 7 === 0),
      );
      return { entry, weeks: weeks.size };
    })
    .filter(({ weeks }) => weeks >= 3)
    .sort((a, b) => b.weeks - a.weeks)[0]?.entry;
}

function weekLine(sessions: PlaySession[], now: Date): Line | undefined {
  const within = (from: number, to: number) =>
    sessions.filter((s) => {
      const days = daysBetween(new Date(s.startedAt), now);
      return s.duration >= REAL && days >= from && days < to;
    });
  const sum = (list: PlaySession[]) =>
    list.reduce((total, s) => total + s.duration, 0);
  const week = within(0, 7);
  const before = sum(within(7, 14));
  const total = sum(week);
  const count = new Set(week.map((s) => s.libraryItemId)).size;
  if (total < 3600 || count < 2) return;
  const text = t("Nos últimos 7 dias foram {time} em {count} jogos.", {
    time: formatPlaytime(total),
    count,
  });
  const more =
    before < 3600
      ? ""
      : total > before * 1.15
        ? ` ${t("Mais que na semana anterior.")}`
        : total < before * 0.85
          ? ` ${t("Menos que na semana anterior.")}`
          : "";
  return { key: "week", text: text + more };
}

/** The same game in both libraries: the last sitting of one against the best
 * of the other, and someone to call. Profiles hold only the last sitting. */
export function rivals({ library, sessions, friends = [] }: Memory): Line[] {
  const lines: Line[] = [];
  for (const friend of friends)
    for (const theirs of friend.played ?? []) {
      const entry = library.find((x) => sameTitle(x, theirs.title));
      if (!entry) continue;
      const { title } = entry.game;
      if (friend.online && !friend.title)
        lines.push({
          key: "invite",
          entry,
          text: t("{name} está online e também joga {title}.", {
            name: friend.name,
            title,
          }),
          replies: [{ label: t("Abrir party"), deed: { do: "party" } }],
        });
      const best = Math.max(
        0,
        ...playedSessions(sessions, entry.item.id).map((s) => s.duration),
      );
      if (theirs.seconds >= 1800 && best)
        lines.push({
          key: "rival",
          entry,
          text: t(
            "{name} ficou {time} em {title} da última vez. Seu recorde é {best}.",
            {
              name: friend.name,
              time: formatPlaytime(theirs.seconds),
              title,
              best: formatPlaytime(best),
            },
          ),
        });
    }
  return lines;
}

/** Round numbers of hours worth a word. */
const MARKS = [10, 25, 50, 100, 200, 300, 500, 1000];

/** What it may open with, the most particular first. */
export function openings(memory: Memory, now = new Date()): Line[] {
  const { library, sessions, achievements, friends = [] } = memory;
  const lines: Line[] = [];
  const games = library.map((entry) => ({
    entry,
    played: playedSessions(sessions, entry.item.id),
  }));
  for (const { entry, played } of games) {
    const first = played[0] && new Date(played[0].startedAt);
    const years = first ? now.getFullYear() - first.getFullYear() : 0;
    if (
      first &&
      years > 0 &&
      first.getMonth() === now.getMonth() &&
      first.getDate() === now.getDate()
    )
      lines.push({
        key: "anniversary",
        entry,
        text:
          years === 1
            ? t("Hoje faz 1 ano que você começou {title}.", {
                title: entry.game.title,
              })
            : t("Hoje faz {years} anos que você começou {title}.", {
                years,
                title: entry.game.title,
              }),
      });
  }
  const host = friends.find((x) => x.party);
  if (host)
    lines.push({
      key: "party",
      text: t("{name} abriu uma party. Vamos?", { name: host.name }),
      replies: [{ label: t("Entrar"), deed: { do: "join", friend: host.id } }],
    });
  const friend = friends.find((x) => x.title);
  if (friend?.title)
    lines.push({
      key: "friend",
      text: t("{name} está em {title} agora.", {
        name: friend.name,
        title: friend.title,
      }),
      entry: library.find((x) => sameTitle(x, friend.title!)),
    });
  const close = games
    .map(({ entry }) => ({ entry, p: achievements?.get(entry.item.id) }))
    .filter(({ p }) => p && p.unlocked > 0 && p.total - p.unlocked <= 3)
    .map(({ entry, p }) => ({ entry, left: p!.total - p!.unlocked }))
    .filter(({ left }) => left > 0)
    .sort((a, b) => a.left - b.left)[0];
  if (close)
    lines.push({
      key: "close",
      entry: close.entry,
      text:
        close.left === 1
          ? t("Falta 1 conquista em {title}. Uma.", {
              title: close.entry.game.title,
            })
          : t("Faltam só {count} conquistas em {title}.", {
              count: close.left,
              title: close.entry.game.title,
            }),
    });
  const recent = games
    .filter(({ played }) => played.length)
    .sort((a, b) => startOf(b.played.at(-1)!) - startOf(a.played.at(-1)!));
  const last = recent[0];
  if (last && daysBetween(new Date(last.played.at(-1)!.startedAt), now) === 1)
    lines.push({
      key: "yesterday",
      entry: last.entry,
      text: t("Ontem foram {time} de {title}. Hoje tem mais?", {
        time: formatPlaytime(last.played.at(-1)!.duration),
        title: last.entry.game.title,
      }),
    });
  for (const { entry, played } of recent) {
    const days = streak(played, now);
    if (days >= 3)
      lines.push({
        key: "streak",
        entry,
        text: t("{count} dias seguidos de {title}.", {
          count: days,
          title: entry.game.title,
        }),
      });
  }
  const usual = habit(games, now);
  if (usual)
    lines.push({
      key: "habit",
      entry: usual,
      text: t("{day} costuma ser dia de {title}.", {
        day: weekday(now),
        title: usual.game.title,
      }),
    });
  const week = weekLine(sessions, now);
  if (week) lines.push(week);
  lines.push(...rivals(memory));
  // Played for real, then left: only what had hours put into it.
  const left = recent
    .filter(
      ({ played }) =>
        played.reduce((sum, s) => sum + s.duration, 0) >= 3600 &&
        daysBetween(new Date(played.at(-1)!.startedAt), now) >= 21,
    )
    .at(-1);
  if (left)
    lines.push({
      key: "left",
      entry: left.entry,
      text: t("A última vez que abrimos {title} foi {when}.", {
        title: left.entry.game.title,
        when: ago(new Date(left.played.at(-1)!.startedAt), now),
      }),
    });
  const waiting = games
    .filter(
      ({ entry, played }) =>
        !played.length &&
        entry.item.playtime < REAL &&
        daysBetween(new Date(entry.item.addedAt), now) >= 7,
    )
    .sort((a, b) =>
      a.entry.item.addedAt.localeCompare(b.entry.item.addedAt),
    )[0];
  if (waiting)
    lines.push({
      key: "waiting",
      entry: waiting.entry,
      text: t("{title} chegou {when}. Ainda não abrimos.", {
        title: waiting.entry.game.title,
        when: ago(new Date(waiting.entry.item.addedAt), now),
      }),
    });
  return lines;
}

/** What it says when a game closes, or nothing for one barely opened. */
export function afterGame(
  entry: LibraryGame,
  { sessions }: Memory,
  unlocked = 0,
  diary: Diary = emptyDiary(),
): Line | undefined {
  const played = playedSessions(sessions, entry.item.id);
  const last = played.at(-1);
  const newest = sessions
    .filter((s) => s.libraryItemId === entry.item.id)
    .sort((a, b) => startOf(a) - startOf(b))
    .at(-1);
  if (!last || last !== newest) return;
  const { title } = entry.game;
  const time = formatPlaytime(last.duration);
  const before = played.slice(0, -1);
  const line = (key: string, text: string): Line => ({ key, text });
  if (unlocked === 1)
    return line("unlocked", t("1 conquista nova. Eu vi daqui."));
  if (unlocked > 1)
    return line(
      "unlocked",
      t("{count} conquistas novas. Eu vi daqui.", { count: unlocked }),
    );
  const answer = (about: string) => diary.answers[`${about}:${entry.item.id}`];
  const previous = before.length ? startOf(before.at(-1)!) : 0;
  const promise = answer("fate");
  if (
    promise?.answer === "return" &&
    promise.at > previous &&
    promise.at < startOf(last)
  )
    return line(
      "kept",
      t("Você disse que voltava para {title}. Voltou.", { title }),
    );
  // `entry` is from when the game opened: its time is the time before.
  const mark = MARKS.filter(
    (hours) =>
      entry.item.playtime < hours * 3600 &&
      entry.item.playtime + last.duration >= hours * 3600,
  ).at(-1);
  if (mark)
    return line(
      "mark",
      t("{count} horas de {title}. Eu contei.", { count: mark, title }),
    );
  if (!before.length && last.duration >= 600 && !answer("feel"))
    return askFeel(entry, time);
  if (!before.length)
    return line(
      "first",
      t("Primeira vez em {title}: {time}.", { title, time }),
    );
  if (before.length >= 2 && before.every((s) => s.duration < last.duration))
    return line(
      "record",
      t("{time} sem parar. Seu recorde em {title}.", { title, time }),
    );
  const days = daysBetween(
    new Date(before.at(-1)!.startedAt),
    new Date(last.startedAt),
  );
  if (days >= 21)
    return line(
      "return",
      t("{days} dias depois, você voltou para {title}.", { days, title }),
    );
  if (last.duration >= 2.5 * 3600) return askTired(entry, time);
  const row = streak(played, new Date(last.startedAt));
  if (row >= 3)
    return line(
      "streak",
      t("{count} dias seguidos de {title}.", { count: row, title }),
    );
  return line("played", t("Foram {time} de {title}.", { title, time }));
}
