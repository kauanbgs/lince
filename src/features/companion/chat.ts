import type { LibraryGame } from "../../types";
import { formatPlaytime } from "../../utils/format";
import { t } from "../../i18n";
import type { Diary } from "./diary";
import {
  ago,
  daysBetween,
  playedSessions,
  typical,
  type Line,
  type Memory,
  type Reply,
} from "./memory";

/**
 * Conversations: questions with answers to press, what it makes of them later,
 * and the help in choosing a game. An answer is kept in the diary under what
 * it was about, and is the only opinion the lynx ever repeats.
 */
const answerTo = (
  about: string,
  answer: string,
  label: string,
  then: string,
): Reply => ({ label, deed: { do: "answer", about, answer, then } });

const told = (diary: Diary, about: string, entry: LibraryGame) =>
  diary.answers[`${about}:${entry.item.id}`];

/** Done with, by the player's own word: not to be suggested. */
const over = (diary: Diary, entry: LibraryGame) =>
  ["finished", "dropped"].includes(told(diary, "fate", entry)?.answer ?? "") ||
  told(diary, "feel", entry)?.answer === "disliked";

/** Whether a first time was worth it. */
export const askFeel = (entry: LibraryGame, time: string): Line => {
  const about = `feel:${entry.item.id}`;
  return {
    key: "feel",
    entry,
    text: t("Primeira vez em {title}: {time}. Gostou?", {
      title: entry.game.title,
      time,
    }),
    replies: [
      answerTo(about, "liked", t("Gostei"), t("Anotado. Eu lembro disso.")),
      answerTo(
        about,
        "disliked",
        t("Não muito"),
        t("Tudo bem. Não vou ficar sugerindo."),
      ),
    ],
  };
};

/** After a long sitting. */
export const askTired = (entry: LibraryGame, time: string): Line => {
  const about = `tired:${entry.item.id}`;
  return {
    key: "tired",
    entry,
    text: t("Foram {time} de {title}. Cansou?", {
      time,
      title: entry.game.title,
    }),
    replies: [
      answerTo(about, "yes", t("Um pouco"), t("Descansa. Ele não foge.")),
      answerTo(about, "no", t("Nunca"), t("Imaginei.")),
    ],
  };
};

/** Questions it may bring up, for what the records leave open. */
export function questions(memory: Memory, diary: Diary, now = new Date()) {
  const lines: Line[] = [];
  for (const entry of memory.library) {
    const played = playedSessions(memory.sessions, entry.item.id);
    const last = played.at(-1);
    const total = played.reduce((sum, s) => sum + s.duration, 0);
    if (!last || total < 3600 || told(diary, "fate", entry)) continue;
    if (daysBetween(new Date(last.startedAt), now) < 21) continue;
    const about = `fate:${entry.item.id}`;
    lines.push({
      key: "fate",
      entry,
      text: t("A última vez em {title} foi {when}. O que houve?", {
        title: entry.game.title,
        when: ago(new Date(last.startedAt), now),
      }),
      replies: [
        answerTo(
          about,
          "return",
          t("Vou voltar"),
          t("Certo. Eu cobro na semana que vem."),
        ),
        answerTo(
          about,
          "finished",
          t("Terminei"),
          t("Então está feito. Eu guardo essa."),
        ),
        answerTo(
          about,
          "dropped",
          t("Larguei"),
          t("Acontece. Não falo mais nele."),
        ),
      ],
    });
  }
  if (memory.library.length > 1)
    lines.push({
      key: "day",
      text: t("Como foi o dia?"),
      replies: [
        {
          label: t("Bom"),
          deed: { do: "pick", minutes: 60, intro: t("Que bom. Então:") },
        },
        {
          label: t("Cansativo"),
          deed: { do: "pick", minutes: 30, intro: t("Então algo curto:") },
        },
      ],
    });
  return lines;
}

/** Comes back to what it was told, once enough time went by. */
export function followUps(memory: Memory, diary: Diary, now = new Date()) {
  const lines: Line[] = [];
  const play = (entry: LibraryGame): Reply => ({
    label: t("Jogar"),
    deed: { do: "play", entry },
  });
  for (const entry of memory.library) {
    const { title } = entry.game;
    const last = playedSessions(memory.sessions, entry.item.id).at(-1);
    const lastAt = last ? new Date(last.startedAt).getTime() : 0;
    const since = (about: string) => {
      const said = told(diary, about, entry);
      if (!said || lastAt > said.at) return;
      return { ...said, days: daysBetween(new Date(said.at), now) };
    };
    const add = (key: string, text: string, ...more: Reply[]) =>
      lines.push({ key, entry, text, replies: [play(entry), ...more] });
    const fate = since("fate");
    if (fate?.answer === "return" && fate.days >= 7)
      add(
        "promise",
        t("Você disse que ia voltar para {title}. Hoje?", { title }),
        {
          label: t("Hoje não"),
          deed: { do: "say", text: t("Eu espero. Ele também.") },
        },
      );
    if (fate || over(diary, entry)) continue;
    const tired = since("tired");
    if (tired?.answer === "yes" && tired.days >= 4 && tired.days <= 40)
      add(
        "rested",
        t("Da última vez você cansou de {title}. Passou?", { title }),
        {
          label: t("Ainda não"),
          deed: { do: "say", text: t("Sem pressa.") },
        },
      );
    if (tired?.answer === "no" && tired.days >= 1 && tired.days <= 3)
      add(
        "more",
        t("Você disse que nunca cansa de {title}. Mais um pouco?", { title }),
      );
    const feel = since("feel");
    if (feel?.answer === "liked" && feel.days >= 3)
      add("liked", t("Você gostou de {title}. Voltamos?", { title }));
  }
  return lines;
}

