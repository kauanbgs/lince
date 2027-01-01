// Getting a game that only comes by torrent, on its page: the player's
// torrent app downloads it and Lince takes the file from there.
import { useState } from "react";
import { FileUp, FolderOpen, FolderSearch, Magnet } from "lucide-react";
import { t } from "../../i18n";
import { failed } from "../../utils/notice";
import {
  canWatch,
  chooseFolder,
  expectGame,
  forgetGame,
  unlockFolder,
  useMagnets,
} from "./magnets";
import type { SourceGame } from "./webSources";
import "./MagnetSteps.css";

/** The folder Lince watches, and how to choose or allow it. */
export function MagnetFolder({
  notify,
}: {
  notify: (message: string) => void;
}) {
  const { folder, locked } = useMagnets();
  if (!canWatch())
    return (
      <p className="magnet-note">
        {t(
          "Este navegador não deixa o Lince olhar uma pasta. Quando o torrent terminar, escolha o arquivo aqui. No Chrome e no Edge do computador, o jogo entra sozinho.",
        )}
      </p>
    );
  const choose = () => void chooseFolder().catch((e) => notify(failed(e)));
  if (!folder)
    return (
      <div className="magnet-folder">
        <button type="button" className="button outline" onClick={choose}>
          <FolderOpen size={16} /> {t("Escolher a pasta dos torrents")}
        </button>
        <p className="magnet-note">
          {t(
            "É a pasta onde seu programa de torrent salva. O navegador não aceita a pasta Downloads inteira: crie uma pasta dentro dela e use nos dois.",
          )}
        </p>
      </div>
    );
  return (
    <div className="magnet-folder">
      {locked ? (
        <>
          <button
            type="button"
            className="button outline"
            onClick={() => void unlockFolder().catch((e) => notify(failed(e)))}
          >
            <FolderOpen size={16} /> {t("Liberar a pasta {folder}", { folder })}
          </button>
          <p className="magnet-note">
            {t(
              "O navegador pede sua permissão de novo a cada visita. Se ele oferecer, escolha permitir sempre.",
            )}
          </p>
        </>
      ) : (
        <p className="magnet-note">
          <FolderSearch size={15} />
          {t("O Lince está olhando a pasta {folder}.", { folder })}{" "}
          <button type="button" className="text-button" onClick={choose}>
            {t("Trocar pasta")}
          </button>
        </p>
      )}
    </div>
  );
}

export function MagnetSteps({
  game,
  onFile,
  notify,
}: {
  game: SourceGame;
  /** Uses a file the player picks by hand. */
  onFile: () => void;
  notify: (message: string) => void;
}) {
  const { waiting, seen, folder } = useMagnets();
  const [opened, setOpened] = useState(false);
  const magnet = game.magnets?.[0];
  if (!magnet) return null;
  const expected = waiting.some((x) => x.id === game.id);
  const status = seen[game.id];
  const expect = () => {
    setOpened(true);
    void expectGame(game, magnet).catch((e) => notify(failed(e)));
  };
  // Without a folder the game would download and never come in.
  const ready = Boolean(folder) || !canWatch();
  return (
    <section className="magnet">
      <h3>
        {!expected
          ? t("Esse jogo vem por torrent")
          : status?.state === "arriving"
            ? t("Seu programa de torrent está baixando")
            : t("Esperando o jogo chegar")}
      </h3>
      <p>
        {expected && canWatch()
          ? t(
              "Quando o arquivo estiver completo, o jogo entra sozinho na sua biblioteca. Deixe o Lince aberto.",
            )
          : t(
              "Seu programa de torrent baixa o arquivo, e o Lince coloca o jogo na biblioteca.",
            )}
      </p>
      {status?.state === "bad" && (
        <p className="magnet-error" role="alert">
          {status.why}
        </p>
      )}
      <MagnetFolder notify={notify} />
      <div className="magnet-actions">
        <a
          className={`button ${expected || !ready ? "outline" : "primary"}`}
          href={magnet}
          onClick={expect}
        >
          <Magnet size={16} />{" "}
          {expected
            ? t("Abrir de novo")
            : t("Baixar com o programa de torrent")}
        </a>
        {(expected || !canWatch()) && (
          <button type="button" className="button outline" onClick={onFile}>
            <FileUp size={16} /> {t("Escolher o arquivo")}
          </button>
        )}
        {expected && (
          <button
            type="button"
            className="text-button"
            onClick={() =>
              void forgetGame(game.id).catch((e) => notify(failed(e)))
            }
          >
            {t("Parar de esperar")}
          </button>
        )}
      </div>
      {opened && (
        <p className="magnet-note">
          {t("Nada abriu? Você precisa de um programa de torrent, como o")}{" "}
          <a
            href="https://www.qbittorrent.org/download"
            target="_blank"
            rel="noreferrer"
          >
            qBittorrent
          </a>
          .
        </p>
      )}
    </section>
  );
}
