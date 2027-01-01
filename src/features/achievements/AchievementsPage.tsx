import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Search,
  Trophy,
} from "lucide-react";
import { bridge } from "../../services/bridge";
import type {
  Achievement,
  AchievementProgress,
  GameMetadata,
  LibraryGame,
} from "../../types";
import { locale, t } from "../../i18n";
import { CoverThumb } from "../../components/CoverThumb";
import { GameArtwork } from "../../components/GameArtwork";
import { GameCard } from "../../components/GameCard";
import { Shelf } from "../../components/Shelf";
import { accountKey } from "./AchievementsAccount";
import { gameAchievementsKey, useGameAchievements } from "./AchievementsTab";
import "./Achievements.css";
import "../../components/GameRows.css";
import "./AchievementsPage.css";

export const overviewKey = ["achievements-overview"];

type Sort = "recent" | "progress" | "name";

interface Row {
  id: string;
  gameId: number;
  entry: LibraryGame;
  progress: AchievementProgress | null;
}

const percent = (p: AchievementProgress | null) =>
  p && p.total ? p.unlocked / p.total : 0;
const number = (n: number) => n.toLocaleString(locale());
const progressText = (p: AchievementProgress) =>
  t("{unlocked} de {total} conquistas", {
    unlocked: p.unlocked,
    total: p.total,
  });
/** Where a game belongs on the page. */
function groupOf({ progress: p }: Row) {
  if (!p) return "unknown";
  if (p.total > 0 && p.unlocked === p.total) return "complete";
  return p.unlocked > 0 ? "playing" : "fresh";
}

/** Every library game with achievements, in one place: consoles through
 * RetroAchievements, PC games through Steam's lists, which need no account. The list comes
 * from this computer at once; games without saved progress are read from
 * RetroAchievements one at a time, so a big library does not flood it. */
