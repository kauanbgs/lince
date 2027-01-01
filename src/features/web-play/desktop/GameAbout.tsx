// What the catalog knows of a game, under its page's header: pictures, text
// and facts. Shared by games in the library and games still to get.
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { platformById } from "../../../db/platforms";
import { t } from "../../../i18n";
import { metadataProvider } from "../../../providers/metadata/LaunchboxMetadataProvider";
import type { GameMetadata } from "../../../types";
import { genreNames } from "../../../utils/genres";
import { GameMedia } from "../../games/GameMedia";
import "../../games/GamePage.css";

/** A catalog game in full, by its number; nothing while it has none. */
export function useCatalogGame(id?: number) {
  return useQuery({
    queryKey: ["catalog-game", id],
    queryFn: () => metadataProvider.getGame(`lb-${id}`),
    enabled: id !== undefined,
    staleTime: Infinity,
    retry: false,
  });
}

/** A library game with what its catalog entry adds. */
export function useDressed(game: GameMetadata): GameMetadata {
  const { data } = useCatalogGame(game.externalId);
  return data
    ? { ...data, id: game.id, title: game.title, coverUrl: game.coverUrl }
    : game;
}

export function GameAbout({
  game,
  about,
  source,
  license,
  children,
}: {
  game: GameMetadata;
  /** Said when nobody described the game. */
  about?: string;
  /** Where an open-licensed game comes from. */
  source?: string;
  license?: string;
  /** What comes before the pictures. */
  children?: ReactNode;
}) {
  const [lightbox, setLightbox] = useState<number>();
  const gallery = (game.screenshots ?? []).map((src, i) => ({
    src,
    caption: t("{title} · imagem {number}", {
      title: game.title,
      number: i + 1,
    }),
    referrer: "no-referrer" as const,
  }));
  const step = (delta: number) =>
    setLightbox((index) =>
      index === undefined
        ? index
        : (index + delta + gallery.length) % gallery.length,
    );
  const catalog = game.metadataProvider === "launchbox";
  const facts: [string, ReactNode][] = [
    [t("Plataforma"), platformById(game.platformId)?.name ?? game.platformId],
    [t("Lançamento"), game.year || t("Desconhecido")],
    [t("Gênero"), game.genre ? genreNames(game.genre) : t("Desconhecido")],
    [t("Desenvolvedora"), game.developer || t("Desconhecida")],
  ];
  if (game.publisher) facts.push([t("Publicadora"), game.publisher]);
  if (game.maxPlayers) facts.push([t("Jogadores"), game.maxPlayers]);
  if (game.rating) facts.push([t("Avaliação"), `${game.rating}/100`]);
  if (license) facts.push([t("Licença"), license]);
  return (
    <div className="detail-body">
      <div className="detail-layout">
        <div className="detail-main">
          {children}
          {(gallery.length > 0 || Boolean(game.trailers?.length)) && (
            <GameMedia
              game={game}
              images={gallery}
              onImage={setLightbox}
              onTrailer={(id) =>
                window.open(
                  `https://www.youtube.com/watch?v=${id}`,
                  "_blank",
                  "noopener",
                )
              }
            />
          )}
          <div className="overview">
            <div>
              <h2>{t("Sobre o jogo")}</h2>
              <p className="web-about">
                {game.description ||
                  about ||
                  (catalog
                    ? t(
                        "A descrição está na página do jogo no LaunchBox Games Database.",
                      )
                    : t("Ainda não há sinopse disponível para este jogo."))}
              </p>
              {source && (
                <a
                  className="metadata-source"
                  href={source}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Ver o projeto original")} <ExternalLink size={14} />
                </a>
              )}
              {catalog && (
                <a
                  className="metadata-source"
                  href={game.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Dados e imagens do")} {t("LaunchBox Games Database")}{" "}
                  <ExternalLink size={14} />
                </a>
              )}
            </div>
          </div>
        </div>
        <aside className="detail-aside">
          <section className="detail-aside-card">
            <h2>{t("Informações do jogo")}</h2>
            <dl>
              {facts.map(([name, value]) => (
                <div key={name} className="web-fact">
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
      {lightbox !== undefined && gallery[lightbox] && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={gallery[lightbox].caption}
          tabIndex={-1}
          ref={(node) => node?.focus()}
          onClick={() => setLightbox(undefined)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setLightbox(undefined);
            if (event.key === "ArrowLeft") step(-1);
            if (event.key === "ArrowRight") step(1);
          }}
        >
          <img
            src={gallery[lightbox].src}
            alt={gallery[lightbox].caption}
            referrerPolicy="no-referrer"
            onClick={(event) => event.stopPropagation()}
          />
          <p>
            {gallery[lightbox].caption} · {lightbox + 1}/{gallery.length}
          </p>
        </div>
      )}
    </div>
  );
}