/** What it was told of one game, to add to what it remembers. */
export function confided(entry: LibraryGame, diary: Diary, now = new Date()) {
  const lines: Line[] = [];
  const say = (key: string, text: string) => lines.push({ key, entry, text });
  const fate = told(diary, "fate", entry);
  const feel = told(diary, "feel", entry)?.answer;
  if (fate?.answer === "finished")
    say(
      "told-finished",
      t("Você me contou que terminou esse, {when}.", {
        when: ago(new Date(fate.at), now),
      }),
    );
  if (fate?.answer === "dropped")
    say("told-dropped", t("Esse você largou. Eu não disse nada."));
  if (feel === "liked") say("told-liked", t("Você me disse que gostou desse."));
  if (feel === "disliked") {
    const about = `feel:${entry.item.id}`;
    lines.push({
      key: "told-disliked",
      entry,
      text: t("Você não gostou muito desse. Mudou de ideia?"),
      replies: [
        answerTo(
          about,
          "liked",
          t("Mudei"),
          t("Eu sabia que vocês iam se entender."),
        ),
        answerTo(about, "disliked", t("Continuo igual"), t("Firme. Respeito.")),
      ],
    });
  }
  return lines;
}

// --- choosing a game ---------------------------------------------------------

/** How long the player has; 0 is the whole night. */
export const askTime = (): Line => ({
  key: "pick",
  text: t("Quanto tempo você tem?"),
  replies: [
    { label: t("30min"), deed: { do: "pick", minutes: 30 } },
    { label: t("1 hora"), deed: { do: "pick", minutes: 60 } },
    { label: t("A noite toda"), deed: { do: "pick", minutes: 0 } },
  ],
});

export function suggest(
  memory: Memory,
  diary: Diary,
  {
    minutes = 60,
    tried = [],
    intro,
  }: { minutes?: number; tried?: string[]; intro?: string },
  now = new Date(),
  random = Math.random,
): Line {
  const options = memory.library
    .filter(
      (entry) =>
        entry.item.installed !== false &&
        !tried.includes(entry.item.id) &&
        !over(diary, entry),
    )
    .map((entry) => {
      const played = playedSessions(memory.sessions, entry.item.id);
      const usual = played.length >= 2 ? typical(played) / 60 : undefined;
      const fits =
        usual !== undefined && (minutes ? usual <= minutes * 1.4 : usual >= 60);
      const last = played.at(-1);
      const fresh = !last && entry.item.playtime < 60;
      const liked = told(diary, "feel", entry)?.answer === "liked";
      // One that usually takes longer than there is time for goes last.
      const score =
        (usual !== undefined && !fits ? -6 : 0) +
        (fits ? 3 : 0) +
        (liked ? 2 : 0) +
        (entry.item.favorite ? 1 : 0) +
        (fresh ? 1.5 : 0) +
        random() * 3;
      return { entry, usual, fits, last, fresh, liked, score };
    })
    .sort((a, b) => b.score - a.score);
  const best = options[0];
  if (!best)
    return {
      key: "out",
      text: tried.length
        ? t("Acabaram as minhas ideias. Agora é com você.")
        : t("Ainda não tenho o que sugerir. Coloque um jogo aqui."),
    };
  const { entry } = best;
  const why = best.fits
    ? t("Você costuma ficar {time} por vez.", {
        time: formatPlaytime(best.usual! * 60),
      })
    : best.liked
      ? t("Você me disse que gostou.")
      : best.fresh
        ? t("Esse você nunca abriu.")
        : entry.item.favorite
          ? t("É um dos seus favoritos.")
          : best.last
            ? t("A última vez foi {when}.", {
                when: ago(new Date(best.last.startedAt), now),
              })
            : t("Você já passou {time} nele.", {
                time: formatPlaytime(entry.item.playtime),
              });
  return {
    key: "suggestion",
    entry,
    text: `${intro ? `${intro} ` : ""}${entry.game.title}. ${why}`,
    replies: [
      { label: t("Jogar"), deed: { do: "play", entry } },
      {
        label: t("Outro"),
        deed: { do: "pick", minutes, tried: [...tried, entry.item.id] },
      },
    ],
  };
}
