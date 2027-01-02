// The popular games on the home page follow the player's taste, worked out on
// the PC. The interface only reports what the backend cannot see by itself:
// how long a game's page stayed on screen, which games of a shelf were shown
// and which were opened.
import { useEffect, useRef } from "react";
import { hasBackend, invoke } from "./transport";
import type { Space } from "../db/platforms";
import type { GameMetadata } from "../types";

/** A space's popular games, led by the ones closest to the player's taste. */
export const recommendations = (space: Space) =>
  invoke<GameMetadata[]>("recommendations", { space });

/** Signals are best effort: a lost one must never bother the player. */
function send(command: string, args: Record<string, unknown>) {
  if (hasBackend) void invoke(command, args).catch(() => undefined);
}

export function recommendationsSeen(ids: string[]) {
  if (ids.length) send("recommendations_seen", { ids: ids.slice(0, 50) });
}

export function recommendationOpened(id: string) {
  send("recommendation_opened", { id });
}

/** Shorter visits say nothing; longer ones were probably left open. */
const MIN_SECONDS = 3;
const MAX_SECONDS = 600;

function recordView(game: GameMetadata, seconds: number) {
  if (seconds < MIN_SECONDS) return;
  send("interest_view", {
    game: {
      id: game.id,
      title: game.title,
      platformId: game.platformId,
      year: game.year || 0,
      developer: game.developer ?? "",
      description: "",
      genre: game.genre ?? "",
      genres: game.genres,
      artwork: game.artwork ?? "neutral",
      color: game.color ?? "",
    },
    seconds: Math.min(seconds, MAX_SECONDS),
  });
}

/**
 * Measures how long a game's page is actually on screen: hidden windows and
 * time spent playing do not count. Reported when the page closes.
 */
export function usePageInterest(
  game: GameMetadata | undefined,
  paused: boolean,
) {
  const pausedRef = useRef(paused);
  const clock = useRef<{ total: number; since: number | null }>({
    total: 0,
    since: null,
  });
  const counting = () =>
    !pausedRef.current && typeof document !== "undefined" && !document.hidden;
  const stop = () => {
    const c = clock.current;
    if (c.since !== null) c.total += (Date.now() - c.since) / 1000;
    c.since = null;
  };
  const resume = () => {
    if (clock.current.since === null && counting())
      clock.current.since = Date.now();
  };
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) stop();
    else resume();
  }, [paused]);
  useEffect(() => {
    if (!game) return;
    clock.current = { total: 0, since: null };
    resume();
    const visibility = () => (document.hidden ? stop() : resume());
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
      recordView(game, clock.current.total);
    };
    // A new page starts a new count; the same game re-rendered does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id]);
}
