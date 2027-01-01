import { useState, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Ellipsis,
  PackageOpen,
  Pause,
  Play,
  FolderOpen,
  Copy,
  Trash2,
  X,
  LoaderCircle,
} from "lucide-react";
import { ContextMenu } from "../../components/ContextMenu";
import { CoverThumb } from "../../components/CoverThumb";
import { GameArtwork } from "../../components/GameArtwork";
import { GameCard } from "../../components/GameCard";
import { Modal } from "../../components/Modal";
import { Shelf } from "../../components/Shelf";
import { bridge, isDesktop } from "../../services/bridge";
import { activeTransferStates } from "../../services/activity";
import { formatBytes as bytes, formatRemaining } from "../../utils/format";
import type {
  DownloadJob,
  DownloadedFile,
  GameMetadata,
  ImportCandidate,
} from "../../types";
import { t } from "../../i18n";
import { isNative } from "../../db/platforms";
import "../../components/GameRows.css";
import "./DownloadsPage.css";
const active = (state: string) =>
  ["RESOLVING", "QUEUED", "DOWNLOADING", "VERIFYING"].includes(state);
const labels: Record<string, string> = {
  RESOLVING: t("Buscando conexões e metadados"),
  QUEUED: t("Na fila"),
  DOWNLOADING: t("Baixando"),
  VERIFYING: t("Verificando arquivos"),
  INSTALLING: t("Preparando para jogar"),
  CANCELLED: t("Cancelado"),
};
const percent = (job: DownloadJob) => `${Math.floor(job.progress)}%`;
const titleOf = (job: DownloadJob) => job.game?.title ?? job.name;
/** Where a job belongs on the page. */
function groupOf(job: DownloadJob) {
  if (activeTransferStates.has(job.state)) return "active";
  if (job.state === "COMPLETED")
    return job.libraryStatus === "added" && job.game ? "library" : "player";
  return job.state === "FAILED" ? "player" : "stopped";
}
/** The one shown large: what is downloading, before what is only waiting. */
const featured = (jobs: DownloadJob[]) =>
  jobs.find((job) => job.state === "DOWNLOADING") ??
  jobs.find((job) => job.state === "INSTALLING") ??
  jobs[0];
/** What is going on with a job, in a few facts. */
function facts(job: DownloadJob): string[] {
  if (job.state === "DOWNLOADING")
    return [
      job.totalBytes
        ? t("{done} de {total}", {
            done: bytes(job.downloadedBytes),
            total: bytes(job.totalBytes),
          })
        : labels.DOWNLOADING,
      ...(job.bytesPerSecond > 0 ? [`${bytes(job.bytesPerSecond)}/s`] : []),
    ];
  if (job.state === "PAUSED")
    return [t("Pausado em {percent}", { percent: percent(job) })];
  return [
    (job.state === "INSTALLING" && job.stage) ||
      (labels[job.state] ?? job.state),
  ];
}

