// The catalog of the web build on a computer: the app's own catalog, for the
// consoles that run in a browser, beside everything in the player's sources
// and the site's open-licensed games.
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Link2, Search, X } from "lucide-react";
import { PageLoading } from "../../../components/PageLoading";
import { platformById } from "../../../db/platforms";
import { locale, t } from "../../../i18n";
import { catalogStatus } from "../../../providers/metadata/LaunchboxMetadataProvider";
import type { GameMetadata, LibraryGame } from "../../../types";
import { formatPlaytime } from "../../../utils/format";
import {
  entryTile,
  ownedEntry,
  phoneGames,
  searchTiles,
  type Tile,
} from "../mobile/catalog";
import { Cover } from "../mobile/Cover";
import { MOBILE_PLATFORMS } from "../webSources";
import { offerGame, useOffers } from "./useWebGames";
import { DiscoverPage } from "../../discover/DiscoverPage";
import "../../../components/SpaceSwitch.css";
import "./WebDesktop.css";

/** Cards added each time the end of the list comes near. */
const PAGE = 72;

type View = "all" | "sources" | "free";

interface Props {
  library: LibraryGame[];
  isPending: boolean;
  query: string;
  setQuery: (query: string) => void;
  platform: string;
  setPlatform: (platform: string) => void;
  onSelect: (game: GameMetadata) => void;
  onSources: () => void;
}

export function WebCatalog(props: Props) {
  const { query, platform, setPlatform } = props;
  const [view, setView] = useState<View>("all");
  const { offers } = useOffers();
  const status = useQuery({
    queryKey: ["catalog-status"],
    queryFn: catalogStatus,
    retry: false,
  });
  if (status.isPending)
    return (
      <div className="page-content">
        <PageLoading embedded label={t("Carregando jogos…")} />
      </div>
    );
  const names: [View, string][] = [
    ["all", t("Todos os jogos")],
    ["sources", t("Suas fontes")],
    ["free", t("Livres")],
  ];
  const lead = (
    <div className="space-switch" role="group" aria-label={t("Origem")}>
      {names.map(([id, name]) => (
        <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>
          {name}
          {id === "sources" && offers.length > 0 && (
            <small>
              {(query
                ? searchTiles(offers, query)
                : offers
              ).length.toLocaleString(locale())}
            </small>
          )}
        </button>
      ))}
    </div>
  );
  // A site published without the catalog still has the other two.
  if (view === "all" && status.data?.configured)
    return (
      <DiscoverPage
        query={query}
        setQuery={props.setQuery}
        platform={platform === "all" ? "consoles" : platform}
        setPlatform={setPlatform}
        onSelect={props.onSelect}
        lead={lead}
        only={MOBILE_PLATFORMS}
      />
    );
  return <Tiles key={view} {...props} view={view} lead={lead} />;
}

/** A plain list: what the sources have, or the open-licensed games. */
function Tiles({
  library,
  isPending,
  query,
  setQuery,
  platform,
  setPlatform,
  onSelect,
  onSources,
  view,
  lead,
}: Props & { view: View; lead: ReactNode }) {
  const { offers, isPending: reading } = useOffers();
  const typed = useDeferredValue(query);
  const free = useMemo(
    () =>
      phoneGames(library)
        .filter((x) => x.item.id.startsWith("web:"))
        .map(entryTile),
    [library],
  );
  // The player's own sources come first: they were added to be used.
  const tiles = useMemo(
    () =>
      view === "free"
        ? free
        : view === "sources"
          ? offers
          : [...offers, ...free],
    [free, offers, view],
  );
  const consoles = useMemo(() => {
    const found = new Set(tiles.map((x) => x.platformId));
    return MOBILE_PLATFORMS.filter((id) => found.has(id));
  }, [tiles]);
  const chosen = consoles.includes(platform) ? platform : "all";
  const results = useMemo(
    () =>
      searchTiles(
        chosen === "all" ? tiles : tiles.filter((x) => x.platformId === chosen),
        typed,
      ),
    [tiles, typed, chosen],
  );
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    setShown(PAGE);
    window.scrollTo({ top: 0 });
  }, [results]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!end.current || shown >= results.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setShown((n) => n + PAGE),
      { rootMargin: "900px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [shown, results.length]);

  const detail = (tile: Tile, entry?: LibraryGame) =>
    [
      platformById(tile.platformId)?.shortName,
      entry?.item.playtime
        ? formatPlaytime(entry.item.playtime)
        : entry
          ? tile.versions && t("Na biblioteca")
          : tile.versions?.[0].fileSize,
    ]
      .filter(Boolean)
      .join(", ");

  return (
    <div className="page-content catalogue web-catalog">
      <div className="catalogue-head">
        {lead}
        <div className="catalogue-filters" aria-label={t("Filtros")}>
          <select
            aria-label={t("Console")}
            data-active={chosen !== "all"}
            value={chosen}
            onChange={(e) => setPlatform(e.target.value)}
          >
            <option value="all">{t("Todos os consoles")}</option>
            {consoles.map((id) => (
              <option key={id} value={id}>
                {platformById(id)?.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {!reading && !offers.length && view !== "free" && (
        <div className="web-banner">
          <div>
            <h2>{t("Traga mais jogos com uma fonte")}</h2>
            <p>
              {t(
                "Uma fonte é uma lista de downloads. Links diretos e magnets funcionam, e o jogo vai para a sua biblioteca.",
              )}
            </p>
          </div>
          <button className="button primary" onClick={onSources}>
            <Link2 size={16} /> {t("Adicionar fonte")}
          </button>
        </div>
      )}
      {(view !== "sources" || offers.length > 0 || reading) && (
        <section className="catalogue-results">
          <div className="section-head">
            <h2 className="home-section-title">
              {typed
                ? t("Resultados para “{query}”", { query: typed })
                : chosen !== "all"
                  ? platformById(chosen)?.name
                  : t("Todos os jogos")}{" "}
              <small>{results.length}</small>
            </h2>
            {(typed || chosen !== "all") && (
              <button
                className="section-link"
                onClick={() => {
                  setQuery("");
                  setPlatform("all");
                }}
              >
                <X size={14} /> {t("Limpar filtros")}
              </button>
            )}
          </div>
          {isPending || reading ? (
            <PageLoading embedded label={t("Carregando jogos…")} />
          ) : results.length ? (
            <div className="catalogue-grid" data-mixed>
              {results.slice(0, shown).map((tile) => {
                const entry = tile.entry ?? ownedEntry(tile, library);
                return (
                  <button
                    key={tile.key}
                    className="game-card web-card"
                    onClick={() => onSelect(entry?.game ?? offerGame(tile))}
                  >
                    <Cover tile={tile} />
                    <span className="game-card-content">
                      <span className="game-card-title">{tile.title}</span>
                      <span className="game-card-specifics">
                        <span>{detail(tile, entry)}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="empty-panel">
              <Search size={28} />
              <p>{t("Nenhum jogo encontrado. Tente outro nome ou console.")}</p>
            </div>
          )}
          <div ref={end} />
        </section>
      )}
    </div>
  );
}
