// The player's download sources, on a computer.
import { useState } from "react";
import {
  CirclePlus,
  FileJson,
  Globe,
  LoaderCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { locale, t } from "../../../i18n";
import { useSourceEditor } from "../useSourceEditor";
import { useSources } from "./useWebGames";
import "./WebDesktop.css";

const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

export function WebSources({ notify }: { notify: (message: string) => void }) {
  const { data: sources = [], refetch } = useSources();
  const { busy, error, addUrl, addFile, sync, remove } = useSourceEditor(
    refetch,
    notify,
  );
  const [url, setUrl] = useState("");
  return (
    <div className="page-content sources-page web-sources">
      <p className="web-lead">
        {t(
          "Uma fonte é uma lista de downloads. O Lince mostra dela só os jogos que rodam no navegador.",
        )}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (url.trim()) void addUrl(url).then((ok) => ok && setUrl(""));
        }}
      >
        <input
          type="url"
          aria-label={t("Endereço da fonte")}
          placeholder="https://"
          spellCheck={false}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          className="button primary"
          disabled={Boolean(busy) || !url.trim()}
        >
          {busy === "url" ? (
            <LoaderCircle className="spin" size={16} />
          ) : (
            <CirclePlus size={16} />
          )}
          {t("Adicionar fonte")}
        </button>
        <button
          type="button"
          className="button outline"
          disabled={Boolean(busy)}
          onClick={() => void addFile()}
        >
          <FileJson size={16} /> {t("Escolher arquivo")}
        </button>
      </form>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      {sources.length > 0 && (
        <ul className="source-list">
          {sources.map((source) => (
            <li className="source-row" key={source.id}>
              <span className="source-mark" aria-hidden>
                {source.url ? <Globe size={18} /> : <FileJson size={18} />}
              </span>
              <div className="source-info">
                <div className="source-title">
                  <h3 title={source.name}>{source.name}</h3>
                </div>
                <p className="source-meta">
                  <span title={source.url || undefined}>
                    {source.url ? host(source.url) : t("Arquivo JSON")}
                  </span>
                  <span>
                    {t("Atualizada em {date}", {
                      date: new Date(source.updatedAt).toLocaleDateString(
                        locale(),
                      ),
                    })}
                  </span>
                </p>
              </div>
              <div className="source-total">
                <strong>{source.games.length.toLocaleString(locale())}</strong>
                <span>{t("jogos")}</span>
              </div>
              <div className="source-row-actions">
                {source.url && (
                  <button
                    className="icon-button"
                    title={t("Atualizar")}
                    aria-label={t("Atualizar {name}", { name: source.name })}
                    disabled={Boolean(busy)}
                    onClick={() => void sync(source)}
                  >
                    <RefreshCw
                      size={16}
                      className={busy === source.id ? "spin" : ""}
                    />
                  </button>
                )}
                <button
                  className="icon-button source-remove"
                  title={t("Remover")}
                  aria-label={t("Remover {name}", { name: source.name })}
                  disabled={Boolean(busy)}
                  onClick={() => void remove(source)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="web-quiet">
        {t(
          "Adicione só fontes em que você confia e jogos que você tem o direito de baixar. Remover uma fonte não apaga os jogos já baixados.",
        )}
      </p>
    </div>
  );
}
