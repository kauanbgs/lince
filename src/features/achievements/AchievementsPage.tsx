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
  AchievementProgress,
  GameMetadata,
  LibraryGame,
} from "../../types";
import { locale, t } from "../../i18n";
import { PageHeader } from "../../components/PageHeader";
import { accountKey } from "./AchievementsAccount";
import { gameAchievementsKey } from "./AchievementsTab";
import "./Achievements.css";

export const overviewKey = ["achievements-overview"];

type Filter = "all" | "playing" | "complete" | "new";
type Sort = "recent" | "progress" | "name";

interface Row {
  id: string;
  gameId: number;
  entry: LibraryGame;
  progress: AchievementProgress | null;
}

const percent = (p: AchievementProgress | null) =>
  p && p.total ? p.unlocked / p.total : 0;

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
  const [filter, setFilter] = useState<Filter>("all");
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
      <div className="ra-empty">
        <Trophy size={36} />
        <h2>{t("Suas conquistas em um só lugar")}</h2>
        <p>
          {t(
            "Entre com sua conta do RetroAchievements para ver o progresso de todos os seus jogos aqui.",
          )}
        </p>
        <button className="button primary" onClick={onSignIn}>
          {t("Entrar no RetroAchievements")}
        </button>
      </div>
    );

  const user = account.data;
  const known = rows.filter((r) => r.progress);
  const sum = (pick: (p: AchievementProgress) => number) =>
    known.reduce((total, r) => total + pick(r.progress!), 0);
  const complete = known.filter(
    (r) => r.progress!.total > 0 && r.progress!.unlocked === r.progress!.total,
  ).length;
  const shown = rows
    .filter((r) => {
      const p = r.progress;
      if (filter === "all") return true;
      if (!p) return false;
      if (filter === "complete") return p.unlocked === p.total;
      if (filter === "new") return p.unlocked === 0;
      return p.unlocked > 0 && p.unlocked < p.total;
    })
    .sort((a, b) => {
      if (sort === "progress") return percent(b.progress) - percent(a.progress);
      if (sort === "recent") {
        const time = (r: Row) => r.entry.item.lastPlayedAt ?? "";
        const diff = time(b).localeCompare(time(a));
        if (diff) return diff;
      }
      return a.entry.game.title.localeCompare(b.entry.game.title, locale());
    });
  const unchecked = data.unchecked.filter((id) => !tried.current.has(id));
  const busy = Boolean(current) || queue.length > 0;
  const number = (n: number) => n.toLocaleString(locale());

  return (
    <div className="page-content ra-page">
      <PageHeader
        description={t("O seu progresso em todos os jogos da biblioteca.")}
        actions={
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
        }
      />
      <header className="ra-game-head ra-summary">
        {user && (
          <>
            <img src={user.avatarUrl} alt="" />
            <div className="ra-account-info">
              <strong>{user.username}</strong>
              <span>
                {t("{score} pontos hardcore · {softcore} softcore", {
                  score: number(user.score),
                  softcore: number(user.softcoreScore),
                })}
              </span>
            </div>
          </>
        )}
        <dl className="ra-stats">
          <div>
            <dt>{t("Jogos com conquistas")}</dt>
            <dd>{number(rows.length)}</dd>
          </div>
          <div>
            <dt>{t("Desbloqueadas")}</dt>
            <dd>
              {number(sum((p) => p.unlocked))}
              <small>/{number(sum((p) => p.total))}</small>
            </dd>
          </div>
          {user && (
            <div>
              <dt>{t("Pontos nestes jogos")}</dt>
              <dd>{number(sum((p) => p.earnedPoints))}</dd>
            </div>
          )}
          <div>
            <dt>{t("Completos")}</dt>
            <dd>{number(complete)}</dd>
          </div>
        </dl>
        {user ? (
          <a
            className="button outline"
            href={`https://retroachievements.org/user/${encodeURIComponent(user.username)}`}
            target="_blank"
            rel="noreferrer"
          >
            {t("Ver no RetroAchievements")} <ExternalLink size={14} />
          </a>
        ) : (
          <button className="button outline" onClick={onSignIn}>
            {t("Entrar no RetroAchievements")}
          </button>
        )}
      </header>

      <div className="ra-toolbar">
        <div className="ra-filters" role="group" aria-label={t("Filtrar")}>
          {(
            [
              ["all", t("Todos")],
              ["playing", t("Em andamento")],
              ["complete", t("Completos")],
              ["new", t("Não iniciados")],
            ] as [Filter, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              className={filter === value ? "selected" : ""}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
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
      </div>

      {rows.length === 0 ? (
        <div className="ra-empty">
          <p>
            {t(
              "Nenhum jogo da sua biblioteca tem conquistas conhecidas ainda. Jogue um jogo ou abra a página dele para o Lince procurar.",
            )}
          </p>
        </div>
      ) : shown.length === 0 ? (
        <p className="ra-note ra-page-note">{t("Nenhum jogo neste filtro.")}</p>
      ) : (
        <ul className="ra-list ra-games">
          {shown.map((row) => {
            const p = row.progress;
            const done = p && p.total > 0 && p.unlocked === p.total;
            const mastered = done && p.unlockedHardcore === p.total;
            return (
              <li key={row.id}>
                <button
                  className={`ra-item ra-game-row ${done ? "unlocked" : ""}`}
                  onClick={() => onOpen(row.entry.game)}
                >
                  {p?.iconUrl ? (
                    <img src={p.iconUrl} alt="" loading="lazy" />
                  ) : (
                    <span className="ra-icon-placeholder">
                      {current === row.id ? (
                        <LoaderCircle className="spin" size={18} />
                      ) : (
                        <Trophy size={18} />
                      )}
                    </span>
                  )}
                  <span className="ra-item-text">
                    <strong>{row.entry.game.title}</strong>
                    {p ? (
                      <>
                        <span
                          className="ra-bar"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={p.total}
                          aria-valuenow={p.unlocked}
                        >
                          <span style={{ width: `${percent(p) * 100}%` }} />
                        </span>
                        <span className="ra-item-meta">
                          {t("{unlocked} de {total} conquistas", {
                            unlocked: p.unlocked,
                            total: p.total,
                          })}
                          {mastered ? (
                            <em className="hardcore">{t("Dominado")}</em>
                          ) : done ? (
                            <em>{t("Completo")}</em>
                          ) : null}
                        </span>
                      </>
                    ) : (
                      <span className="ra-item-meta">
                        {current === row.id || queue.includes(row.id)
                          ? t("Buscando progresso…")
                          : t("Progresso indisponível")}
                      </span>
                    )}
                  </span>
                  <span className="ra-points">
                    {p && p.points > 0
                      ? t("{earned} de {points} pts", {
                          earned: number(p.earnedPoints),
                          points: number(p.points),
                        })
                      : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {failed > 0 && !busy && (
        <p className="ra-note ra-page-note" role="alert">
          {t(
            "Não foi possível atualizar {count} jogos. Confira sua conexão e tente de novo.",
            { count: failed },
          )}
        </p>
      )}
      {unchecked.length > 0 && (
        <div className="ra-page-note ra-unchecked">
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
