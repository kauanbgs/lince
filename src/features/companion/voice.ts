import type { DownloadJob, LibraryGame } from "../../types";
import { formatPlaytime } from "../../utils/format";
import { t } from "../../i18n";
import type { Act, Coat, Outfit } from "./LynxArt";
import { playedSessions, typical, type Line, type Memory } from "./memory";

/** What the lynx says of what just happened, and of itself. */
let before = "";
/** One of them, never the same twice running. */
const one = (key: string, ...texts: string[]): Line => {
  const fresh = texts.filter((text) => text !== before);
  const from = fresh.length ? fresh : texts;
  before = from[Math.floor(Math.random() * from.length)];
  return { key, text: before };
};

// --- what the player does ----------------------------------------------------
const unopened = ({ library, sessions }: Memory) =>
  library.filter(
    (x) => x.item.playtime < 60 && !playedSessions(sessions, x.item.id).length,
  ).length;

export const arrived = (entry: LibraryGame, memory: Memory): Line => {
  const { title } = entry.game;
  const waiting = unopened(memory);
  return {
    key: "arrived",
    entry,
    text:
      waiting >= 5
        ? t("{title} chegou. Com esse, são {count} que você nunca abriu.", {
            title,
            count: waiting,
          })
        : t("{title} chegou. Vamos ver?", { title }),
  };
};

export const failed = (job: DownloadJob): Line => ({
  key: "failed",
  text: t("O download de {title} parou em {percent}%.", {
    title: job.game?.title ?? job.name,
    percent: Math.floor(job.progress),
  }),
  replies: [{ label: t("Ver downloads"), deed: { do: "downloads" } }],
});

export const favorited = (entry: LibraryGame): Line =>
  entry.item.playtime >= 5 * 3600
    ? {
        key: "favorite",
        text: t("Depois de {time}, eu já desconfiava.", {
          time: formatPlaytime(entry.item.playtime),
        }),
      }
    : one("favorite", t("Favorito. Anotado."), t("Esse entrou para a lista."));

export const removed = (entry: LibraryGame): Line => ({
  key: "removed",
  text:
    entry.item.playtime >= 3600
      ? t("Lá se vai {title}. Foram {time}.", {
          title: entry.game.title,
          time: formatPlaytime(entry.item.playtime),
        })
      : t("Lá se vai {title}. Mal nos conhecemos.", {
          title: entry.game.title,
        }),
});

export const undecided = (): Line => ({
  key: "undecided",
  text: t("Está difícil escolher? Eu ajudo."),
  replies: [
    { label: t("Escolhe aí"), deed: { do: "ask-time" } },
    {
      label: t("Só olhando"),
      deed: { do: "say", text: t("Fique à vontade.") },
    },
  ],
});

/** Something short enough to play before a download ends. */
export function whileWaiting(
  jobs: DownloadJob[],
  memory: Memory,
): Line | undefined {
  const job = jobs.find(
    (x) => x.state === "DOWNLOADING" && (x.remainingSeconds ?? 0) >= 15 * 60,
  );
  if (!job) return;
  const left = job.remainingSeconds!;
  const best = memory.library
    .map((entry) => ({
      entry,
      played: playedSessions(memory.sessions, entry.item.id),
    }))
    .filter(({ entry, played }) => played.length >= 2 && entry.item.installed)
    .map(({ entry, played }) => ({ entry, usual: typical(played) }))
    .filter(({ usual }) => usual <= left)
    .sort((a, b) => b.usual - a.usual)[0];
  if (!best) return;
  return {
    key: "wait",
    entry: best.entry,
    text: t(
      "Faltam {left} para {title} chegar. Dá tempo de {other}: costuma levar {time}.",
      {
        left: formatPlaytime(left),
        title: job.game?.title ?? job.name,
        other: best.entry.game.title,
        time: formatPlaytime(best.usual),
      },
    ),
    replies: [{ label: t("Jogar"), deed: { do: "play", entry: best.entry } }],
  };
}

