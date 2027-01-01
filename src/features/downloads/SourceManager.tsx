import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CirclePlus,
  Copy,
  Ellipsis,
  FileJson,
  Link,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { ContextMenu } from "../../components/ContextMenu";
import { CoverThumb } from "../../components/CoverThumb";
import { Modal } from "../../components/Modal";
import { bridge, isDesktop } from "../../services/bridge";
import { parseDownloadSource } from "../../services/downloadSources";
import type { DownloadSource, GameMetadata } from "../../types";
import { formatRelative } from "../../utils/format";
import { locale, t } from "../../i18n";
import "../../components/GameRows.css";
import "./SourceManager.css";

const number = (n: number) => n.toLocaleString(locale());
/** How many covers a source shows of what came from it. */
const COVERS = 5;

export function SourceManager() {
  const client = useQueryClient();
  const sources = useQuery({
    queryKey: ["download-sources"],
    queryFn: bridge.downloadSources,
  });
  const jobs = useQuery({
    queryKey: ["download-jobs"],
    queryFn: bridge.downloadJobs,
  });
  const list = sources.data ?? [];
  /** The games that came from a source, newest first, each once. */
  const broughtBy = (source: DownloadSource) => {
    const games = new Map<string, GameMetadata>();
    for (const job of jobs.data ?? [])
      if (
        job.game &&
        job.state === "COMPLETED" &&
        job.sourceName === source.name
      )
        games.set(job.game.id, job.game);
    return [...games.values()];
  };
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    source: DownloadSource;
  }>();
  const remote = list.filter((s) => s.url);
  const [editing, setEditing] = useState<DownloadSource | null | undefined>();
  const [removingAll, setRemovingAll] = useState(false);
  const [mode, setMode] = useState("url");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  /** The source being read again. */
  const [syncing, setSyncing] = useState<string>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const file = useRef<HTMLInputElement>(null);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await fn();
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      // Partial work (some sources synced, some removed) shows either way.
      await client.invalidateQueries({ queryKey: ["download-sources"] });
      await client.invalidateQueries({ queryKey: ["source-matches"] });
      await client.invalidateQueries({ queryKey: ["game-download-options"] });
      await client.invalidateQueries({
        queryKey: ["catalog-download-availability"],
      });
      setBusy(false);
    }
  }
  function edit(source: DownloadSource | null) {
    setEditing(source);
    setUrl(source?.url ?? "");
    setText("");
    setMode(source && !source.url ? "json" : "url");
    setError("");
  }
  async function sync(which: DownloadSource[]) {
    const done = await run(async () => {
      for (const source of which) {
        setSyncing(source.id);
        await bridge.saveDownloadSource(null, source.url, source.id);
      }
    });
    setSyncing(undefined);
    if (done)
      setStatus(
        which.length === 1
          ? t("{name} sincronizada.", { name: which[0].name })
          : t("Fontes sincronizadas."),
      );
  }
  const active = list.filter((s) => s.enabled);
  const total = active.reduce((sum, s) => sum + s.gameCount, 0);
  function host(url: string) {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  }
  function copy(url: string) {
    void navigator.clipboard.writeText(url).then(
      () => setStatus(t("URL copiada.")),
      () => setError(t("Não foi possível copiar a URL.")),
    );
  }
  return (
    <section className="source-manager">
      {list.length > 0 && (
        <header className="source-head">
          <div>
            <h2>
              {active.length === 0
                ? t("Nenhuma fonte ligada")
                : active.length === 1
                  ? t("{count} downloads em 1 fonte", { count: number(total) })
                  : t("{count} downloads em {sources} fontes", {
                      count: number(total),
                      sources: active.length,
                    })}
            </h2>
            <p>
              {t(
                "Quando você escolhe Baixar em um jogo, o Lince procura em todas as fontes ligadas.",
              )}
            </p>
          </div>
          <div className="source-head-actions">
            <button
              className="button primary"
              disabled={busy}
              onClick={() => edit(null)}
            >
              <CirclePlus size={16} /> {t("Adicionar fonte")}
            </button>
            <button
              className="button outline"
              disabled={busy || !remote.length}
              onClick={() => void sync(remote)}
            >
              <RefreshCw size={16} className={syncing ? "spin" : undefined} />{" "}
              {syncing ? t("Sincronizando…") : t("Sincronizar todas")}
            </button>
          </div>
        </header>
      )}
      {sources.error && (
        <p className="error-message" role="alert">
          {String(sources.error)}
        </p>
      )}
      {error && editing === undefined && !removingAll && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {status && (
        <p className="source-status" role="status">
          {status}
        </p>
      )}
      {!sources.isPending && !list.length && (
        <div className="source-empty">
          <h2>{t("Nenhuma fonte ainda")}</h2>
          <p>
            {t(
              "Uma fonte é uma lista de links de download. Adicione o endereço de uma para o Lince encontrar os jogos nela.",
            )}
          </p>
          <button className="button primary" onClick={() => edit(null)}>
            <CirclePlus size={16} /> {t("Adicionar fonte")}
          </button>
        </div>
      )}
      {list.length > 0 && (
        <ul className="game-rows">
          {list.map((s) => {
            const brought = broughtBy(s);
            return (
              <li
                className={`game-row source-row ${s.enabled ? "" : "off"}`}
                key={s.id}
              >
                <div className="game-row-text">
                  <h3>{s.name}</h3>
                  <p className="facts">
                    <span>
                      <strong>{number(s.gameCount)}</strong> {t("downloads")}
                    </span>
                    <span>
                      {s.url
                        ? host(s.url)
                        : t("Arquivo importado neste computador")}
                    </span>
                  </p>
                  <small role={syncing === s.id ? "status" : undefined}>
                    {syncing === s.id
                      ? t("Sincronizando…")
                      : s.enabled
                        ? t("Atualizada {when}", {
                            when: formatRelative(new Date(s.updatedAt)),
                          })
                        : t("Desligada: o Lince não procura nela")}
                  </small>
                </div>
                {brought.length > 0 && (
                  <div
                    className="source-covers"
                    role="img"
                    aria-label={t("Baixados daqui: {games}", {
                      games: brought.map((game) => game.title).join(", "),
                    })}
                    title={t("Baixados daqui: {games}", {
                      games: brought.map((game) => game.title).join(", "),
                    })}
                  >
                    {brought.slice(0, COVERS).map((game) => (
                      <CoverThumb key={game.id} game={game} />
                    ))}
                    {brought.length > COVERS && (
                      <span>+{brought.length - COVERS}</span>
                    )}
                  </div>
                )}
                <div className="source-row-actions">
                  <button
                    className={`switch ${s.enabled ? "on" : ""}`}
                    role="switch"
                    aria-label={t("Enable {name}", { name: s.name })}
                    aria-checked={s.enabled}
                    title={s.enabled ? t("Desativar fonte") : t("Ativar fonte")}
                    disabled={busy}
                    onClick={() =>
                      void run(() => bridge.setDownloadSource(s.id, !s.enabled))
                    }
                  >
                    <span />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={t("Mais opções de {name}", { name: s.name })}
                    title={t("Mais opções")}
                    aria-haspopup="menu"
                    disabled={busy}
                    onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect();
                      setMenu({ x: box.left, y: box.bottom + 4, source: s });
                    }}
                  >
                    <Ellipsis size={18} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 1 && (
        <button
          className="text-button source-remove-all"
          disabled={busy}
          onClick={() => setRemovingAll(true)}
        >
          {t("Remover todas")}
        </button>
      )}
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(undefined)}
          items={[
            ...(menu.source.url
              ? [
                  {
                    label: t("Sincronizar"),
                    icon: <RefreshCw size={15} />,
                    onSelect: () => void sync([menu.source]),
                  },
                  {
                    label: t("Copiar URL"),
                    icon: <Copy size={15} />,
                    onSelect: () => copy(menu.source.url!),
                  },
                ]
              : [
                  {
                    label: t("Substituir JSON"),
                    icon: <Upload size={15} />,
                    onSelect: () => edit(menu.source),
                  },
                ]),
            {
              label: t("Remover"),
              icon: <Trash2 size={15} />,
              danger: true,
              onSelect: () =>
                void run(() => bridge.removeDownloadSource(menu.source.id)),
            },
          ]}
        />
      )}
      {removingAll && (
        <Modal
          title={t("Remover todas as fontes?")}
          onClose={() => {
            if (!busy) setRemovingAll(false);
          }}
        >
          <p className="muted">
            {t(
              "Os jogos já baixados continuam na sua biblioteca. Você pode adicionar as fontes de novo depois.",
            )}
          </p>
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <div className="modal-footer">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => setRemovingAll(false)}
            >
              {t("Cancelar")}
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  for (const source of list)
                    await bridge.removeDownloadSource(source.id);
                }).then((done) => {
                  if (done) setRemovingAll(false);
                })
              }
            >
              {busy ? t("Removendo…") : t("Remover todas")}
            </button>
          </div>
        </Modal>
      )}
      {editing !== undefined && (
        <Modal
          title={editing ? t("Atualizar fonte") : t("Adicionar fonte")}
          onClose={() => {
            if (!busy) setEditing(undefined);
          }}
        >
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                if (mode === "json") parseDownloadSource(text);
                await bridge.saveDownloadSource(
                  mode === "json" ? text : null,
                  mode === "url" ? url.trim() : null,
                  editing?.id ?? null,
                );
                setEditing(undefined);
              });
            }}
          >
            <div className="tabs">
              <button
                type="button"
                className={mode === "url" ? "selected" : ""}
                onClick={() => setMode("url")}
              >
                <Link size={15} /> {t("URL")}
              </button>
              <button
                type="button"
                className={mode === "json" ? "selected" : ""}
                onClick={() => setMode("json")}
              >
                <FileJson size={15} /> {t("Arquivo ou texto JSON")}
              </button>
            </div>
            {mode === "url" ? (
              <label>
                {t("URL da fonte")}
                <input
                  aria-label={t("URL da fonte")}
                  type="url"
                  required
                  autoFocus
                  placeholder={t("https://example.com/source.json")}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <small>
                  {t(
                    "HTTPS. Refresh imports the latest version without losing the saved source.",
                  )}
                </small>
              </label>
            ) : (
              <>
                <input
                  ref={file}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    void f
                      .text()
                      .then((t) => {
                        setText(t);
                        setError("");
                      })
                      .catch(() =>
                        setError(t("Could not read this JSON file.")),
                      );
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    if (!isDesktop) return file.current?.click();
                    void run(async () => {
                      const json = await bridge.pickSourceJson();
                      if (json !== null) setText(json);
                    });
                  }}
                >
                  <Upload size={16} /> {t("Escolher arquivo JSON")}
                </button>
                <label>
                  {t("Conteúdo JSON")}
                  <textarea
                    aria-label={t("Conteúdo JSON")}
                    rows={10}
                    value={text}
                    required
                    onChange={(e) => setText(e.target.value)}
                    placeholder={
                      '{\n  "name": "My source",\n  "downloads": [\n    { "title": "Game title", "uris": ["magnet:?xt=urn:btih:…"], "fileSize": "32 MB" }\n  ]\n}'
                    }
                  />
                </label>
              </>
            )}
            <p className="hint">
              {t(
                "HTTPS links and magnet entries are imported. Sources are stored on this device; no account is required.",
              )}
            </p>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <button className="button primary" disabled={busy}>
              {busy
                ? t("Importando…")
                : editing
                  ? t("Update source")
                  : t("Importar fonte")}
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
