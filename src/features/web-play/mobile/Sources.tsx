// The player's own download sources, on the phone.
import { useState } from "react";
import { FileJson, LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import { t } from "../../../i18n";
import { formatRelative } from "../../../utils/format";
import { useSourceEditor } from "../useSourceEditor";
import type { WebSource } from "../webSources";

export function Sources({
  sources,
  onChange,
  notify,
}: {
  sources: WebSource[];
  onChange: () => Promise<unknown>;
  notify: (message: string) => void;
}) {
  const [url, setUrl] = useState("");
  const { busy, error, addUrl, addFile, sync, remove } = useSourceEditor(
    onChange,
    notify,
  );

  return (
    <div className="m-page">
      <p className="m-lead">
        {t(
          "Uma fonte é uma lista de downloads. O Lince mostra dela só os jogos que rodam no navegador.",
        )}
      </p>
      <form
        className="m-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (url.trim()) void addUrl(url).then((ok) => ok && setUrl(""));
        }}
      >
        <label htmlFor="source-url">{t("Endereço da fonte")}</label>
        <input
          id="source-url"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="https://"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          className="m-button primary"
          disabled={Boolean(busy) || !url.trim()}
        >
          {busy === "url" && <LoaderCircle className="spin" size={18} />}
          {t("Adicionar fonte")}
        </button>
        <button
          type="button"
          className="m-button"
          disabled={Boolean(busy)}
          onClick={() => void addFile()}
        >
          <FileJson size={18} /> {t("Escolher arquivo")}
        </button>
      </form>
      {error && (
        <p className="m-error" role="alert">
          {error}
        </p>
      )}
      {sources.length > 0 && (
        <ul className="m-sources">
          {sources.map((source) => (
            <li key={source.id}>
              <div>
                <strong>{source.name}</strong>
                <small>
                  {t("{count} jogos, atualizada {when}", {
                    count: source.games.length,
                    when: formatRelative(new Date(source.updatedAt)),
                  })}
                </small>
              </div>
              {source.url && (
                <button
                  className="m-icon"
                  aria-label={t("Atualizar {name}", { name: source.name })}
                  disabled={Boolean(busy)}
                  onClick={() => void sync(source)}
                >
                  <RefreshCw
                    size={19}
                    className={busy === source.id ? "spin" : ""}
                  />
                </button>
              )}
              <button
                className="m-icon"
                aria-label={t("Remover {name}", { name: source.name })}
                disabled={Boolean(busy)}
                onClick={() => void remove(source)}
              >
                <Trash2 size={19} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="m-quiet">
        {t(
          "Adicione só fontes em que você confia e jogos que você tem o direito de baixar. Remover uma fonte não apaga os jogos já baixados.",
        )}
      </p>
    </div>
  );
}
