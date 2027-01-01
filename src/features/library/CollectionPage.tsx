import { librarySpaces, useGameScope } from "../../hooks/useGameScope";
import { PageHeader } from "../../components/PageHeader";
import { PageLoading } from "../../components/PageLoading";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  Heart,
  LayoutGrid,
  List,
  FolderOpen,
  Play,
  Trash2,
} from "lucide-react";
import { GameArtwork } from "../../components/GameArtwork";
import { GameCard } from "../../components/GameCard";
import { ContextMenu } from "../../components/ContextMenu";
import { RemoveGameDialog } from "../../components/RemoveGameDialog";
import { Capsule } from "../../components/Capsule";
import { isRemote } from "../../services/transport";
import { isWebPlay } from "../../services/webPlay";
import { SpaceSwitch } from "../../components/SpaceSwitch";
import {
  matchesPlatform,
  platformById,
  platforms,
  spaceOf,
  type Space,
} from "../../db/platforms";
import {
  catalogPlayers,
  matchesPlayers,
  playersFilters,
} from "../../providers/metadata/LaunchboxMetadataProvider";
import type { PlayersFilter } from "../../providers/metadata/types";
import type { GameMetadata, LibraryGame } from "../../types";
import { t } from "../../i18n";
import { formatPlaytime, formatRelative } from "../../utils/format";
import "./CollectionPage.css";

