import { isCatalogGame } from "../providers/metadata/LaunchboxMetadataProvider";
import { memo, useState, type SyntheticEvent } from "react";
import type { GameMetadata } from "../types";
import { Artwork } from "./Artwork";
import { ImageOff } from "lucide-react";
import { t } from "../i18n";
import { useCover } from "../utils/cover";
/** Covers already shown once: they are at hand, so they skip the fade. */
const seen = new Set<string>();
export const GameArtwork = memo(
  function GameArtwork({
    game,
    hero = false,
    framed = false,
    loading,
  }: {
    game: GameMetadata;
    hero?: boolean;
    /** Shows the whole box over a blur of itself instead of cropping it. */
    framed?: boolean;
    loading?: "lazy" | "eager";
  }) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const cover = useCover(game);
    const url = hero ? (game.backgroundUrl ?? cover.url) : cover.url;
    if (url && failedUrl !== url) {
      const fade = {
        "data-cover": seen.has(url) ? "ready" : "loading",
        onLoad: (event: SyntheticEvent<HTMLImageElement>) => {
          const image = event.currentTarget;
          if (image.dataset.cover === "loading") image.dataset.cover = "shown";
          seen.add(url);
        },
      };
      return (
        <div
          className={`artwork remote-artwork ${hero ? "remote-hero" : ""} ${framed ? "framed-artwork" : ""}`}
        >
          {framed && (
            <img
              {...fade}
              className="artwork-fill"
              src={url}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
            />
          )}
          <img
            {...fade}
            src={url}
            alt={hero ? "" : t("Capa de {title}", { title: game.title })}
            loading={loading ?? (hero ? "eager" : "lazy")}
            decoding="async"
            referrerPolicy="no-referrer"
            fetchPriority={hero && loading !== "lazy" ? "high" : "auto"}
            draggable={false}
            onError={() => {
              if (url !== cover.url || !cover.failed()) setFailedUrl(url);
            }}
          />
        </div>
      );
    }
    if (!isCatalogGame(game) && game.artwork !== "neutral")
      return <Artwork kind={game.artwork} title={!hero} />;
    return (
      <div className="artwork missing-artwork">
        <ImageOff size={hero ? 54 : 32} />
        <span>{hero ? "" : game.title}</span>
        <small>{t("Imagem indisponível")}</small>
      </div>
    );
  },
  (a, b) =>
    a.hero === b.hero &&
    a.framed === b.framed &&
    a.loading === b.loading &&
    a.game.title === b.game.title &&
    a.game.artwork === b.game.artwork &&
    a.game.metadataProvider === b.game.metadataProvider &&
    a.game.coverUrl === b.game.coverUrl &&
    a.game.steamCoverUrl === b.game.steamCoverUrl &&
    (!a.hero || a.game.backgroundUrl === b.game.backgroundUrl),
);
