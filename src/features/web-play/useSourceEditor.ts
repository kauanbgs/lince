// Adding, refreshing and removing the player's download sources. The phone
// and the computer show them differently but do the same.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { t } from "../../i18n";
import { failed, readNotice } from "../../utils/notice";
import { forgetLinks } from "./links";
import { pickFiles } from "./mobile/files";
import { deleteSource, putSource } from "./romStore";
import {
  fetchSource,
  parseSource,
  SourceError,
  type WebSource,
} from "./webSources";

const explain = (error: unknown) => {
  if (!(error instanceof SourceError)) return readNotice(failed(error)).text;
  switch (error.reason) {
    case "json":
      return t(
        "Isso não é uma fonte. Ela precisa ser um JSON com nome e downloads.",
      );
    case "empty":
      return t(
        "Nenhum jogo dessa fonte roda no navegador. Jogos de PC e de consoles mais novos funcionam só no aplicativo.",
      );
    default:
      return t(
        "O navegador não conseguiu ler esse endereço. Confira o link ou abra-o no navegador, salve o arquivo e use “Escolher arquivo”.",
      );
  }
};

export function useSourceEditor(
  onChange: () => Promise<unknown>,
  notify: (message: string) => void,
) {
  const client = useQueryClient();
  const changed = async () => {
    forgetLinks();
    await onChange();
    for (const key of ["web-links", "catalog-download-availability"])
      void client.invalidateQueries({ queryKey: [key] });
  };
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
      if (!source) return false;
      await putSource(source);
      await changed();
      notify(
        t("{count} jogos de {name} rodam no navegador.", {
          count: source.games.length,
          name: source.name,
        }),
      );
      return true;
    } catch (e) {
      setError(explain(e));
      return false;
    } finally {
      setBusy("");
    }
  };
  return {
    /** What is being read: "url", "file" or a source's id. */
    busy,
    error,
    addUrl: (url: string) => add("url", () => fetchSource(url)),
    addFile: () =>
      add("file", async () => {
        const [file] = await pickFiles();
        return file && parseSource(await file.text());
      }),
    sync: (source: WebSource) => add(source.id, () => fetchSource(source.url)),
    remove: (source: WebSource) =>
      deleteSource(source.id)
        .then(changed)
        .catch((e) => notify(failed(e))),
  };
}
