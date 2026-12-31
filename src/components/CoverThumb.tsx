import { useState, type ReactNode } from "react";
import { useCover } from "../utils/cover";

/** A small cover for lists, with `children` where there is none. */
export function CoverThumb({
  game,
  children,
}: {
  game: { coverUrl?: string | null; steamCoverUrl?: string | null };
  children?: ReactNode;
}) {
  const cover = useCover(game);
  const [broken, setBroken] = useState<string>();
  if (!cover.url || broken === cover.url) return <>{children}</>;
  return (
    <img
      src={cover.url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!cover.failed()) setBroken(cover.url);
      }}
    />
  );
}
