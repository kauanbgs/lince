import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Dices, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import {
  metadataProvider,
  catalogStatus,
  catalogRefresh,
  playersFilters,
} from "../../providers/metadata/LaunchboxMetadataProvider";
import { platforms, inScope, spaceOf, type Space } from "../../db/platforms";
import { useCatalogPagination } from "../../hooks/useCatalogPagination";
import { useDownloadAvailability } from "../../hooks/useDownloadAvailability";
import { useGameScope } from "../../hooks/useGameScope";
import { useLibrary } from "../../hooks/useLibrary";
import { GameCard } from "../../components/GameCard";
import { PageLoading } from "../../components/PageLoading";
import { SpaceSwitch } from "../../components/SpaceSwitch";
import { CatalogConnection } from "./CatalogConnection";
import { Showcase } from "./Showcase";
import type {
  CatalogRequest,
  PlayersFilter,
} from "../../providers/metadata/types";
import type { GameMetadata } from "../../types";
import { isWebPlay } from "../../services/webPlay";
import { genreName } from "../../utils/genres";
import { t } from "../../i18n";
import "./DiscoverPage.css";

interface Props {
  query: string;
  setQuery: (s: string) => void;
  platform: string;
  setPlatform: (s: string) => void;
  onSelect: (game: GameMetadata) => void;
  /** Takes the place of the PC and consoles switch. */
  lead?: ReactNode;
  /** The consoles to offer; all of them when left out. */
  only?: string[];
}
export function DiscoverPage({
  query,
  setQuery,
  platform,
  setPlatform,
  onSelect,
  lead,
  only,
}: Props) {
  const [debounced, setDebounced] = useState(query),
    [genre, setGenre] = useState<number | null>(null),
    [players, setPlayers] = useState<PlayersFilter | null>(null),
    [sort, setSort] = useState<NonNullable<CatalogRequest["sort"]>>("popular");
  const { scope, spaces } = useGameScope();
  const client = useQueryClient();
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 350);
    return () => clearTimeout(timer);
  }, [query]);
  // A choice made further down starts its list from the top.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [platform, genre, players, sort]);
  const status = useQuery({
    queryKey: ["catalog-status"],
    queryFn: catalogStatus,
    refetchInterval: (query) =>
      ["building", "missing"].includes(query.state.data?.state ?? "")
        ? 1000
        : false,
    retry: false,
  });
  const taxonomy = useQuery({
    queryKey: ["catalog-taxonomy"],
    queryFn: () => metadataProvider.getTaxonomy(),
    enabled: status.data?.configured === true,
    retry: false,
    staleTime: 86400000,
  });
  const browse = useInfiniteQuery({
    queryKey: [
      "catalog",
      "artwork-v2",
      debounced,
      platform,
      genre,
      sort,
      players,
    ],
    queryFn: ({ pageParam }) =>
      metadataProvider.browse(
        debounced,
        platform,
        pageParam,
        genre ?? undefined,
        sort,
        players ?? undefined,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    enabled: status.data?.configured === true,
    retry: false,
    staleTime: 86400000,
  });
  const games = useMemo(
    () => [
      ...new Map(
        (browse.data?.pages.flatMap((p) => p.games) ?? []).map((game) => [
          game.id,
          game,
        ]),
      ).values(),
    ],
    [browse.data],
  );
  const available = taxonomy.data?.platforms ?? [];
  const sentinel = useCatalogPagination(
    Boolean(browse.hasNextPage && !browse.isFetching && !browse.error),
    browse.fetchNextPage,
  );
  const space: Space | "all" = platform === "all" ? "all" : spaceOf(platform);
  /** What the space shows before a console is picked. */
  const whole = space === "consoles" ? "consoles" : platform;
  const consoles = platforms.filter(
    (p) =>
      spaceOf(p.id) === "consoles" &&
      inScope(scope, p.id) &&
      (!only || only.includes(p.id)) &&
      available.some((r) => r.localId === p.id),
  );
  const genres = (taxonomy.data?.genres ?? [])
    .map((g) => ({ ...g, label: genreName(g.name) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const selectedGenre = genres.find((g) => g.id === genre)?.label;
  const selectedPlayers = playersFilters.find((p) => p.id === players)?.name;
  const filtered =
    platform !== whole ||
    genre !== null ||
    players !== null ||
    (!debounced && sort !== "popular");
  /** The space as it opens, before the player asks for anything. */
  const showcase = space !== "all" && !query && !debounced && !filtered;
  const owned = new Map(
    (useLibrary().data ?? []).map((x) => [
      // The web build's games keep their own id and point to the catalog's.
      isWebPlay && x.game.externalId ? `lb-${x.game.externalId}` : x.game.id,
      x.item,
    ]),
  );
  /** Boxes of several systems, each in its own shape. */
  const mixed = space !== "pc" && platform === whole;
  function clear() {
    setGenre(null);
    setPlayers(null);
    setSort("popular");
    setQuery("");
    setPlatform(whole);
  }
  const availableDownloads = useDownloadAvailability(games);
  const [surprising, setSurprising] = useState(false);
  /** Opens a random game of the space the player is in. */
  async function surprise() {
    setSurprising(true);
    try {
      const page = 1 + Math.floor(Math.random() * 40);
      const found = (await metadataProvider.browse("", platform, page)).games;
      const list = found.length ? found : games;
      const pick = list[Math.floor(Math.random() * list.length)];
      if (pick) onSelect(pick);
    } catch {
      // The list already reports a catalog that can't be read.
    } finally {
      setSurprising(false);
    }
  }
  async function retry() {
    try {
      await catalogRefresh();
    } catch {
      /* Status polling exposes a retry if IPC is unavailable. */
    }
    await client.invalidateQueries({ queryKey: ["catalog-status"] });
    await client.invalidateQueries({ queryKey: ["catalog-taxonomy"] });
    await client.invalidateQueries({ queryKey: ["catalog"] });
  }
  return (
    <div className="page-content catalogue">
      {status.isPending ? (
        <PageLoading embedded label={t("Consultando o catálogo…")} />
      ) : !status.data?.configured || status.error ? (
        <CatalogConnection
          status={status.data}
          error={status.error ? String(status.error) : undefined}
          onRetry={() => void retry()}
        />
      ) : (
        <>
          <div className="catalogue-head">
            {lead ?? (
              <SpaceSwitch
                spaces={spaces}
                value={space}
                searching={Boolean(query)}
                onChange={setPlatform}
              />
            )}
            <div className="catalogue-filters" aria-label={t("Filtros")}>
              {spaces.includes("consoles") && space !== "pc" && (
                <Filter
                  label={t("Console")}
                  active={platform !== whole}
                  value={platform}
                  onChange={setPlatform}
                  options={[
                    [
                      whole,
                      whole === "consoles"
                        ? t("Todos os consoles")
                        : t("Todas as plataformas"),
                    ],
                    ...consoles.map((p): [string, string] => [p.id, p.name]),
                  ]}
                />
              )}
              <Filter
                label={t("Gênero")}
                active={genre !== null}
                value={genre === null ? "" : String(genre)}
                onChange={(id) => setGenre(id ? Number(id) : null)}
                options={[
                  ["", t("Todos os gêneros")],
                  ...genres.map((g): [string, string] => [
                    String(g.id),
                    g.label,
                  ]),
                ]}
              />
              <Filter
                label={t("Jogadores")}
                active={players !== null}
                value={players ?? ""}
                onChange={(id) => setPlayers((id || null) as typeof players)}
                options={[
                  ["", t("Jogadores")],
                  ...playersFilters.map((p): [string, string] => [
                    p.id,
                    p.name,
                  ]),
                ]}
              />
              {/* A search is already in order of relevance. */}
              {!debounced && (
                <Filter
                  label={t("Ordenar jogos")}
                  active={sort !== "popular"}
                  value={sort}
                  onChange={(id) => setSort(id as typeof sort)}
                  options={[
                    ["popular", t("Mais populares")],
                    ["rating", t("Melhor avaliados")],
                    ["recent", t("Lançamentos")],
                    ["newest", t("Mais recentes")],
                    ["oldest", t("Mais antigos")],
                    ["title", t("Título")],
                  ]}
                />
              )}
              <button
                className="button outline"
                disabled={surprising}
                onClick={() => void surprise()}
              >
                <Dices size={15} /> {t("Me surpreenda")}
              </button>
            </div>
          </div>
          {taxonomy.error && (
            <p className="error-message" role="alert">
              {String(taxonomy.error)}
            </p>
          )}
          {showcase && (
            <Showcase
              key={space}
              space={space}
              genres={taxonomy.data?.genres ?? []}
              consoles={consoles}
              owned={owned}
              onSelect={onSelect}
              onGenre={setGenre}
              onConsole={setPlatform}
              onSort={setSort}
              onPlayers={setPlayers}
            />
          )}
          <section className="catalogue-results">
            <div className="section-head">
              <h2 className="home-section-title">
                {showcase
                  ? space === "pc"
                    ? t("Todos os jogos de PC")
                    : t("Todos os jogos de console")
                  : [
                      debounced
                        ? t("Resultados para “{query}”", { query: debounced })
                        : platform !== whole
                          ? platforms.find((p) => p.id === platform)?.name
                          : null,
                      selectedGenre,
                      selectedPlayers,
                    ]
                      .filter(Boolean)
                      .join(", ") || t("Todos os jogos")}
              </h2>
              {!showcase && (filtered || debounced) && (
                <button className="section-link" onClick={clear}>
                  <X size={14} /> {t("Limpar filtros")}
                </button>
              )}
            </div>
            {browse.isPending ? (
              <PageLoading embedded label={t("Carregando jogos…")} />
            ) : browse.error && games.length === 0 ? (
              <div className="empty-panel">
                <p role="alert">{String(browse.error)}</p>
                <button
                  className="button outline"
                  onClick={() => void browse.refetch()}
                >
                  <RefreshCw size={15} /> {t("Tentar novamente")}
                </button>
              </div>
            ) : games.length ? (
              <div className="catalogue-grid" data-mixed={mixed}>
                {games.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    item={owned.get(game.id)}
                    platform={mixed}
                    downloadAvailable={availableDownloads.has(game.title)}
                    onClick={() => onSelect(game)}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-panel">
                <Search size={28} />
                <p>
                  {t(
                    "Nenhum jogo encontrado. Tente outro nome, console, gênero ou número de jogadores.",
                  )}
                </p>
              </div>
            )}
            {browse.error && games.length > 0 && (
              <p className="error-message" role="alert">
                {String(browse.error)}
              </p>
            )}
            {browse.hasNextPage && (
              <div className="load-more" ref={sentinel}>
                <button
                  className="button outline"
                  disabled={browse.isFetchingNextPage}
                  onClick={() => void browse.fetchNextPage()}
                >
                  {browse.isFetchingNextPage && (
                    <LoaderCircle size={15} className="spin" />
                  )}{" "}
                  {browse.isFetchingNextPage
                    ? t("Carregando…")
                    : t("Carregar mais jogos")}
                </button>
              </div>
            )}
            <p className="catalogue-credit">
              {t("Dados e imagens do")}{" "}
              <a
                href="https://gamesdb.launchbox-app.com/"
                target="_blank"
                rel="noreferrer"
              >
                {t("LaunchBox Games Database")}
              </a>
              .
            </p>
          </section>
        </>
      )}
    </div>
  );
}

/** A choice in the bar; it stands out while it narrows the list. */
function Filter({
  label,
  active,
  value,
  options,
  onChange,
}: {
  label: string;
  active: boolean;
  value: string;
  options: [id: string, name: string][];
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={label}
      data-active={active}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
}
