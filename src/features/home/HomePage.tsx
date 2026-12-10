import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Dices, Flame, Gamepad2, Library } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { GameCard } from "../../components/GameCard";
import { PlayTogether } from "../../components/PlayTogether";
import { RecommendationRows } from "../../components/RecommendationRows";
import { Shelf } from "../../components/Shelf";
import { useDownloadAvailability } from "../../hooks/useDownloadAvailability";
import {
  metadataProvider,
  catalogStatus,
} from "../../providers/metadata/LaunchboxMetadataProvider";
import type { PlayersFilter } from "../../providers/metadata/types";
import type { GameMetadata, LibraryGame } from "../../types";
import { t } from "../../i18n";
import launchBanner from "../../assets/lince-1-6-banner.webp";
import launchVideo from "../../assets/lince-1-6-banner.mp4";

interface Props {
  library: LibraryGame[];
  onSelect: (game: GameMetadata) => void;
  onImport: () => void;
  onLibrary: () => void;
  onDiscover: () => void;
  onDownloads: () => void;
  onPhone: () => void;
  onParty: () => void;
  onFriends: () => void;
  /** Opens this version's news. */
  onNews?: () => void;
}
type Category = "popular" | "multiplayer";
const categories: {
  id: Category;
  label: string;
  icon: LucideIcon;
  players?: PlayersFilter;
}[] = [
  { id: "popular", label: t("Em alta"), icon: Flame },
  {
    id: "multiplayer",
    label: t("Multiplayer"),
    icon: Gamepad2,
    players: "multi",
  },
];
export function HomePage({
  library,
  onSelect,
  onDiscover,
  onLibrary,
  onPhone,
  onParty,
  onFriends,
  onNews,
}: Props) {
  // The banner plays as a video; the still frame stands in when motion is
  // reduced or the video can't play (Linux without the H.264 codec).
  const [still, setStill] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [category, setCategory] = useState<Category>("popular");
  const current = categories.find((c) => c.id === category)!;
  const [surprising, setSurprising] = useState(false);
  const played = useMemo(
    () =>
      [...library]
        .filter((x) => x.item.lastPlayedAt)
        .sort((a, b) =>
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
  const shelf = useQuery({
    queryKey: ["catalog-home", "popular", current.players ?? null],
    queryFn: () =>
      metadataProvider.browse(
        "",
        "all",
        1,
        undefined,
        "popular",
        current.players,
      ),
    enabled: ready,
    retry: false,
    staleTime: 86400000,
  });
  const games = shelf.data?.games ?? [];
  const grid = games.slice(0, 12);
  const downloads = useDownloadAvailability(grid);
  const owned = new Map(library.map((x) => [x.game.id, x.item]));
  async function surprise() {
    setSurprising(true);
    try {
      const page = 1 + Math.floor(Math.random() * 40);
      const result = await metadataProvider.browse("", "all", page);
      const pick =
        result.games[Math.floor(Math.random() * result.games.length)];
      if (pick) onSelect(pick);
    } finally {
      setSurprising(false);
    }
  }
  return (
    <div className="page-content home">
      {/* The Lince 1.6 banner, always on top of the home page. */}
      <button
        className="hero hero-launch"
        onClick={() => onNews?.()}
        aria-label={t("Novo sistema: Lince 1.6. Ver as novidades")}
      >
        {still ? (
          <img src={launchBanner} alt="" />
        ) : (
          <video
            src={launchVideo}
            poster={launchBanner}
            autoPlay
            muted
            loop
            playsInline
            onError={() => setStill(true)}
          />
        )}
      </button>
      {library.length > 0 && (
        <section className="library-shelf" aria-label={t("Minha biblioteca")}>
          <div className="section-head">
            <h2 className="home-section-title">
              <Library size={20} aria-hidden="true" /> {t("Minha biblioteca")}
              <small>{library.length}</small>
            </h2>
            <button className="section-link" onClick={onLibrary}>
              {t("Ver tudo")}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <Shelf>
            {[...played, ...library.filter((x) => !x.item.lastPlayedAt)]
              .slice(0, 16)
              .map(({ game, item }) => (
                <GameCard
                  key={item.id}
                  game={game}
                  item={item}
                  onClick={() => onSelect(game)}
                />
              ))}
          </Shelf>
        </section>
      )}
      <PlayTogether onPhone={onPhone} onParty={onParty} onFriends={onFriends} />
      <RecommendationRows ready={ready} limit={3} onSelect={onSelect} />
      <div className="home-categories">
        <div role="tablist" aria-label={t("Categorias")}>
          {categories.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={category === c.id}
              className={`button ${category === c.id ? "primary" : "outline"}`}
              onClick={() => setCategory(c.id)}
            >
              <c.icon size={16} aria-hidden="true" /> {c.label}
            </button>
          ))}
        </div>
        <button
          className="button outline"
          disabled={!ready || surprising}
          onClick={() => void surprise()}
        >
          <Dices size={15} /> {t("Me surpreenda")}
        </button>
      </div>
      {ready && (
        <h2 className="home-section-title">
          <current.icon size={20} aria-hidden="true" /> {current.label}
        </h2>
      )}
      {ready ? (
        <div className="cards-grid">
          {shelf.isPending
            ? Array.from({ length: 8 }, (_, i) => (
                <div className="game-card skeleton" key={i} />
              ))
            : grid.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  item={owned.get(game.id)}
                  downloadAvailable={downloads.has(game.title)}
                  onClick={() => onSelect(game)}
                />
              ))}
        </div>
      ) : (
        <div className="empty-panel">
          <p>{t("O catálogo aparece aqui quando estiver pronto.")}</p>
          <button className="button outline" onClick={onDiscover}>
            {t("Abrir catálogo")}
          </button>
        </div>
      )}
    </div>
  );
}
