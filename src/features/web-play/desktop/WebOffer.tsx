// The page of a game that is not in the library yet: download it here, or
// through the torrent app.
import { useEffect, useState } from "react";
import { Download, FileUp, Link2, X } from "lucide-react";
import { GameArtwork } from "../../../components/GameArtwork";
import { PageLoading } from "../../../components/PageLoading";
import { platformById } from "../../../db/platforms";
import { t } from "../../../i18n";
import type { GameMetadata, LibraryGame } from "../../../types";
import { MagnetSteps } from "../MagnetSteps";
import { ownedEntry, versionRank, type Tile } from "../mobile/catalog";
import { Cover } from "../mobile/Cover";
import { EXPERIMENTAL_PLATFORMS, type SourceGame } from "../webSources";
import { GameAbout, useCatalogGame } from "./GameAbout";
import { useGetGame, useOffers } from "./useWebGames";
import "./WebDesktop.css";

/** What a file of a catalog game is saved as when no source has it. */
const ownFile = (game: GameMetadata): SourceGame => ({
  id: game.id,
  title: game.title,
  details: "",
  platformId: game.platformId,
  uris: [],
  fileSize: "",
  sourceName: "",
});

export function WebOffer({
  game,
  library,
  onSelect,
  onSources,
  refresh,
  notify,
}: {
  game: GameMetadata;
  library: LibraryGame[];
  onSelect: (game?: GameMetadata) => void;
  onSources: () => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}) {
  const { offers, byGame, byTile, isPending } = useOffers();
  const id = game.externalId ?? byTile.get(game.id);
  const details = useCatalogGame(id);
  // A source may list the same game under more than one name.
  const tiles =
    (id === undefined ? undefined : byGame.get(id)) ??
    offers.filter((x) => x.key === game.id);
  // Once it is here, this page turns into the game's own.
  const owned = tiles.map((tile) => ownedEntry(tile, library)).find(Boolean);
  useEffect(() => {
    if (owned) onSelect(owned.game);
  }, [owned, onSelect]);
  if (isPending || owned || details.isLoading) return <PageLoading />;
  const known = details.data ?? (game.externalId ? game : undefined);
  const tile: Tile | undefined = tiles.length
    ? {
        ...tiles[0],
        title: known?.title ?? tiles[0].title,
        versions: tiles
          .flatMap((x) => x.versions ?? [])
          .sort((a, b) => versionRank(a) - versionRank(b)),
      }
    : undefined;
  const get = tile ? (
    <GetGame tile={tile} refresh={refresh} notify={notify} />
  ) : (
    known && (
      <NoSource
        game={known}
        onSources={onSources}
        refresh={refresh}
        notify={notify}
      />
    )
  );
  if (!known)
    return (
      <div className="page-content">
        {tile ? (
          <div className="web-offer">
            <Cover tile={tile} eager />
            <div className="web-offer-body">
              <h2>{tile.title}</h2>
              <p className="web-lead">{platformById(tile.platformId)?.name}</p>
              {get}
            </div>
          </div>
        ) : (
          <div className="empty-panel">
            <p>{t("Esse jogo não está mais disponível.")}</p>
            <button
              className="button outline"
              onClick={() => onSelect(undefined)}
            >
              {t("Voltar ao catálogo")}
            </button>
          </div>
        )}
      </div>
    );
  return (
    <div className="game-page">
      <div className="game-hero">
        <GameArtwork game={known} hero />
        <div className="game-hero-content">
          <h2>{known.title}</h2>
          <p>
            {[
              platformById(known.platformId)?.name,
              known.year || null,
              known.developer,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
      </div>
      <GameAbout game={known}>
        <div className="web-get-area">{get}</div>
      </GameAbout>
    </div>
  );
}

/** A catalog game none of the player's sources has. */
function NoSource({
  game,
  onSources,
  refresh,
  notify,
}: {
  game: GameMetadata;
  onSources: () => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}) {
  const { offers } = useOffers();
  const { useFile } = useGetGame(refresh, notify);
  return (
    <section className="magnet">
      <h3>
        {offers.length
          ? t("Nenhuma das suas fontes tem esse jogo")
          : t("Para baixar, adicione uma fonte")}
      </h3>
      <p>
        {t(
          "O Lince não vem com downloads. Você pode adicionar uma fonte ou usar um arquivo que já tem.",
        )}
      </p>
      <div className="magnet-actions">
        <button className="button primary" onClick={onSources}>
          <Link2 size={16} /> {t("Adicionar fonte")}
        </button>
        <button
          className="button outline"
          onClick={() =>
            void useFile({ key: game.id, title: game.title }, ownFile(game))
          }
        >
          <FileUp size={16} /> {t("Escolher o arquivo")}
        </button>
      </div>
    </section>
  );
}

/** The downloads of a game, and how this one is going. */
function GetGame({
  tile,
  refresh,
  notify,
}: {
  tile: Tile;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}) {
  const { transfers, download, useFile, cancel } = useGetGame(refresh, notify);
  const [chosen, setChosen] = useState("");
  const versions = tile.versions!;
  const version = versions.find((x) => x.id === chosen) ?? versions[0];
  const transfer = transfers[tile.key];
  return (
    <>
      {EXPERIMENTAL_PLATFORMS.includes(tile.platformId) && (
        <p className="web-note">
          <strong>{t("Experimental")}</strong>{" "}
          {t(
            "Esse console é pesado para o navegador. Num computador mais simples, o jogo pode ficar lento ou fechar.",
          )}
        </p>
      )}
      {versions.length > 1 && (
        <label className="web-version">
          {t("Versão")}
          <select
            value={version.id}
            disabled={transfer?.state === "downloading"}
            onChange={(e) => setChosen(e.target.value)}
          >
            {versions.map((x) => (
              <option key={x.id} value={x.id}>
                {[
                  x.details || x.title,
                  x.fileSize,
                  !x.uris.length && t("torrent"),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </option>
            ))}
          </select>
        </label>
      )}
      {transfer?.state === "downloading" ? (
        <div className="web-transfer" role="status">
          <span>
            {transfer.progress === undefined
              ? t("Baixando…")
              : t("Baixando, {percent}%", {
                  percent: Math.round(transfer.progress * 100),
                })}
          </span>
          <progress value={transfer.progress} max={1} />
          <button className="button outline" onClick={() => cancel(tile.key)}>
            <X size={16} /> {t("Cancelar")}
          </button>
        </div>
      ) : (
        <>
          {transfer?.state === "failed" && (
            <p className="error-message" role="alert">
              {transfer.message}
            </p>
          )}
          {transfer?.state === "blocked" ? (
            <section className="magnet">
              <h3>{t("Falta um passo para esse jogo")}</h3>
              <p>
                {t(
                  "O servidor da fonte não deixa o Lince baixar sozinho. Salve o arquivo e depois escolha ele aqui.",
                )}
              </p>
              <div className="magnet-actions">
                <a
                  className="button primary"
                  href={transfer.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Download size={16} /> {t("Salvar arquivo")}
                </a>
                <button
                  className="button outline"
                  onClick={() => void useFile(tile, version)}
                >
                  <FileUp size={16} /> {t("Escolher o arquivo")}
                </button>
              </div>
            </section>
          ) : (
            version.uris.length > 0 && (
              <button
                className="button primary web-get"
                onClick={() => void download(tile, version)}
              >
                <Download size={17} /> {t("Baixar")}
              </button>
            )
          )}
          {(!version.uris.length || transfer) && (
            <MagnetSteps
              key={version.id}
              game={version}
              onFile={() => void useFile(tile, version)}
              notify={notify}
            />
          )}
        </>
      )}
      <p className="web-quiet">
        {[t("Da fonte {name}", { name: version.sourceName }), version.fileSize]
          .filter(Boolean)
          .join(", ")}
      </p>
    </>
  );
}
