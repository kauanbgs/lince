import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, Play } from "lucide-react";
import { GameArtwork } from "../../components/GameArtwork";
import { GameCard } from "../../components/GameCard";
import { PlayTogether } from "../../components/PlayTogether";
import { Shelf } from "../../components/Shelf";
import { useDownloadAvailability } from "../../hooks/useDownloadAvailability";
import {
  metadataProvider,
  catalogStatus,
} from "../../providers/metadata/LaunchboxMetadataProvider";
import {
  recommendationOpened,
  recommendations,
  recommendationsSeen,
} from "../../services/recommendations";
import { hasBackend } from "../../services/transport";
import { useGameScope } from "../../hooks/useGameScope";
import { platformById, spaceOf, type Space } from "../../db/platforms";
import type { GameMetadata, LibraryGame } from "../../types";
import { formatPlaytime, formatRelative } from "../../utils/format";
import { t } from "../../i18n";
import "./HomePage.css";

interface Props {
  library: LibraryGame[];
  /** A game is open right now, so no other can start. */
  playing: boolean;
  onSelect: (game: GameMetadata) => void;
  /** Opens the game's page and starts it. */
  onPlay: (game: GameMetadata) => void;
  onImport: () => void;
  onLibrary: (space: Space) => void;
  onDiscover: (space: Space) => void;
  onPhone: () => void;
  onParty: () => void;
  onFriends: () => void;
}
const spaces: { id: Space; library: string; trending: string }[] = [
  {
    id: "pc",
    library: t("Seus jogos de PC"),
    trending: t("Populares no PC"),
  },
  {
    id: "consoles",
    library: t("Seus jogos de console"),
    trending: t("Populares nos consoles"),
  },
];

export function HomePage({
  library,
  playing,
  onSelect,
  onPlay,
  onImport,
  onLibrary,
  onDiscover,
  onPhone,
  onParty,
  onFriends,
}: Props) {
  const { scope, spaces: shown } = useGameScope();
  // Last played first, then the games still waiting for a first session.
  const recent = useMemo(
    () =>
      [...library].sort((a, b) =>
        (b.item.lastPlayedAt ?? "").localeCompare(a.item.lastPlayedAt ?? ""),
      ),
    [library],
  );
  const status = useQuery({
    queryKey: ["catalog-status"],
    queryFn: catalogStatus,
    refetchInterval: (query) =>
      ["building", "missing"].includes(query.state.data?.state ?? "")
        ? 1000
        : false,
    retry: false,
  });
  const ready = status.data?.configured === true;
  return (
    <div className="page-content home">
      {recent[0] ? (
        <Continue
          entry={recent[0]}
          playing={playing}
          onPlay={onPlay}
          onSelect={onSelect}
        />
      ) : (
        <section className="home-start">
          <h1>{t("Adicione seu primeiro jogo")}</h1>
          <p>
            {scope === "classics"
              ? t("Escolha a ROM de um console ou procure um jogo no catálogo.")
              : scope === "pc"
                ? t(
                    "Escolha um jogo instalado neste computador ou procure um no catálogo.",
                  )
                : t(
                    "Escolha um jogo instalado neste computador, a ROM de um console, ou procure um no catálogo.",
                  )}
          </p>
          <div>
            <button className="button primary" onClick={onImport}>
              <FolderOpen size={16} /> {t("Adicionar jogo")}
            </button>
            <button
              className="button outline"
              onClick={() => onDiscover(shown[0])}
            >
              {t("Abrir catálogo")}
            </button>
          </div>
        </section>
      )}
      {spaces.map((space) => {
        const games = recent.filter(
          (x) => spaceOf(x.game.platformId) === space.id,
        );
        return (
          games.length > 0 && (
            <section className="home-shelf" key={space.id}>
              <div className="section-head">
                <h2 className="home-section-title">
                  {space.library} <small>{games.length}</small>
                </h2>
                <button
                  className="section-link"
                  onClick={() => onLibrary(space.id)}
                >
                  {t("Ver todos")}
                </button>
              </div>
              <Shelf>
                {games.slice(0, 16).map(({ game, item }) => (
                  <GameCard
                    key={item.id}
                    game={game}
                    item={item}
                    platform={space.id === "consoles"}
                    onClick={() => onSelect(game)}
                  />
                ))}
              </Shelf>
            </section>
          )
        );
      })}
      <PlayTogether onPhone={onPhone} onParty={onParty} onFriends={onFriends} />
      {ready ? (
        spaces
          .filter((space) => shown.includes(space.id))
          .map((space) => (
            <Trending
              key={space.id}
              space={space.id}
              title={space.trending}
              library={library}
              onSelect={onSelect}
              onDiscover={onDiscover}
            />
          ))
      ) : (
        <div className="empty-panel">
          <p>{t("O catálogo aparece aqui quando estiver pronto.")}</p>
          <button
            className="button outline"
            onClick={() => onDiscover(shown[0])}
          >
            {t("Abrir catálogo")}
          </button>
        </div>
      )}
    </div>
  );
}

