// The downloads of the web build on a computer: what Lince is downloading,
// and the games expected from the player's torrent app.
import { Download, Magnet, X } from "lucide-react";
import { platformById } from "../../../db/platforms";
import { t } from "../../../i18n";
import type { GameMetadata } from "../../../types";
import { failed } from "../../../utils/notice";
import { MagnetFolder } from "../MagnetSteps";
import { forgetGame, useMagnets } from "../magnets";
import { useTransfers } from "../mobile/useTransfers";
import { offerGame, useOffers } from "./useWebGames";
import "./WebDesktop.css";

export function WebDownloads({
  onSelect,
  onCatalog,
  notify,
}: {
  onSelect: (game: GameMetadata) => void;
  onCatalog: () => void;
  notify: (message: string) => void;
}) {
  const { transfers, cancel, clear } = useTransfers();
  const { waiting, seen } = useMagnets();
  const { offers } = useOffers();
  const rows = Object.entries(transfers);
  const open = (find: (key: string, ids: string[]) => boolean) => {
    const tile = offers.find((x) =>
      find(x.key, x.versions?.map((version) => version.id) ?? []),
    );
    if (tile) onSelect(offerGame(tile));
  };
  return (
    <div className="page-content web-downloads">
      <section>
        <h2 className="home-section-title">{t("Torrents")}</h2>
        <p className="web-lead">
          {t(
            "Seu programa de torrent baixa, e o Lince coloca o jogo na biblioteca quando o arquivo fica completo.",
          )}
        </p>
        <MagnetFolder notify={notify} />
        {waiting.length > 0 && (
          <ul className="web-rows">
            {waiting.map(({ id, game }) => {
              const status = seen[id];
              return (
                <li key={id}>
                  <Magnet size={19} />
                  <button
                    className="web-row-name"
                    onClick={() => open((_, ids) => ids.includes(id))}
                  >
                    <strong>{game.title}</strong>
                    <small>
                      {[platformById(game.platformId)?.shortName, game.fileSize]
                        .filter(Boolean)
                        .join(", ")}
                    </small>
                  </button>
                  <span role="status">
                    {!status
                      ? t("Esperando o arquivo")
                      : status.state === "arriving"
                        ? t("Baixando no programa de torrent")
                        : status.why}
                  </span>
                  <button
                    className="icon-button"
                    aria-label={t("Parar de esperar {title}", {
                      title: game.title,
                    })}
                    title={t("Parar de esperar")}
                    onClick={() =>
                      void forgetGame(id).catch((e) => notify(failed(e)))
                    }
                  >
                    <X size={17} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {rows.length > 0 && (
        <section>
          <h2 className="home-section-title">{t("Downloads diretos")}</h2>
          <ul className="web-rows">
            {rows.map(([key, transfer]) => (
              <li key={key}>
                <Download size={19} />
                <button
                  className="web-row-name"
                  onClick={() => open((x) => x === key)}
                >
                  <strong>{transfer.title}</strong>
                  {transfer.state === "downloading" && (
                    <progress value={transfer.progress} max={1} />
                  )}
                </button>
                <span role="status">
                  {transfer.state === "downloading"
                    ? transfer.progress === undefined
                      ? t("Baixando…")
                      : `${Math.round(transfer.progress * 100)}%`
                    : transfer.state === "blocked"
                      ? t("Falta salvar o arquivo")
                      : transfer.message}
                </span>
                <button
                  className="icon-button"
                  aria-label={
                    transfer.state === "downloading"
                      ? t("Cancelar download")
                      : t("Tirar da lista")
                  }
                  onClick={() =>
                    transfer.state === "downloading" ? cancel(key) : clear(key)
                  }
                >
                  <X size={17} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!rows.length && !waiting.length && (
        <div className="empty-panel">
          <Download size={28} />
          <p>{t("Nenhum download em andamento")}</p>
          <button className="button outline" onClick={onCatalog}>
            {t("Abrir catálogo")}
          </button>
        </div>
      )}
    </div>
  );
}
