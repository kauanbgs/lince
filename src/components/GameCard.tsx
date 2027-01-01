import type { CSSProperties } from "react";
import { Download, Heart } from "lucide-react";
import type { GameMetadata, LibraryItem } from "../types";
import { boxRatio, platformById } from "../db/platforms";
import { GameArtwork } from "./GameArtwork";
import { t } from "../i18n";
import { formatPlaytime } from "../utils/format";

/** The game's box in the shape its system sold it in, with the title below.
 * Where systems mix, every box sits whole in a square frame of one size. */
export function GameCard({
  game,
  item,
  downloadAvailable = false,
  platform = true,
  framed = platform,
  note,
  onClick,
  onMenu,
}: {
  game: GameMetadata;
  item?: LibraryItem;
  downloadAvailable?: boolean;
  /** Names the system; off where the page or row already says it. */
  platform?: boolean;
  /** Same-size squares, for a list with boxes of several systems. */
  framed?: boolean;
  /** A short line under the title, such as why the game is suggested. */
  note?: string;
  onClick: () => void;
  /** Right-click or the menu key: actions for this game at that point. */
  onMenu?: (x: number, y: number) => void;
}) {
  const ratio = framed ? 1 : boxRatio(game.platformId);
  const details = [
    platform && platformById(game.platformId)?.shortName,
    item
      ? item.playtime
        ? formatPlaytime(item.playtime)
        : t("Não jogado")
      : game.year || null,
  ].filter(Boolean);
  return (
    <button
      className="game-card"
      data-game={game.id}
      style={
        {
          "--box-w": Math.sqrt(ratio).toFixed(3),
          "--box-ratio": ratio,
        } as CSSProperties
      }
      onClick={onClick}
      onContextMenu={
        onMenu &&
        ((event) => {
          event.preventDefault();
          onMenu(event.clientX, event.clientY);
        })
      }
    >
      <GameArtwork game={game} framed={framed} loading="lazy" />
      <span className="game-card-content">
        <span className="game-card-title">{game.title}</span>
        {note && <small className="game-card-note">{note}</small>}
        <span className="game-card-specifics">
          <span>{details.join(", ")}</span>
          {item?.favorite && (
            <Heart
              size={12}
              fill="currentColor"
              role="img"
              aria-label={t("Favorito")}
            />
          )}
          {!item && downloadAvailable && (
            <Download
              size={13}
              role="img"
              aria-label={t("Download disponível")}
            >
              <title>{t("Download disponível")}</title>
            </Download>
          )}
        </span>
      </span>
    </button>
  );
}
