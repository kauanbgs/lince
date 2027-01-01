// What the computer's pages of the web build share: the games on offer, and
// getting one of them into the library.
import { useQuery } from "@tanstack/react-query";
import { t } from "../../../i18n";
import type { GameMetadata } from "../../../types";
import { failed } from "../../../utils/notice";
import { forgetGame } from "../magnets";
import { links, type Links } from "../links";
import type { Tile } from "../mobile/catalog";
import { addSourceFile, downloadSourceGame, pickFiles } from "../mobile/files";
import { useTransfers } from "../mobile/useTransfers";
import { listSources } from "../romStore";
import type { SourceGame } from "../webSources";

export const useSources = () =>
  useQuery({
    queryKey: ["web-sources"],
    queryFn: listSources,
    staleTime: Infinity,
  });

const NO_LINKS: Links = { offers: [], byGame: new Map(), byTile: new Map() };
/** The games of the player's sources, and the catalog's game of each. */
export function useOffers(): Links & { isPending: boolean } {
  const { data, isPending } = useQuery({
    queryKey: ["web-links"],
    queryFn: links,
    staleTime: Infinity,
  });
  return { ...(data ?? NO_LINKS), isPending };
}

/** A source's game as the app's pages know games. Its id is the tile's. */
export const offerGame = (tile: Tile): GameMetadata => ({
  id: tile.key,
  title: tile.title,
  platformId: tile.platformId,
  year: 0,
  developer: "",
  description: "",
  genre: "",
  artwork: "neutral",
  color: "#4fe3a0",
  coverUrl: tile.covers[0],
});

export function useGetGame(
  refresh: () => Promise<void>,
  notify: (message: string) => void,
) {
  const { transfers, start, cancel, clear } = useTransfers();
  const came = async (tile: Pick<Tile, "title">) => {
    await refresh();
    notify(t("{title} está na sua biblioteca.", { title: tile.title }));
  };
  return {
    transfers,
    cancel,
    clear,
    download: async (tile: Tile, version: SourceGame) => {
      const ok = await start(tile.key, tile.title, (onProgress, signal) =>
        downloadSourceGame(version, onProgress, signal),
      );
      if (ok) await came(tile);
    },
    useFile: async (tile: Pick<Tile, "key" | "title">, version: SourceGame) => {
      const [file] = await pickFiles();
      if (!file) return;
      try {
        await addSourceFile(version, file, file.name);
        clear(tile.key);
        await forgetGame(version.id);
        await came(tile);
      } catch (e) {
        notify(failed(e));
      }
    },
  };
}
