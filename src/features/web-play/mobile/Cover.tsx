import { useState } from "react";
import { platformById } from "../../../db/platforms";
import type { Tile } from "./catalog";

/** Covers already tried in this visit, so scrolling back asks nothing. */
const missing = new Set<string>();

export function Cover({ tile, eager }: { tile: Tile; eager?: boolean }) {
  const [, setTries] = useState(0);
  const url = tile.covers.slice(0, 5).find((x) => !missing.has(x));
  return (
    <span className={`m-cover ${tile.screenshot ? "screenshot" : ""}`}>
      {url ? (
        <img
          key={url}
          src={url}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => {
            missing.add(url);
            setTries((n) => n + 1);
          }}
        />
      ) : (
        <span className="m-cover-name">
          <b>{tile.title}</b>
          {platformById(tile.platformId)?.shortName}
        </span>
      )}
    </span>
  );
}
