import { useMemo, useState, type ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Check, Download } from "lucide-react";
import { GameArtwork } from "../../components/GameArtwork";
import { GameCard } from "../../components/GameCard";
import { Shelf } from "../../components/Shelf";
import { useDownloadAvailability } from "../../hooks/useDownloadAvailability";
import { metadataProvider } from "../../providers/metadata/LaunchboxMetadataProvider";
import type {
  CatalogGenre,
  CatalogRequest,
  PlayersFilter,
} from "../../providers/metadata/types";
import { platformById, type Space } from "../../db/platforms";
import type { GameMetadata, LibraryItem, Platform } from "../../types";
import { genreName, genreNames } from "../../utils/genres";
import { t } from "../../i18n";

type Sort = NonNullable<CatalogRequest["sort"]>;
const DAY = 86400000;
const FEATURED = 5;
/** The genres each space is known for, by their names in the catalog. */
const tiles: Record<Space, string[]> = {
  pc: [
    "Action",
    "Role-Playing",
    "Shooter",
    "Strategy",
    "Horror",
    "Racing",
    "Adventure",
    "Construction and Management Simulation",
  ],
  consoles: [
    "Platform",
    "Role-Playing",
    "Fighting",
    "Racing",
    "Action",
    "Shooter",
    "Beat 'em Up",
    "Sports",
  ],
};

const browse = (
  space: Space,
  sort: Sort,
  genre?: number,
  players?: PlayersFilter,
) => ({
  queryKey: ["catalog", "showcase", space, sort, genre, players],
  queryFn: async () =>
    (await metadataProvider.browse("", space, 1, genre, sort, players)).games,
  retry: false,
  staleTime: DAY,
});

/** What the catalog opens on: a few games to look at, then ways in. */
export function Showcase({
  space,
  genres,
  consoles,
  owned,
  onSelect,
  onGenre,
  onConsole,
  onSort,
  onPlayers,
}: {
  space: Space;
  genres: CatalogGenre[];
  consoles: Platform[];
  owned: Map<string, LibraryItem>;
  onSelect: (game: GameMetadata) => void;
  onGenre: (id: number) => void;
  onConsole: (id: string) => void;
  onSort: (sort: Sort) => void;
  onPlayers: (players: PlayersFilter) => void;
}) {
  // New games lead on the PC; consoles have none, so the most loved do.
  const lead = useQuery(browse(space, space === "pc" ? "recent" : "rating"));
  const rated = useQuery(browse(space, "rating"));
  const together = useQuery(browse(space, "popular", undefined, "coop"));
  const featured = useMemo(
    () => pickFeatured(lead.data ?? [], owned),
    // Adding a game to the library must not swap what is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lead.data],
  );
  const shown = useMemo(
    () => [lead, rated, together].flatMap((x) => x.data ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lead.data, rated.data, together.data],
  );
  const downloads = useDownloadAvailability(shown);
  const shelf = (title: string, games: GameMetadata[], onAll: () => void) =>
    games.length > 0 && (
      <Section title={title} onAll={onAll}>
        <Shelf>
          {games.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              item={owned.get(game.id)}
              platform={space === "consoles"}
              downloadAvailable={downloads.has(game.title)}
              onClick={() => onSelect(game)}
            />
          ))}
        </Shelf>
      </Section>
    );
  return (
    <div className="showcase">
      {lead.isPending ? (
        <div className="showcase-hero" aria-hidden="true" />
      ) : (
        featured.length > 0 && (
          <Featured
            games={featured}
            owned={owned}
            downloads={downloads}
            onSelect={onSelect}
          />
        )
      )}
      {space === "pc" &&
        shelf(t("Lançamentos"), lead.data ?? [], () => onSort("recent"))}
      {space === "consoles" && consoles.length > 1 && (
        <Section title={t("Escolha um console")}>
          <div className="showcase-consoles">
            {consoles.map((console) => (
              <button key={console.id} onClick={() => onConsole(console.id)}>
                {console.name}
              </button>
            ))}
          </div>
        </Section>
      )}
      <GenreTiles space={space} genres={genres} onGenre={onGenre} />
      {shelf(t("Melhor avaliados"), rated.data ?? [], () => onSort("rating"))}
      {shelf(t("Para jogar junto"), together.data ?? [], () =>
        onPlayers("coop"),
      )}
    </div>
  );
}