export function DownloadsPage({
  jobs,
  onImport,
  onDownloaded,
  onSelect,
  notify,
}: {
  jobs: DownloadJob[];
  onImport: () => void;
  onDownloaded: (candidate: ImportCandidate, game?: GameMetadata) => void;
  /** Opens a game's page. */
  onSelect: (game: GameMetadata) => void;
  notify: (s: string) => void;
}) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  /** The job whose file is being looked at. */
  const [checking, setChecking] = useState<string>();
  const [error, setError] = useState("");
  const [menu, setMenu] = useState<{
    job: DownloadJob;
    x: number;
    y: number;
  }>();
  const inGroup = (group: string) =>
    jobs.filter((job) => groupOf(job) === group);
  const running = inGroup("active");
  const lead = featured(running);
  const others = running.filter((job) => job !== lead);
  const waiting = inGroup("player");
  const stopped = inGroup("stopped");
  const library = inGroup("library");
  const speed = running.reduce(
    (sum, job) => sum + (job.state === "DOWNLOADING" ? job.bytesPerSecond : 0),
    0,
  );
  const [files, setFiles] = useState<{
    job: DownloadJob;
    files: DownloadedFile[];
  }>();
  const native = Boolean(
    files?.job.game && isNative(files.job.game.platformId),
  );
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await client.invalidateQueries({ queryKey: ["download-jobs"] });
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  /** Adds a finished download, asking for what only the player knows. */
  const addToLibrary = (j: DownloadJob) =>
    run(async () => {
      // An installer puts the game outside the download: the player shows
      // where it went.
      if (
        j.game &&
        isNative(j.game.platformId) &&
        (j.hasInstaller || j.packed)
      ) {
        const installed = await bridge.pickGame();
        if (installed) onDownloaded(installed, j.game);
        return;
      }
      // With game data the backend imports in the background and the job
      // shows each step.
      if (j.game && j.libraryStatus !== "manual") {
        await bridge.addDownloadToLibrary(j.id);
        return;
      }
      const downloaded = await bridge.downloadFiles(j.id);
      if (downloaded.length === 1 && !j.game) {
        onDownloaded(await bridge.inspect(downloaded[0].path), j.game);
        notify(t("Confirme os dados para adicionar o jogo."));
        return;
      }
      setFiles({ job: j, files: downloaded });
    });
  const control = (j: DownloadJob, action: "pause" | "resume" | "cancel") =>
    void run(() => bridge.controlDownload(j.id, action));
  /** What can be done now, the next step first. */
  const actions = (j: DownloadJob) => (
    <>
      {active(j.state) && (
        <button
          disabled={busy}
          className="button secondary"
          onClick={() => control(j, "pause")}
        >
          <Pause size={15} /> {t("Pausar")}
        </button>
      )}
      {["PAUSED", "FAILED", "CANCELLED"].includes(j.state) && (
        <button
          disabled={busy}
          className={`button ${j.state === "FAILED" ? "primary" : "secondary"}`}
          onClick={() => control(j, "resume")}
        >
          <Play size={15} />{" "}
          {j.state === "PAUSED" ? t("Retomar") : t("Tentar de novo")}
        </button>
      )}
      {j.state === "COMPLETED" && j.libraryStatus !== "added" && (
        <>
          {j.packed && (
            <button
              disabled={busy}
              className="button primary"
              onClick={() => void run(() => bridge.addDownloadToLibrary(j.id))}
            >
              <PackageOpen size={15} /> {t("Extrair")}
            </button>
          )}
          {j.hasInstaller && (
            <button
              disabled={busy}
              className={`button ${j.installerOpenedAt ? "secondary" : "primary"}`}
              title={t(
                "Abre o instalador deste download. Se ele vier numa imagem de disco, abra o setup que aparecer. Instale só programas de fontes em que você confia.",
              )}
              onClick={() =>
                void run(async () => {
                  await bridge.runDownloadInstaller(j.id);
                  notify(
                    t(
                      "Instalador aberto. Quando a instalação terminar, o jogo entra na biblioteca sozinho.",
                    ),
                  );
                })
              }
            >
              <Download size={15} /> {t("Instalar")}
            </button>
          )}
          <button
            disabled={busy}
            className={`button ${j.packed || j.hasInstaller ? "secondary" : "primary"}`}
            onClick={() => {
              setChecking(j.id);
              void addToLibrary(j).finally(() => setChecking(undefined));
            }}
          >
            {checking === j.id ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <FolderOpen size={15} />
            )}{" "}
            {checking === j.id
              ? t("Verificando o arquivo…")
              : t("Adicionar à biblioteca")}
          </button>
        </>
      )}
      <button
        className="icon-button"
        aria-label={t("Mais opções de {name}", { name: titleOf(j) })}
        title={t("Mais opções")}
        aria-haspopup="menu"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setMenu({ job: j, x: box.left, y: box.bottom + 4 });
        }}
      >
        <Ellipsis size={18} />
      </button>
    </>
  );
  const bar = (j: DownloadJob) => (
    <progress
      aria-label={t("Progresso de {name}", { name: titleOf(j) })}
      value={j.progress}
      max={100}
    />
  );
  const row = (j: DownloadJob) => {
    const moving = activeTransferStates.has(j.state);
    const done = j.state === "COMPLETED";
    return (
      <li className="game-row" key={j.id} aria-busy={moving}>
        <span className="game-row-cover" aria-hidden="true">
          <CoverThumb game={j.game ?? {}}>
            <Download size={20} />
          </CoverThumb>
        </span>
        <div className="game-row-text">
          <h3>{titleOf(j)}</h3>
          {done && j.installerOpenedAt ? (
            <p role="status">
              <LoaderCircle className="spin" size={14} />{" "}
              {t(
                "Esperando a instalação terminar. O jogo entra na biblioteca sozinho.",
              )}
            </p>
          ) : j.error ? (
            <p className="download-error">{t(j.error)}</p>
          ) : done ? (
            <p>
              {j.libraryMessage ??
                t("Baixado. Falta colocar na sua biblioteca.")}
            </p>
          ) : (
            <p className="facts">
              {moving && <strong>{percent(j)}</strong>}
              {facts(j).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
              {j.state === "DOWNLOADING" &&
                j.remainingSeconds != null &&
                j.bytesPerSecond > 0 && (
                  <span>{formatRemaining(j.remainingSeconds)}</span>
                )}
            </p>
          )}
          {(moving || j.state === "PAUSED") && bar(j)}
          <small title={j.name}>
            {j.game && j.name !== j.game.title
              ? t("{file}, de {source}", {
                  file: j.name,
                  source: j.sourceName ?? "",
                })
              : j.sourceName}
          </small>
        </div>
        <div className="download-actions">{actions(j)}</div>
      </li>
    );
  };
  const section = (title: string, list: DownloadJob[], aside?: string) =>
    list.length > 0 && (
      <section>
        <div className="section-head">
          <h2 className="home-section-title">
            {title} <small>{list.length}</small>
          </h2>
          {aside && <span className="download-speed">{aside}</span>}
        </div>
        <ul className="game-rows">{list.map(row)}</ul>
      </section>
    );
  return (
    <div className="page-content downloads-page">
      {error && !files && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {!isDesktop && (
        <p className="notice">
          {t(
            "As transferências de arquivos estão disponíveis no aplicativo Lince.",
          )}
        </p>
      )}
      {lead && (
        <section
          className="banner download-lead"
          aria-busy="true"
          data-state={lead.state}
          style={{ "--done": `${lead.progress}%` } as CSSProperties}
        >
          {lead.game?.backgroundUrl && (
            <div className="banner-art" aria-hidden="true">
              <GameArtwork game={lead.game} hero loading="eager" />
              <GameArtwork game={lead.game} hero loading="eager" />
            </div>
          )}
          <div className="banner-text">
            <h2>{titleOf(lead)}</h2>
            <p className="facts">
              {facts(lead).map((fact) => (
                <span key={fact}>{fact}</span>
              ))}
            </p>
            <div className="download-actions">{actions(lead)}</div>
          </div>
          {!["RESOLVING", "QUEUED"].includes(lead.state) && (
            <p className="banner-aside">
              <strong>{percent(lead)}</strong>
              {lead.state === "DOWNLOADING" &&
                lead.remainingSeconds != null &&
                lead.bytesPerSecond > 0 && (
                  <span>{formatRemaining(lead.remainingSeconds)}</span>
                )}
            </p>
          )}
          {bar(lead)}
        </section>
      )}
      {section(
        t("Também em andamento"),
        others,
        others.some((job) => job.state === "DOWNLOADING")
          ? t("{speed}/s no total", { speed: bytes(speed) })
          : undefined,
      )}
      {section(t("Esperando você"), waiting)}
      {section(t("Parados"), stopped)}
      {library.length > 0 && (
        <section>
          <div className="section-head">
            <h2 className="home-section-title">
              {t("Já na biblioteca")} <small>{library.length}</small>
            </h2>
          </div>
          <Shelf>
            {library.map((job) => (
              <div className="download-shelved" key={job.id}>
                <GameCard
                  game={job.game!}
                  note={job.totalBytes ? bytes(job.totalBytes) : undefined}
                  onClick={() => onSelect(job.game!)}
                  onMenu={(x, y) => setMenu({ job, x, y })}
                />
                <button
                  disabled={busy}
                  className="icon-button"
                  aria-label={t("Remove {name} from downloads", {
                    name: job.name,
                  })}
                  title={t("Remover da lista de downloads")}
                  onClick={() => void run(() => bridge.removeDownload(job.id))}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </Shelf>
        </section>
      )}
      {!jobs.length && (
        <section className="download-empty">
          <h2>{t("Nada baixando agora")}</h2>
          <p>
            {t(
              "Abra um jogo no catálogo e escolha Baixar. Ele aparece aqui e depois vai para a sua biblioteca.",
            )}
          </p>
        </section>
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(undefined)}
          items={[
            ...(menu.job.game
              ? [
                  {
                    label: t("Ver jogo"),
                    icon: <Play size={15} />,
                    onSelect: () => onSelect(menu.job.game!),
                  },
                ]
              : []),
            ...(menu.job.directory
              ? [
                  {
                    label: t("Copiar o endereço da pasta"),
                    icon: <Copy size={15} />,
                    onSelect: () =>
                      void navigator.clipboard
                        .writeText(menu.job.directory!.replace(/^\\\\\?\\/, ""))
                        .then(() => notify(t("Endereço da pasta copiado."))),
                  },
                ]
              : []),
            ...(active(menu.job.state) ||
            ["PAUSED", "FAILED"].includes(menu.job.state)
              ? [
                  {
                    label: t("Cancelar download"),
                    icon: <X size={15} />,
                    onSelect: () => control(menu.job, "cancel"),
                  },
                ]
              : []),
            {
              label: t("Remover da lista de downloads"),
              icon: <Trash2 size={15} />,
              danger: true,
              onSelect: () =>
                void run(() => bridge.removeDownload(menu.job.id)),
            },
          ]}
        />
      )}
      {files && (
        <Modal
          title={t("Escolher arquivo do jogo")}
          onClose={() => {
            setFiles(undefined);
            setError("");
          }}
        >
          <div className="form-stack">
            <p className="muted">{files.job.name}</p>
            {files.files.length ? (
              files.files.map((f) => (
                <button
                  className="button secondary downloaded-file"
                  key={f.path}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      if (files.job.game) {
                        await bridge.addDownloadToLibrary(files.job.id, f.path);
                        setFiles(undefined);
                        return;
                      }
                      const candidate = await bridge.inspect(f.path);
                      onDownloaded(candidate, files.job.game);
                      setFiles(undefined);
                    })
                  }
                >
                  {f.filename}
                  <small>{f.platformIds.join(", ").toUpperCase()}</small>
                </button>
              ))
            ) : (
              <p className="notice">
                {native
                  ? t(
                      "Nenhum programa de PC foi encontrado neste download. Se o jogo ainda está compactado ou precisa ser instalado, faça isso pela pasta de destino e depois escolha o programa que abre o jogo.",
                    )
                  : t(
                      "Nenhum arquivo de console foi encontrado. Se o download está compactado, use a extração automática ao baixar ou importe o arquivo já extraído.",
                    )}
              </p>
            )}
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <button
              className="button secondary"
              onClick={() => {
                const { game } = files.job;
                if (native && game)
                  return void run(async () => {
                    const picked = await bridge.pickGame();
                    if (!picked) return;
                    setFiles(undefined);
                    onDownloaded(picked, game);
                  });
                setFiles(undefined);
                onImport();
              }}
            >
              {native
                ? t("Escolher o programa do jogo")
                : t("Adicionar jogo local")}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
