import { useQueries } from "@tanstack/react-query";
import { bridge } from "../services/bridge";
import { availabilityBatches } from "../services/downloadAvailability";
import { isWebPlay } from "../services/webPlay";
import type { GameMetadata } from "../types";

/** The web build knows which console's game each source has. */
const webTitles = (games: GameMetadata[]) =>
  import("../features/web-play/links").then((m) => m.availableTitles(games));

export function useDownloadAvailability(games: GameMetadata[]) {
  const results = useQueries({
    queries: availabilityBatches(games.map((game) => game.title)).map(
      (titles) => ({
        queryKey: ["catalog-download-availability", titles],
        queryFn: () =>
          isWebPlay
            ? webTitles(games.filter((game) => titles.includes(game.title)))
            : bridge.availableDownloadTitles(titles),
        // SourceManager invalidates this prefix when sources change.
        staleTime: Infinity,
      }),
    ),
  });
  return new Set(results.flatMap((result) => result.data ?? []));
}
