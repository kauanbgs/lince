import type {
  AchievementProgress,
  LibraryGame,
  PlaySession,
} from "../../types";
import { formatPlaytime, formatRelative } from "../../utils/format";
import { locale, t } from "../../i18n";

/** Something the lynx says. It only ever states what was recorded. */
export interface Line {
  /** Names the kind of fact, so the same opening is not used twice running. */
  key: string;
  text: string;
  /** The game it is about, offered as a button. */
  entry?: LibraryGame;
}
export interface Memory {
  library: LibraryGame[];
  sessions: PlaySession[];
  achievements?: Map<string, AchievementProgress>;
  friends?: { name: string; title: string }[];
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

function ago(date: Date, now: Date) {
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

function typical(played: PlaySession[]) {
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
  const friend = friends[0];
  if (friend)
    lines.push({
      key: "friend",
      text: t("{name} está em {title} agora.", {
        name: friend.name,
        title: friend.title,
      }),
      entry: library.find((x) => x.game.title === friend.title),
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
  return line("played", t("Foram {time} de {title}.", { title, time }));
}
