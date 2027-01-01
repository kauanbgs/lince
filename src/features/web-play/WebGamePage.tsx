// A game's page in the web build: the desktop GamePage's layout, without the
// parts that need the PC (saves, mods, emulator setup, downloads).
import { useState } from "react";
import { Play, Scale, Trash2 } from "lucide-react";
import { FavoriteIcon } from "../../components/FavoriteIcon";
import { GameArtwork } from "../../components/GameArtwork";
import { RemoveGameDialog } from "../../components/RemoveGameDialog";
import { platformById } from "../../db/platforms";
import { bridge } from "../../services/bridge";
import type { LibraryGame } from "../../types";
import { formatRelative } from "../../utils/format";
import { failed } from "../../utils/notice";
import { t } from "../../i18n";
import "../games/GamePage.css";
import "./WebPlay.css";
import { GameAbout, useDressed } from "./desktop/GameAbout";
import { webCredits } from "./library";

export function WebGamePage({
  entry,
  onPlay,
  onRemoved,
  refresh,
  notify,
}: {
  entry: LibraryGame;
  onPlay: () => void;
  onRemoved: () => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}) {
  const { item } = entry;
  const game = useDressed(entry.game);
  const [remove, setRemove] = useState(false);
  const credits = webCredits(item.id);
  const platform = platformById(game.platformId);
  const toggleFavorite = () =>
    bridge
      .favorite(item.id, !item.favorite)
      .then(refresh)
      .catch((e) => notify(failed(e)));

  return (
    <div className="game-page">
      <div className="game-hero">
        <GameArtwork game={game} hero />
        <div className="game-hero-content">
          <h2>{game.title}</h2>
          <p>
            {[platform?.name, game.year || null, game.developer]
              .filter(Boolean)
              .join(", ")}
          </p>
          <div className="detail-badges">
            {credits?.license && (
              <span className="detail-badge">
                <Scale size={13} /> {credits.license}
              </span>
            )}
            {credits?.local && (
              <span className="detail-badge">{t("Do seu computador")}</span>
            )}
          </div>
        </div>
      </div>
      <div className="hero-panel">
        <div className="hero-panel-content">
          <p>
            {item.lastPlayedAt
              ? t("Jogou pela última vez {when}", {
                  when: formatRelative(new Date(item.lastPlayedAt)),
                })
              : t("Você ainda não jogou")}
          </p>
          <p>
            {item.playtime
              ? t("{hours}h {minutes}min de jogo", {
                  hours: Math.floor(item.playtime / 3600),
                  minutes: Math.floor((item.playtime % 3600) / 60),
                })
              : t("Roda direto no navegador, sem instalar e sem conta")}
          </p>
        </div>
        <div className="hero-panel-actions">
          <button className="button primary play-button" onClick={onPlay}>
            <Play size={16} fill="currentColor" />
            {t("Jogar")}
          </button>
          {credits?.local && (
            <button
              className="button outline"
              aria-label={t("Remover jogo")}
              title={t("Remover jogo")}
              onClick={() => setRemove(true)}
            >
              <Trash2 size={16} />
            </button>
          )}
          <button
            className={`button outline ${item.favorite ? "favorited" : ""}`}
            aria-label={
              item.favorite ? t("Remover dos favoritos") : t("Favoritar jogo")
            }
            title={
              item.favorite ? t("Remover dos favoritos") : t("Favoritar jogo")
            }
            onClick={() => void toggleFavorite()}
          >
            <FavoriteIcon on={item.favorite} size={16} />
          </button>
        </div>
      </div>
      <GameAbout
        game={game}
        source={credits?.source}
        license={credits?.license}
        about={
          credits?.local
            ? t(
                "Jogo aberto do seu computador. O arquivo fica só neste navegador.",
              )
            : t(
                "Jogo homebrew de {platform}, feito por fãs e distribuído com licença aberta.",
                { platform: platform?.name ?? game.platformId },
              )
        }
      />
      {remove && (
        <RemoveGameDialog
          entry={entry}
          onClose={() => setRemove(false)}
          onRemoved={() => {
            setRemove(false);
            onRemoved();
          }}
        />
      )}
    </div>
  );
}
