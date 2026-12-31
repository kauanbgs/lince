// The player's own download sources, on the phone.
import { useState } from "react";
import { FileJson, LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import { t } from "../../../i18n";
import { formatRelative } from "../../../utils/format";
import { failed, readNotice } from "../../../utils/notice";
import { deleteSource, putSource } from "../romStore";
import {
  fetchSource,
  parseSource,
  SourceError,
  type WebSource,
} from "../webSources";
import { pickFiles } from "./files";

const explain = (error: unknown) => {
  if (!(error instanceof SourceError)) return readNotice(failed(error)).text;
  switch (error.reason) {
    case "json":
      return t(
        "Isso não é uma fonte. Ela precisa ser um JSON com nome e downloads.",
      );
    case "empty":
      return t(
        "Nenhum jogo dessa fonte roda no celular. Links magnet e jogos de PC funcionam só no app do computador.",
      );
    default:
      return t(
        "O navegador não conseguiu ler esse endereço. Confira o link ou abra-o no navegador, salve o arquivo e use “Escolher arquivo”.",
      );
  }
};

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
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const add = async (
    key: string,
    read: () => Promise<WebSource | undefined>,
  ) => {
    setBusy(key);
    setError("");
    try {
      const source = await read();
      if (!source) return;
      await putSource(source);
      await onChange();
      setUrl("");
      notify(
        t("{count} jogos de {name} rodam no celular.", {
          count: source.games.length,
          name: source.name,
        }),
      );
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="m-page">
      <p className="m-lead">
        {t(
          "Uma fonte é uma lista de downloads. O Lince mostra dela só os jogos que rodam no celular.",
        )}
      </p>
      <form
        className="m-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (url.trim()) void add("url", () => fetchSource(url));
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
          onClick={() =>
            void pickFiles().then(
              ([file]) =>
                file && add("file", async () => parseSource(await file.text())),
            )
          }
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
                  onClick={() =>
                    void add(source.id, () => fetchSource(source.url))
                  }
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
                onClick={() =>
                  void deleteSource(source.id)
                    .then(onChange)
                    .catch((e) => notify(failed(e)))
                }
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
