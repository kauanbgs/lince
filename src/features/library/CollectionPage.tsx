import { librarySpaces, useGameScope } from "../../hooks/useGameScope";
import { PageHeader } from "../../components/PageHeader";
import { PageLoading } from "../../components/PageLoading";
import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Plus,
  Heart,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Library,
  FolderOpen,
  Play,
  Trash2,
} from "lucide-react";
import { GameCard } from "../../components/GameCard";
import { ContextMenu } from "../../components/ContextMenu";
import { RemoveGameDialog } from "../../components/RemoveGameDialog";
import { Capsule } from "../../components/Capsule";
import { isRemote } from "../../services/transport";
import { isWebPlay } from "../../services/webPlay";
import { SpaceSwitch } from "../../components/SpaceSwitch";
import {
  matchesPlatform,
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
}: Props) {
  const [filter, setFilter] = useState("all"),
    [layout, setLayout] = useState("grid"),
    [sort, setSort] = useState("recent"),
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
                ? (b.item.lastPlayedAt ?? "").localeCompare(
                    a.item.lastPlayedAt ?? "",
                  )
                : b.item.addedAt.localeCompare(a.item.addedAt),
        ),
    [library, filter, platform, players, counts.data, query, sort],
  );
  const space: Space | "all" = platform === "all" ? "all" : spaceOf(platform);
  const inSpace = library.filter((x) =>
    space === "all" ? true : spaceOf(x.game.platformId) === space,
  );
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
    <div className="page-content">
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
      <div className="library-toolbar">
        <div className="filter-tabs">
          <button
            className={filter === "all" ? "selected" : ""}
            onClick={() => setFilter("all")}
          >
            {t("Todos os jogos")} <span>{inSpace.length}</span>
          </button>
          <button
            className={filter === "favorites" ? "selected" : ""}
            onClick={() => setFilter("favorites")}
          >
            <Heart size={14} /> {t("Favoritos")}
          </button>
          <button
            className={filter === "recent" ? "selected" : ""}
            onClick={() => setFilter("recent")}
          >
            {t("Jogados recentemente")}
          </button>
          <button
            className={filter === "unplayed" ? "selected" : ""}
            onClick={() => setFilter("unplayed")}
          >
            {t("Nunca jogados")}{" "}
            <span>{inSpace.filter((x) => !x.item.lastPlayedAt).length}</span>
          </button>
        </div>
        <div className="toolbar-right">
          <SlidersHorizontal size={15} />
          {space !== "pc" && (
            <select
              aria-label={t("Filter by platform")}
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              {space === "all" ? (
                <option value="all">{t("Todas as plataformas")}</option>
              ) : (
                <option value="consoles">{t("Todos os consoles")}</option>
              )}
              {owned.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          {/* Player counts come from the catalog, which the web build lacks. */}
          {!isWebPlay && (
            <select
              aria-label={t("Filtrar por número de jogadores")}
              value={players}
              onChange={(e) =>
                setPlayers(e.target.value as PlayersFilter | "all")
              }
            >
              <option value="all">{t("Qualquer número de jogadores")}</option>
              {playersFilters.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label={t("Sort games")}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="recent">{t("Adicionados recentemente")}</option>
            <option value="lastPlayed">{t("Última partida")}</option>
            <option value="title">{t("Título A–Z")}</option>
            <option value="played">{t("Mais jogados")}</option>
          </select>
          <div className="view-toggle">
            <button
              className={layout === "grid" ? "selected" : ""}
              aria-label={t("Grid view")}
              onClick={() => setLayout("grid")}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              className={layout === "list" ? "selected" : ""}
              aria-label={t("List view")}
              onClick={() => setLayout("list")}
            >
              <List size={17} />
            </button>
          </div>
        </div>
      </div>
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
              <div className={layout === "grid" ? "games-grid" : "games-list"}>
                {shelf.games.map((x) => (
                  <div
                    key={x.item.id}
                    className="library-card"
                    onKeyDown={(event) => {
                      if (event.key === "Delete" && !isRemote) setRemoving(x);
                    }}
                  >
                    <GameCard
                      game={x.game}
                      item={x.item}
                      platform={platform === "all"}
                      framed={
                        layout === "grid" &&
                        (platform === "all" || platform === "consoles")
                      }
                      onClick={() => onSelect(x.game)}
                      onMenu={(left, top) =>
                        setMenu({ entry: x, x: left, y: top })
                      }
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="large-icon">
            <Library size={34} />
          </div>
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
