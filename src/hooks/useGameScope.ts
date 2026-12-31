import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { spaceOf, spacesOf, type Space } from "../db/platforms";
import { bridge } from "../services/bridge";
import { isWebPlay } from "../services/webPlay";
import { defaultSettings, type GameScope, type LibraryGame } from "../types";

/** Which games the player chose to see, and the spaces that leaves. */
export function useGameScope(): { scope: GameScope; spaces: Space[] } {
  const { data: settings = defaultSettings } = useQuery({
    queryKey: ["settings"],
    queryFn: bridge.settings,
  });
  const scope = isWebPlay ? "all" : (settings.gameScope ?? "all");
  return useMemo(() => ({ scope, spaces: spacesOf(scope) }), [scope]);
}

/** The library never hides a game the player added, whatever they chose. */
export const librarySpaces = (
  spaces: Space[],
  library: LibraryGame[],
): Space[] =>
  (["pc", "consoles"] as const).filter(
    (space) =>
      spaces.includes(space) ||
      library.some((x) => spaceOf(x.game.platformId) === space),
  );

/** Drops what the catalog answered for the previous choice. */
export function forgetCatalog(client: QueryClient) {
  for (const key of [
    "catalog",
    "catalog-home",
    "catalog-suggest",
    "recommendations",
  ])
    void client.resetQueries({ queryKey: [key] });
}