export function AchievementsPage({
  library,
  onOpen,
  onSignIn,
}: {
  library: LibraryGame[];
  onOpen: (game: GameMetadata) => void;
  onSignIn: () => void;
}) {
  const client = useQueryClient();
  const account = useQuery({
    queryKey: accountKey,
    queryFn: bridge.achievementsAccount,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: bridge.achievementsOverview,
    retry: false,
  });
  const [sort, setSort] = useState<Sort>("recent");
  const [queue, setQueue] = useState<string[]>([]);
  const [current, setCurrent] = useState<string>();
  const [failed, setFailed] = useState(0);
  /** Asked once per visit, so a game RetroAchievements refuses is not retried
   * in a loop; Atualizar clears it. */
  const tried = useRef(new Set<string>());
  const enqueue = (ids: string[]) => {
    const fresh = ids.filter((id) => !tried.current.has(id));
    fresh.forEach((id) => tried.current.add(id));
    if (fresh.length) setQueue((q) => [...q, ...fresh]);
  };

  const data = overview.data;
  useEffect(() => {
    if (data?.state !== "ready") return;
    enqueue(data.games.filter((g) => !g.progress).map((g) => g.libraryItemId));
  }, [data]);

  useEffect(() => {
    if (current || queue.length === 0) return;
    const [id, ...rest] = queue;
    setCurrent(id);
    setQueue(rest);
    bridge
      .gameAchievements(id)
      .then((result) => {
        client.setQueryData(gameAchievementsKey(id), result);
        if (result.state === "signedOut") client.setQueryData(accountKey, null);
      })
      .catch(() => setFailed((n) => n + 1))
      .finally(() => {
        setCurrent(undefined);
        void client.invalidateQueries({ queryKey: overviewKey });
      });
  }, [current, queue, client]);

  const byId = useMemo(
    () => new Map(library.map((entry) => [entry.item.id, entry])),
    [library],
  );
  const rows: Row[] = useMemo(() => {
    if (data?.state !== "ready") return [];
    return data.games.flatMap((g) => {
      const entry = byId.get(g.libraryItemId);
      return entry
        ? [
            {
              id: g.libraryItemId,
              gameId: g.gameId,
              entry,
              progress: g.progress,
            },
          ]
        : [];
    });
  }, [data, byId]);

  if (account.isPending || overview.isPending)
    return (
      <div className="catalog-loading">
        <LoaderCircle className="spin" size={22} />
        <p>{t("Carregando conquistas…")}</p>
      </div>
    );
  if (overview.error)
    return (
      <div className="ra-empty">
        <p className="error-message" role="alert">
          {String(overview.error)}
        </p>
        <button
          className="button outline"
          onClick={() => void overview.refetch()}
        >
          {t("Tentar de novo")}
        </button>
      </div>
    );
  if (data?.state !== "ready")
    return (
      <div className="page-content trophies-page">
        <section className="trophies-empty">
          <h2>{t("Suas conquistas em um só lugar")}</h2>
          <p>
            {t(
              "Entre com sua conta do RetroAchievements para ver o progresso de todos os seus jogos aqui.",
            )}
          </p>
          <button className="button primary" onClick={onSignIn}>
            {t("Entrar no RetroAchievements")}
          </button>
        </section>
      </div>
    );

  const user = account.data;
  const known = rows.filter((r) => r.progress);
  const sum = (pick: (p: AchievementProgress) => number) =>
    known.reduce((total, r) => total + pick(r.progress!), 0);
  const byName = (a: Row, b: Row) =>
    a.entry.game.title.localeCompare(b.entry.game.title, locale());
  const recent = [...rows].sort(
    (a, b) =>
      (b.entry.item.lastPlayedAt ?? "").localeCompare(
        a.entry.item.lastPlayedAt ?? "",
      ) || byName(a, b),
  );
  const inGroup = (group: string) =>
    recent.filter((row) => groupOf(row) === group);
  // The game the player is in; with none started, the last one opened.
  const lead = inGroup("playing")[0] ?? inGroup("fresh")[0];
  const playing = inGroup("playing").filter((row) => row !== lead);
  if (sort === "name") playing.sort(byName);
  if (sort === "progress")
    playing.sort((a, b) => percent(b.progress) - percent(a.progress));
  const unchecked = data.unchecked.filter((id) => !tried.current.has(id));
  const busy = Boolean(current) || queue.length > 0;
  const shelf = (title: string, list: Row[], note: (row: Row) => string) =>
    list.length > 0 && (
      <section>
        <div className="section-head">
          <h2 className="home-section-title">
            {title} <small>{list.length}</small>
          </h2>
        </div>
        <Shelf>
          {list.map((row) => (
            <GameCard
              key={row.id}
              game={row.entry.game}
              item={row.entry.item}
              note={note(row)}
              onClick={() => onOpen(row.entry.game)}
            />
          ))}
        </Shelf>
      </section>
    );

  return (
    <div className="page-content trophies-page">
      <header className="trophies-head">
        {user && <img src={user.avatarUrl} alt="" />}
        <div>
          {user && <strong>{user.username}</strong>}
          <p className="facts">
            {known.length > 0 && (
              <span>
                {t(
                  known.length === 1
                    ? "{unlocked} de {total} conquistas em 1 jogo"
                    : "{unlocked} de {total} conquistas em {games} jogos",
                  {
                    unlocked: number(sum((p) => p.unlocked)),
                    total: number(sum((p) => p.total)),
                    games: number(known.length),
                  },
                )}
              </span>
            )}
            {user && (
              <span>
                {t("{score} pontos hardcore e {softcore} softcore", {
                  score: number(user.score),
                  softcore: number(user.softcoreScore),
                })}
              </span>
            )}
          </p>
        </div>
        {user ? (
          <a
            className="button outline"
            href={`https://retroachievements.org/user/${encodeURIComponent(user.username)}`}
            target="_blank"
            rel="noreferrer"
          >
            {t("Ver perfil")} <ExternalLink size={14} />
          </a>
        ) : (
          <button className="button outline" onClick={onSignIn}>
            {t("Entrar no RetroAchievements")}
          </button>
        )}
        <button
          className="button outline"
          disabled={busy}
          onClick={() => {
            tried.current.clear();
            setFailed(0);
            void client.invalidateQueries({ queryKey: accountKey });
            enqueue(rows.map((r) => r.id));
          }}
        >
          {busy ? (
            <LoaderCircle className="spin" size={15} />
          ) : (
            <RefreshCw size={15} />
          )}
          {busy
            ? t("Atualizando ({count})", { count: queue.length + 1 })
            : t("Atualizar")}
        </button>
      </header>

      {lead && (
        <Lead
          key={lead.id}
          row={lead}
          // One at a time with the list above, which reads the same game.
          ready={!busy}
          onOpen={() => onOpen(lead.entry.game)}
        />
      )}
      {rows.length === 0 && (
        <section className="trophies-empty">
          <h2>{t("Nenhuma conquista por aqui ainda")}</h2>
          <p>
            {t(
              "Nenhum jogo da sua biblioteca tem conquistas conhecidas ainda. Jogue um jogo ou abra a página dele para o Lince procurar.",
            )}
          </p>
        </section>
      )}
      {playing.length > 0 && (
        <section>
          <div className="section-head">
            <h2 className="home-section-title">
              {t("Em andamento")} <small>{playing.length}</small>
            </h2>
            {playing.length > 1 && (
              <select
                className="ra-sort"
                aria-label={t("Ordenar")}
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
              >
                <option value="recent">{t("Jogados recentemente")}</option>
                <option value="progress">{t("Progresso")}</option>
                <option value="name">{t("Nome")}</option>
              </select>
            )}
          </div>
          <ul className="game-rows">
            {playing.map(({ id, entry, progress }) => {
              const p = progress!;
              return (
                <li key={id}>
                  <button
                    className="game-row trophies-row"
                    onClick={() => onOpen(entry.game)}
                  >
                    <span className="game-row-cover" aria-hidden="true">
                      <CoverThumb game={entry.game}>
                        <Trophy size={20} />
                      </CoverThumb>
                    </span>
                    <span className="game-row-text">
                      <strong>{entry.game.title}</strong>
                      <Progress p={p} />
                      <span className="facts">
                        <span>{progressText(p)}</span>
                        {p.points > 0 && (
                          <span>
                            {t("{earned} de {points} pts", {
                              earned: number(p.earnedPoints),
                              points: number(p.points),
                            })}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="trophies-percent">
                      {Math.floor(percent(p) * 100)}%
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {shelf(t("Completos"), inGroup("complete"), ({ progress: p }) =>
        p!.unlockedHardcore === p!.total ? t("Dominado") : t("Completo"),
      )}
      {shelf(
        t("Para começar"),
        inGroup("fresh").filter((row) => row !== lead),
        ({ progress: p }) => t("{count} conquistas", { count: p!.total }),
      )}
      {shelf(t("Sem progresso conhecido"), inGroup("unknown"), ({ id }) =>
        current === id || queue.includes(id)
          ? t("Buscando progresso…")
          : t("Progresso indisponível"),
      )}

      {failed > 0 && !busy && (
        <p className="ra-note" role="alert">
          {t(
            "Não foi possível atualizar {count} jogos. Confira sua conexão e tente de novo.",
            { count: failed },
          )}
        </p>
      )}
      {unchecked.length > 0 && (
        <div className="trophies-unchecked">
          <p className="ra-note">
            {t(
              "{count} jogos da biblioteca ainda não foram verificados. O Lince confere os arquivos para encontrar as conquistas deles.",
              { count: unchecked.length },
            )}
          </p>
          <button
            className="button outline"
            disabled={busy}
            onClick={() => enqueue(unchecked)}
          >
            <Search size={15} />
            {t("Procurar conquistas")}
          </button>
        </div>
      )}
    </div>
  );
}

function Progress({ p }: { p: AchievementProgress }) {
  return (
    <span
      className="ra-bar"
      role="progressbar"
      aria-label={t("Progresso")}
      aria-valuemin={0}
      aria-valuemax={p.total}
      aria-valuenow={p.unlocked}
    >
      <span style={{ width: `${percent(p) * 100}%` }} />
    </span>
  );
}

/** One game over its artwork: its real badges, and the missing one that most
 * players have, which is the next worth trying. */
function Lead({
  row: { id, entry, progress },
  ready,
  onOpen,
}: {
  row: Row;
  ready: boolean;
  onOpen: () => void;
}) {
  const p = progress!;
  const set = useGameAchievements(id, ready).data;
  const all = set?.state === "ready" ? set.achievements : [];
  const rarity = (a: Achievement) =>
    set?.state === "ready" && set.hardcore ? a.rarityHardcore : a.rarity;
  const next = all
    .filter((a) => !a.unlocked && a.kind !== "hidden")
    .sort((a, b) => rarity(b) - rarity(a))[0];
  const badges = [...all].sort(
    (a, b) => Number(b.unlocked) - Number(a.unlocked),
  );
  return (
    <section className="banner trophies-lead">
      {entry.game.backgroundUrl && (
        <div className="banner-art" aria-hidden="true">
          <GameArtwork game={entry.game} hero loading="eager" />
        </div>
      )}
      <div className="banner-text">
        <h2>{entry.game.title}</h2>
        <p className="facts">
          <span>{progressText(p)}</span>
          {p.points > 0 && (
            <span>
              {t("{earned} de {points} pts", {
                earned: number(p.earnedPoints),
                points: number(p.points),
              })}
            </span>
          )}
        </p>
        <button className="button primary" onClick={onOpen}>
          {t("Ver conquistas")}
        </button>
      </div>
      {next && (
        <div className="banner-aside trophies-next">
          <img src={next.badgeUrl} alt="" />
          <div>
            <span>{t("A mais fácil que falta")}</span>
            <strong>{next.title}</strong>
            <p>{next.description}</p>
            {rarity(next) > 0 && (
              <small>
                {t("{percent}% dos jogadores", {
                  percent: rarity(next).toLocaleString(locale(), {
                    maximumFractionDigits: 1,
                  }),
                })}
              </small>
            )}
          </div>
        </div>
      )}
      {badges.length > 0 && (
        <ul className="trophies-badges" aria-hidden="true">
          {badges.slice(0, 40).map((a) => (
            <li key={a.id} className={a.unlocked ? "unlocked" : ""}>
              <img
                src={a.unlocked ? a.badgeUrl : a.lockedBadgeUrl}
                alt=""
                title={a.title}
                loading="lazy"
              />
            </li>
          ))}
        </ul>
      )}
      <Progress p={p} />
    </section>
  );
}