const views = ["grid", "list"] as const;
const sorts = ["recent", "lastPlayed", "title", "played"] as const;
/** The layout and order chosen last, kept on this device. */
function remembered<T extends string>(key: string, options: readonly T[]): T {
  try {
    const saved = localStorage.getItem(key) as T;
    return options.includes(saved) ? saved : options[0];
  } catch {
    return options[0];
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
}
const lastPlayed = (a: LibraryGame, b: LibraryGame) =>
  (b.item.lastPlayedAt ?? "").localeCompare(a.item.lastPlayedAt ?? "");
interface Props {
  library: LibraryGame[];
  isPending: boolean;
  query: string;
  setQuery: (value: string) => void;
  platform: string;
  setPlatform: (value: string) => void;
  onSelect: (game: GameMetadata) => void;
  onImport: () => void;
  onDiscover: () => void;
  onPlay: (game: GameMetadata) => void;
  /** A game is open, so no other can start. */
  playing: boolean;
}
export function CollectionPage({
  library,
  isPending,
  query,
  setQuery,
  platform,
  setPlatform,
  onSelect,
  onImport,
  onDiscover,
  onPlay,
  playing,
}: Props) {
  const [filter, setFilter] = useState("all"),
    [layout, setLayout] = useState(() =>
      remembered("lince-library-view", views),
    ),
    [sort, setSort] = useState(() => remembered("lince-library-sort", sorts)),
    [players, setPlayers] = useState<PlayersFilter | "all">("all"),
    [menu, setMenu] = useState<{ entry: LibraryGame; x: number; y: number }>(),
    [removing, setRemoving] = useState<LibraryGame>();
  const { spaces } = useGameScope();
  const closeMenu = useCallback(() => setMenu(undefined), []);
  // Looked up only once the filter is used; the catalog knows player counts.
  const counts = useQuery({
    queryKey: ["library-players", library.map((x) => x.game.id).join(",")],
    queryFn: () => catalogPlayers(library.map((x) => x.game)),
    enabled: players !== "all",
    staleTime: Infinity,
    retry: false,
  });
  const visible = useMemo(
    () =>
      library
        .filter(
          (x) =>
            (filter !== "favorites" || x.item.favorite) &&
            (filter !== "unplayed" || !x.item.lastPlayedAt) &&
            (filter !== "recent" || Boolean(x.item.lastPlayedAt)) &&
            matchesPlatform(platform, x.game.platformId) &&
            (players === "all" ||
              matchesPlayers(counts.data?.[x.game.id], players)) &&
            x.game.title.toLowerCase().includes(query.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "title"
            ? a.game.title.localeCompare(b.game.title)
            : sort === "played"
              ? b.item.playtime - a.item.playtime
              : sort === "lastPlayed"
                ? lastPlayed(a, b)
                : b.item.addedAt.localeCompare(a.item.addedAt),
        ),
    [library, filter, platform, players, counts.data, query, sort],
  );
  const space: Space | "all" = platform === "all" ? "all" : spaceOf(platform);
  const inSpace = library.filter((x) =>
    space === "all" ? true : spaceOf(x.game.platformId) === space,
  );
  const everything = filter === "all" && players === "all" && !query;
  // Only on the whole PC or console collection, and once there is more to see
  // than these same games.
  const recent =
    everything &&
    !isRemote &&
    inSpace.length > 3 &&
    (platform === "pc" || platform === "consoles" || platform === "all")
      ? inSpace
          .filter((x) => x.item.lastPlayedAt)
          .sort(lastPlayed)
          .slice(0, 3)
      : [];
  const chooseLayout = (value: (typeof views)[number]) => {
    setLayout(value);
    remember("lince-library-view", value);
  };
  const named = (list: LibraryGame[], id: Space) =>
    list.filter((x) => spaceOf(x.game.platformId) === id).length;
  const matching = library.filter((x) =>
    x.game.title.toLowerCase().includes(query.toLowerCase()),
  );
  const owned = platforms.filter(
    (p) =>
      spaceOf(p.id) === "consoles" &&
      library.some((x) => x.game.platformId === p.id),
  );
  // Every console gets its own shelf while more than one is on the page.
  const shelves =
    platform === "consoles"
      ? owned
          .map((p) => ({
            id: p.id,
            name: p.name,
            games: visible.filter((x) => x.game.platformId === p.id),
          }))
          .filter((shelf) => shelf.games.length)
      : [{ id: platform, name: "", games: visible }];
  return (
    <div className="page-content library">
      <PageHeader
        title={t("Biblioteca")}
        lead={
          isWebPlay ? undefined : (
            <SpaceSwitch
              value={space}
              spaces={librarySpaces(spaces, library)}
              counts={{
                pc: named(matching, "pc"),
                consoles: named(matching, "consoles"),
              }}
              searching={Boolean(query)}
              onChange={setPlatform}
            />
          )
        }
        description={
          isWebPlay && library.length
            ? `${library.length} ${library.length === 1 ? t("jogo na sua coleção") : t("jogos na sua coleção")}.`
            : undefined
        }
        actions={
          <button className="button primary" onClick={onImport}>
            <Plus size={18} /> {t("Adicionar jogo")}
          </button>
        }
      />
      {recent.length > 0 && (
        <section
          className="library-recent"
          aria-label={t("Jogados por último")}
        >
          {recent.map(({ game, item }, index) => (
            <article key={item.id}>
              <GameArtwork game={game} hero />
              <button
                className="library-recent-open"
                onClick={() => onSelect(game)}
              >
                <strong>{game.title}</strong>
                <small>
                  {[
                    space !== "pc" && platformById(game.platformId)?.name,
                    formatRelative(new Date(item.lastPlayedAt!)),
                    index === 0 &&
                      item.playtime > 0 &&
                      formatPlaytime(item.playtime),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </small>
              </button>
              <button
                className="library-recent-play"
                aria-label={t("Continuar {title}", { title: game.title })}
                title={t("Continuar")}
                disabled={playing}
                onClick={() => onPlay(game)}
              >
                <Play size={18} fill="currentColor" />
              </button>
            </article>
          ))}
        </section>
      )}
      {library.length > 0 && (
        <div className="library-bar">
          {space !== "pc" && owned.length > 1 && (
            <div
              className="library-consoles"
              role="group"
              aria-label={t("Filtrar por plataforma")}
            >
              {[
                {
                  id: space === "all" ? "all" : "consoles",
                  name: space === "all" ? t("Todos") : t("Todos os consoles"),
                },
                ...owned,
              ].map((p) => (
                <button
                  key={p.id}
                  aria-pressed={platform === p.id}
                  onClick={() => setPlatform(p.id)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
          <div className="library-controls">
            <div
              className="library-filters"
              role="group"
              aria-label={t("Filtrar jogos")}
            >
              {[
                { id: "all", name: t("Todos os jogos") },
                { id: "favorites", name: t("Favoritos") },
                { id: "recent", name: t("Jogados recentemente") },
                { id: "unplayed", name: t("Nunca jogados") },
              ].map(({ id, name }) => (
                <button
                  key={id}
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="library-view">
              {/* Player counts come from the catalog, which the web build lacks. */}
              {!isWebPlay && (
                <select
                  aria-label={t("Filtrar por número de jogadores")}
                  value={players}
                  onChange={(e) =>
                    setPlayers(e.target.value as PlayersFilter | "all")
                  }
                >
                  <option value="all">
                    {t("Qualquer número de jogadores")}
                  </option>
                  {playersFilters.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label={t("Ordenar jogos")}
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as (typeof sorts)[number]);
                  remember("lince-library-sort", e.target.value);
                }}
              >
                <option value="recent">{t("Adicionados recentemente")}</option>
                <option value="lastPlayed">{t("Última partida")}</option>
                <option value="title">{t("Título A–Z")}</option>
                <option value="played">{t("Mais jogados")}</option>
              </select>
              <div className="library-layout">
                <button
                  aria-pressed={layout === "grid"}
                  aria-label={t("Visualização em grade")}
                  onClick={() => chooseLayout("grid")}
                >
                  <LayoutGrid size={17} />
                </button>
                <button
                  aria-pressed={layout === "list"}
                  aria-label={t("Visualização em lista")}
                  onClick={() => chooseLayout("list")}
                >
                  <List size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {isPending || (players !== "all" && counts.isPending) ? (
        <PageLoading embedded label={t("Abrindo sua coleção…")} />
      ) : visible.length && isRemote ? (
        <div className="cover-grid">
          {visible.map((x) => (
            <Capsule
              key={x.item.id}
              game={x.game}
              cover
              detail={
                platforms.find((p) => p.id === x.game.platformId)?.shortName
              }
              onClick={() => onSelect(x.game)}
            />
          ))}
        </div>
      ) : visible.length ? (
        <div className={`library-shelves ${layout}`}>
          {shelves.map((shelf) => (
            <section className="library-shelf" key={shelf.id}>
              {shelf.name && (
                <h2>
                  <button onClick={() => setPlatform(shelf.id)}>
                    {shelf.name}
                  </button>{" "}
                  <small>{shelf.games.length}</small>
                </h2>
              )}
              <div className={layout === "grid" ? "games-grid" : undefined}>
                {shelf.games.map((x) => (
                  <div
                    key={x.item.id}
                    className="library-card"
                    onKeyDown={(event) => {
                      if (event.key === "Delete" && !isRemote) setRemoving(x);
                    }}
                  >
                    {layout === "grid" ? (
                      <GameCard
                        game={x.game}
                        item={x.item}
                        platform={platform === "all"}
                        onClick={() => onSelect(x.game)}
                        onMenu={(left, top) =>
                          setMenu({ entry: x, x: left, y: top })
                        }
                      />
                    ) : (
                      <LibraryRow
                        entry={x}
                        console={platform === "all"}
                        onClick={() => onSelect(x.game)}
                        onMenu={(left, top) =>
                          setMenu({ entry: x, x: left, y: top })
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="library-empty">
          <h2>
            {inSpace.length
              ? t("Nenhum jogo nesta seleção.")
              : space === "pc"
                ? t("Você ainda não tem jogos de PC")
                : space === "consoles"
                  ? t("Você ainda não tem jogos de console")
                  : t("Sua biblioteca está vazia")}
          </h2>
          <p>
            {inSpace.length
              ? t("Tente outro nome ou remova os filtros.")
              : t(
                  "Encontre jogos no catálogo ou importe seus arquivos para começar.",
                )}
          </p>
          <div className="empty-actions">
            <button
              className="button primary"
              onClick={() => {
                if (inSpace.length) {
                  setQuery("");
                  if (space === "consoles") setPlatform("consoles");
                  setFilter("all");
                  setPlayers("all");
                } else onImport();
              }}
            >
              {inSpace.length ? (
                t("Limpar filtros")
              ) : (
                <>
                  <FolderOpen size={17} /> {t("Adicionar jogo")}
                </>
              )}
            </button>
            {!inSpace.length && !isWebPlay && (
              <button className="button outline" onClick={onDiscover}>
                {t("Abrir catálogo")}
              </button>
            )}
          </div>
        </div>
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={closeMenu}
          items={[
            {
              label: t("Abrir"),
              icon: <Play size={15} />,
              onSelect: () => onSelect(menu.entry.game),
            },
            // The web build's list games aren't the player's to remove.
            ...(isRemote || menu.entry.item.sourceProvider === "web-list"
              ? []
              : [
                  {
                    label: t("Remover…"),
                    icon: <Trash2 size={15} />,
                    danger: true,
                    onSelect: () => setRemoving(menu.entry),
                  },
                ]),
          ]}
        />
      )}
      {removing && (
        <RemoveGameDialog
          entry={removing}
          onClose={() => setRemoving(undefined)}
          onRemoved={() => setRemoving(undefined)}
        />
      )}
    </div>
  );
}

/** One game in the list: its box, name, time played and last session. */
function LibraryRow({
  entry: { game, item },
  console: named,
  onClick,
  onMenu,
}: {
  entry: LibraryGame;
  /** Names the console, where the shelf doesn't. */
  console: boolean;
  onClick: () => void;
  onMenu: (x: number, y: number) => void;
}) {
  return (
    <button
      className="library-row"
      onClick={onClick}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
    >
      <GameArtwork game={game} loading="lazy" />
      <strong>{game.title}</strong>
      <span className="library-row-console">
        {named && platformById(game.platformId)?.name}
      </span>
      <span>
        {item.playtime ? formatPlaytime(item.playtime) : t("Não jogado")}
      </span>
      <span className="library-row-when">
        {item.lastPlayedAt && formatRelative(new Date(item.lastPlayedAt))}
      </span>
      <span className="library-row-heart">
        {item.favorite && (
          <Heart
            size={14}
            fill="currentColor"
            role="img"
            aria-label={t("Favorito")}
          />
        )}
      </span>
    </button>
  );
}