// --- itself ------------------------------------------------------------------
export const woken = () =>
  one(
    "woken",
    t("Eu não estava dormindo."),
    t("Só descansei os olhos."),
    t("Hã? Oi."),
  );
export const petted = (times: number): Line | undefined =>
  times === 4
    ? { key: "petted", text: t("Tá, tá. Chega.") }
    : times === 7
      ? { key: "petted", text: t("Mais um pouco.") }
      : times === 15
        ? { key: "petted", text: t("Você não ia jogar?") }
        : undefined;
export const pestered = () =>
  one(
    "pestered",
    t("Eu ouvi da primeira vez. Tenho orelhas enormes."),
    t("Calma. Um assunto por vez."),
  );
export const starred = (count: number): Line => ({
  key: "star",
  text:
    count === 1
      ? t("Uma estrela. Essa eu guardo.")
      : t("Mais uma. Já são {count} estrelas.", { count }),
});
export const busy = (act: Act): Line => {
  switch (act) {
    case "game":
      return one("busy", t("Peraí, estou no chefe."), t("Não dá para pausar."));
    case "guitar":
      return one(
        "busy",
        t("Essa é a única que eu sei."),
        t("Aceito pedidos. Não garanto."),
      );
    case "drum":
      return one(
        "busy",
        t("Uso a cabeça. Literalmente."),
        t("Os vizinhos adoram."),
      );
    case "headphones":
      return one("busy", t("Oi? Estou de fone."), t("Essa parte é boa."));
    case "fishing":
      return one("busy", t("Shhh."), t("Quase peguei uma."));
    case "coffee":
      return one("busy", t("Primeiro o café."), t("Cuidado, está quente."));
  }
};

const outfitWords = (): Partial<Record<Outfit, string>> => ({
  none: t("Ao natural. Confortável."),
  wizard: t("Não sei nenhuma magia. Mas o chapéu ajuda."),
  pirate: t("Pirata, mas de respeito."),
  ninja: t("Você não me viu."),
  astronaut: t("Aqui dentro faz eco."),
  crown: t("Pode me chamar de majestade."),
  cowboy: t("Esta barra é pequena demais para nós dois."),
  cangaceiro: t("Cangaceiro. Agora sim."),
  viking: t("Os chifres são de mentira. A coragem também."),
  knight: t("Não enxergo nada aqui dentro."),
  chef: t("Hoje tem peixe."),
  detective: t("Elementar: você vai jogar alguma coisa."),
  cap: t("Aba para o lado. É o estilo."),
  shades: t("Ficou claro aqui, não?"),
  diver: t("Água, só se for a da pesca."),
  frog: t("Croac. Quer dizer, miau."),
  flowers: t("Primavera o ano todo."),
  devil: t("Só mais uma partida. Vai."),
});
const coatWords = (): Partial<Record<Coat, string>> => ({
  caramel: t("Caramelo. Patrimônio nacional."),
  panda: t("Duas olheiras. Foi jogando até tarde."),
  robot: t("Bip. Brincadeira."),
  galaxy: t("Cuidado para não se perder em mim."),
  fox: t("Raposa. Não conte aos outros linces."),
  snow: t("Agora sumo no papel de parede branco."),
});
export function dressed(
  from: { coat: Coat; outfit: Outfit },
  to: { coat: Coat; outfit: Outfit },
): Line | undefined {
  const text =
    (from.outfit !== to.outfit && outfitWords()[to.outfit]) ||
    (from.coat !== to.coat && coatWords()[to.coat]);
  return text ? { key: "dressed", text } : undefined;
}

/** When there is nothing else to tell. */
export const smallTalk = () =>
  one(
    "small",
    t("Esta caminha é melhor do que parece."),
    t("Estou aqui. Só para constar."),
    t("Hoje pensei em pular. Desisti."),
    t("Se eu cochilar, me chame."),
    t("Gosto quando as capas passam devagar."),
  );