/** Games with wide art the player doesn't have yet, a new set each day. */
function pickFeatured(games: GameMetadata[], owned: Map<string, unknown>) {
  const pool = games.filter((x) => x.backgroundUrl && !owned.has(x.id));
  const sets = Math.max(1, Math.floor(pool.length / FEATURED));
  const start = (Math.floor(Date.now() / DAY) % sets) * FEATURED;
  return pool.slice(start, start + FEATURED);
}

function Section({
  title,
  onAll,
  children,
}: {
  title: string;
  onAll?: () => void;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="section-head">
        <h2 className="home-section-title">{title}</h2>
        {onAll && (
          <button className="section-link" onClick={onAll}>
            {t("Ver todos")}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** One game in full, and the others beside it waiting for a click. */
function Featured({
  games,
  owned,
  downloads,
  onSelect,
}: {
  games: GameMetadata[];
  owned: Map<string, LibraryItem>;
  downloads: Set<string>;
  onSelect: (game: GameMetadata) => void;
}) {
  const [index, setIndex] = useState(0);
  const game = games[index] ?? games[0];
  return (
    <section className="showcase-hero" aria-label={t("Em destaque")}>
      {/* The key restarts the fade when another game takes the place. */}
      <div className="showcase-art" key={game.id} aria-hidden="true">
        <GameArtwork game={game} hero loading="eager" />
      </div>
      <div className="showcase-text">
        <h1>{game.title}</h1>
        <p>
          {[
            platformById(game.platformId)?.name,
            game.year || null,
            game.developer,
          ]
            .filter(Boolean)
            .join(", ")}
          <br />
          {genreNames(game.genre)}
        </p>
        <div>
          <button className="button primary" onClick={() => onSelect(game)}>
            {t("Ver jogo")}
          </button>
          {owned.has(game.id) ? (
            <span>
              <Check size={15} /> {t("Na biblioteca")}
            </span>
          ) : (
            downloads.has(game.title) && (
              <span>
                <Download size={15} /> {t("Download disponível")}
              </span>
            )
          )}
        </div>
      </div>
      {games.length > 1 && (
        <div className="showcase-picks">
          {games.map((x, i) => (
            <button
              key={x.id}
              aria-pressed={x === game}
              onClick={() => setIndex(i)}
            >
              <GameArtwork game={x} loading="eager" />
              <span>{x.title}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Each genre over the art of one of its games, never the same one twice. */
function GenreTiles({
  space,
  genres,
  onGenre,
}: {
  space: Space;
  genres: CatalogGenre[];
  onGenre: (id: number) => void;
}) {
  const shown = tiles[space].flatMap(
    (name) => genres.find((g) => g.name === name) ?? [],
  );
  const results = useQueries({
    queries: shown.map((genre) => browse(space, "rating", genre.id)),
  });
  if (!shown.length) return null;
  const used = new Set<string>();
  const art = results.map((result) => {
    const game = result.data?.find(
      (x) => x.backgroundUrl && !used.has(x.backgroundUrl),
    );
    if (game?.backgroundUrl) used.add(game.backgroundUrl);
    return game;
  });
  return (
    <Section title={t("Explorar por gênero")}>
      <div className="showcase-genres">
        {shown.map((genre, i) => (
          <button key={genre.id} onClick={() => onGenre(genre.id)}>
            {art[i] && <GameArtwork game={art[i]} hero loading="lazy" />}
            <span>{genreName(genre.name)}</span>
          </button>
        ))}
      </div>
    </Section>
  );
}
