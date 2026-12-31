import { useState } from "react";

interface Covers {
  coverUrl?: string | null;
  steamCoverUrl?: string | null;
}

/** Steam covers that did not load; the box stands in for the rest of the
 * session, without asking again on every card. */
const missing = new Set<string>();

/** The cover to show: Steam's where it exists, else the box. */
export const coverOf = ({ coverUrl, steamCoverUrl }: Covers) =>
  steamCoverUrl && !missing.has(steamCoverUrl)
    ? steamCoverUrl
    : (coverUrl ?? undefined);

/** `coverOf`, and what to call when that picture fails to load. */
export function useCover(game: Covers) {
  const [, retry] = useState(0);
  const url = coverOf(game);
  const failed = () => {
    if (!url || url !== game.steamCoverUrl) return false;
    missing.add(url);
    retry((count) => count + 1);
    return true;
  };
  return { url, failed };
}