/** The game the player was last in, one click from starting again. */
function Continue({
  entry: { game, item },
  playing,
  onPlay,
  onSelect,
}: {
  entry: LibraryGame;
  playing: boolean;
  onPlay: (game: GameMetadata) => void;
  onSelect: (game: GameMetadata) => void;
}) {
  return (
    <section className="home-continue">
      {game.backgroundUrl && (
        <div className="home-continue-art" aria-hidden="true">
          <GameArtwork game={game} hero loading="eager" />
        </div>
      )}
      <div className="home-continue-text">
        <h1>{game.title}</h1>
        <p>
          {platformById(game.platformId)?.name}
          {item.lastPlayedAt
            ? `, ${t("jogado {when}", { when: formatRelative(new Date(item.lastPlayedAt)) })}`
            : ""}
          {item.playtime
            ? `, ${t("{time} no total", { time: formatPlaytime(item.playtime) })}`
            : ""}
        </p>
        <div>
          <button
            className="button primary play-button"
            disabled={playing}
            onClick={() => onPlay(game)}
          >
            <Play size={17} fill="currentColor" />
            {item.lastPlayedAt ? t("Continuar") : t("Jogar")}
          </button>
          <button className="button on-art" onClick={() => onSelect(game)}>
            {t("Ver jogo")}
          </button>
        </div>
      </div>
      {!game.backgroundUrl && (
        <div className="home-continue-box" aria-hidden="true">
          <GameArtwork game={game} loading="eager" />
        </div>
      )}
    </section>
  );
}

/** The plain popular list stands in where there is no taste to follow. */
async function popularGames(space: Space) {
  const mine = hasBackend ? await recommendations(space).catch(() => []) : [];
  if (mine.length) return mine;
  return (await metadataProvider.browse("", space)).games.slice(0, 16);
}

function Trending({
  space,
  title,
  library,
  onSelect,
  onDiscover,
}: {
  space: Space;
  title: string;
  library: LibraryGame[];
  onSelect: (game: GameMetadata) => void;
  onDiscover: (space: Space) => void;
}) {
  const had = library
    .map((x) => x.game.id)
    .sort()
    .join(",");
  const popular = useQuery({
    // A new game leaves the shelf at once; otherwise it holds still for a while.
    queryKey: ["catalog-home", "popular", space, had],
    queryFn: () => popularGames(space),
    retry: false,
    staleTime: 3600000,
    placeholderData: (previous) => previous,
  });
  const games = useMemo(() => popular.data ?? [], [popular.data]);
  const shelf = useRef<HTMLElement>(null);
  // Games count as shown only once the shelf is actually on screen.
  useEffect(() => {
    const element = shelf.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        recommendationsSeen(games.map((game) => game.id));
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [games]);
  const downloads = useDownloadAvailability(games);
  if (!games.length) return null;
  const owned = new Map(library.map((x) => [x.game.id, x.item]));
  return (
    <section ref={shelf} className="home-shelf">
      <div className="section-head">
        <h2 className="home-section-title">{title}</h2>
        <button className="section-link" onClick={() => onDiscover(space)}>
          {t("Ver catálogo")}
        </button>
      </div>
      <Shelf>
        {games.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            item={owned.get(game.id)}
            platform={space === "consoles"}
            downloadAvailable={downloads.has(game.title)}
            onClick={() => {
              recommendationOpened(game.id);
              onSelect(game);
            }}
          />
        ))}
      </Shelf>
    </section>
  );
}
