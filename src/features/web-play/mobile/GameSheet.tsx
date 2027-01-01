// A game's page on the phone: download it, then play or continue.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  ExternalLink,
  FileUp,
  Play,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { FavoriteIcon } from "../../../components/FavoriteIcon";
import { platformById } from "../../../db/platforms";
import { t } from "../../../i18n";
import type { LibraryGame } from "../../../types";
import { formatPlaytime, formatRelative } from "../../../utils/format";
import { MagnetSteps } from "../MagnetSteps";
import { isOnDevice, webCredits } from "../library";
import { getState } from "../romStore";
import { EXPERIMENTAL_PLATFORMS, type SourceGame } from "../webSources";
import type { Tile } from "./catalog";
import { Cover } from "./Cover";
import type { Transfer } from "./useTransfers";

export function GameSheet({
  tile,
  transfer,
  onPlay,
  onDownload,
  onCancel,
  onFile,
  onFavorite,
  onRemove,
  notify,
}: {
  tile: Tile;
  transfer?: Transfer;
  onPlay: (entry: LibraryGame, fresh: boolean) => void;
  onDownload: (version?: SourceGame) => void;
  onCancel: () => void;
  /** Uses a file the player saved by hand. */
  onFile: (version: SourceGame) => void;
  onFavorite: (entry: LibraryGame) => void;
  onRemove: (entry: LibraryGame) => void;
  notify: (message: string) => void;
}) {
  const { entry, versions } = tile;
  const id = entry?.item.id;
  const [chosen, setChosen] = useState(versions?.[0]?.id);
  const [removing, setRemoving] = useState(false);
  useEffect(() => setRemoving(false), [id]);
  const version = versions?.find((x) => x.id === chosen) ?? versions?.[0];
  const { data: stopped } = useQuery({
    queryKey: ["web-state", id],
    queryFn: async () => (await getState(id!, "auto")) ?? null,
    enabled: Boolean(id),
    staleTime: 0,
  });
  const credits = id ? webCredits(id) : undefined;
  const saved = entry ? isOnDevice(entry) : false;
  const facts = [
    platformById(tile.platformId)?.name,
    entry?.game.developer,
    entry?.game.year || undefined,
    !entry && version?.fileSize,
  ].filter(Boolean);
  const downloading = transfer?.state === "downloading";

  return (
    <div className="m-page m-game">
      <Cover tile={tile} eager />
      <h2>{tile.title}</h2>
      <p className="m-facts">{facts.join(", ")}</p>

      {EXPERIMENTAL_PLATFORMS.includes(tile.platformId) && (
        <p className="m-note">
          <strong>{t("Experimental")}</strong>{" "}
          {t(
            "Esse console é pesado para o navegador. Num celular mais simples, o jogo pode ficar lento ou fechar.",
          )}
        </p>
      )}

      {downloading ? (
        <div className="m-transfer" role="status">
          <span>
            {transfer.progress === undefined
              ? t("Baixando…")
              : t("Baixando, {percent}%", {
                  percent: Math.round(transfer.progress * 100),
                })}
          </span>
          <button
            className="m-icon"
            aria-label={t("Cancelar download")}
            onClick={onCancel}
          >
            <X size={20} />
          </button>
          <progress value={transfer.progress} max={1} />
        </div>
      ) : entry ? (
        <>
          <button
            className="m-button primary large"
            onClick={() => onPlay(entry, false)}
          >
            <Play size={19} fill="currentColor" />
            {stopped ? t("Continuar") : t("Jogar")}
          </button>
          {stopped && (
            <p className="m-quiet">
              {t("Você parou {when}", {
                when: formatRelative(new Date(stopped.savedAt)),
              })}
            </p>
          )}
          <div className="m-actions">
            {stopped && (
              <button onClick={() => onPlay(entry, true)}>
                <RotateCcw size={20} /> {t("Do início")}
              </button>
            )}
            <button
              aria-pressed={entry.item.favorite}
              onClick={() => onFavorite(entry)}
            >
              <FavoriteIcon on={entry.item.favorite} size={20} />
              {entry.item.favorite ? t("Favorito") : t("Favoritar")}
            </button>
            {saved ? (
              <button onClick={() => setRemoving(true)}>
                <Trash2 size={20} /> {t("Apagar")}
              </button>
            ) : (
              <button onClick={() => onDownload()}>
                <Download size={20} /> {t("Baixar")}
              </button>
            )}
          </div>
        </>
      ) : (
        version && (
          <>
            {versions!.length > 1 && (
              <label className="m-field">
                {t("Versão")}
                <select
                  value={version.id}
                  onChange={(e) => setChosen(e.target.value)}
                >
                  {versions!.map((x) => (
                    <option key={x.id} value={x.id}>
                      {[x.details || x.title, x.fileSize]
                        .filter(Boolean)
                        .join(", ")}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {transfer?.state === "blocked" ? (
              <div className="m-blocked">
                <h3>{t("Falta um passo para esse jogo")}</h3>
                <p>
                  {t(
                    "O servidor da fonte não deixa o Lince baixar sozinho. Salve o arquivo no celular e depois escolha ele aqui.",
                  )}
                </p>
                <a
                  className="m-button primary"
                  href={transfer.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Download size={18} /> {t("Salvar no celular")}
                </a>
                <button className="m-button" onClick={() => onFile(version)}>
                  <FileUp size={18} /> {t("Escolher arquivo salvo")}
                </button>
              </div>
            ) : !version.uris.length ? (
              <MagnetSteps
                key={version.id}
                game={version}
                onFile={() => onFile(version)}
                notify={notify}
              />
            ) : (
              <button
                className="m-button primary large"
                onClick={() => onDownload(version)}
              >
                <Download size={19} /> {t("Baixar")}
              </button>
            )}
          </>
        )
      )}
      {transfer?.state === "failed" && (
        <p className="m-error" role="alert">
          {transfer.message}
        </p>
      )}
      {removing && entry && (
        <div className="m-blocked" role="alertdialog">
          <h3>{t("Apagar do celular?")}</h3>
          <p>{t("O jogo e o progresso salvo saem deste navegador.")}</p>
          <button className="m-button danger" onClick={() => onRemove(entry)}>
            {t("Apagar jogo e progresso")}
          </button>
          <button className="m-button" onClick={() => setRemoving(false)}>
            {t("Cancelar")}
          </button>
        </div>
      )}

      {(entry?.game.description || credits?.license) && (
        <section className="m-about">
          {entry?.game.description && <p>{entry.game.description}</p>}
          {credits?.license && (
            <p>
              {t("Liberado pelos autores com a licença {license}.", {
                license: credits.license,
              })}{" "}
              {credits.source && (
                <a href={credits.source} target="_blank" rel="noreferrer">
                  {t("Ver o projeto original")} <ExternalLink size={13} />
                </a>
              )}
            </p>
          )}
        </section>
      )}
      {entry && entry.item.playtime > 0 && (
        <p className="m-quiet">
          {t("{time} de jogo", { time: formatPlaytime(entry.item.playtime) })}
        </p>
      )}
      {!entry && version && (
        <p className="m-quiet">
          {t("Da fonte {name}", { name: version.sourceName })}
        </p>
      )}
      {(entry?.game.screenshots?.length ?? 0) > 0 && (
        <div className="m-shots">
          {entry!.game.screenshots!.map((src) => (
            <img
              key={src}
              src={src}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ))}
        </div>
      )}
    </div>
  );
}
