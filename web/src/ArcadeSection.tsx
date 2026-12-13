import { useEffect, useState } from "react";
import { ROOT, t } from "./i18n";
import partyUrl from "../../src-tauri/src/remote_play/party-url.txt?raw";

/** The Party server, which also serves the Arcade; a local one in
 * development (VITE_SOCIAL_URL). */
const API = (import.meta.env.VITE_SOCIAL_URL || partyUrl)
  .trim()
  .replace(/\/$/, "");
export const ARCADE_URL = `${API}/arcade`;
const CODE = /^[A-Z2-9]{6}$/;
// Game art comes only from the catalogs' image hosts, as on the Arcade.
const ART =
  /^https:\/\/images\.(?:launchbox-app\.com|igdb\.com)\/[A-Za-z0-9_./-]{1,200}$/;
const SHOWN = 3;
/** The covers shown while no kiosk is open. */
const WALL = ["mario-kart", "zelda", "sonic"];
const REFRESH_MS = 30000;

interface Kiosk {
  code: string;
  title: string;
  host: string;
  art: string;
  free: boolean;
  waiting: number;
}
/** One kiosk as the Arcade lists it, or null when it cannot be shown. */
function kiosk(value: unknown): Kiosk | null {
  if (!value || typeof value !== "object") return null;
  const room = value as Record<string, unknown>;
  if (typeof room.code !== "string" || !CODE.test(room.code)) return null;
  const game = (room.game ?? {}) as Record<string, unknown>;
  const art = [game.background, game.cover].find(
    (url): url is string => typeof url === "string" && ART.test(url),
  );
  return {
    code: room.code,
    title: String(game.title ?? "").slice(0, 80) || t("A game"),
    host: String(room.host ?? "").slice(0, 40),
    art: art ?? "",
    free: !room.playing,
    waiting: Number.isSafeInteger(room.waiting) ? Number(room.waiting) : 0,
  };
}

/** The Arcade on the site: what it is, the kiosks open now and the way in. */
export function ArcadeSection({ onOpen }: { onOpen: (where: string) => void }) {
  const [kiosks, setKiosks] = useState<Kiosk[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => {
      if (document.hidden) return;
      fetch(`${API}/api/arcade`, { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : { rooms: [] }))
        .then((data: { rooms?: unknown[] }) => {
          if (!live) return;
          const open = (Array.isArray(data.rooms) ? data.rooms : [])
            .map(kiosk)
            .filter((entry): entry is Kiosk => entry !== null)
            // Free kiosks first, then the shortest lines.
            .sort(
              (a, b) =>
                Number(!a.free) - Number(!b.free) || a.waiting - b.waiting,
            );
          setKiosks(open);
        })
        .catch(() => live && setKiosks([]));
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  const free = kiosks?.filter((entry) => entry.free).length ?? 0;
  const status =
    kiosks === null
      ? t("Checking which kiosks are open…")
      : !kiosks.length
        ? t("No kiosk is open right now.")
        : kiosks.length === 1
          ? free
            ? t("1 kiosk open now, free to play.")
            : t("1 kiosk open now.")
          : free
            ? t("{count} kiosks open now, {free} free to play.", {
                count: String(kiosks.length),
                free: String(free),
              })
            : t("{count} kiosks open now.", { count: String(kiosks.length) });
  return (
    <section className="arcade wrap" id="arcade" aria-labelledby="arcade-title">
      <div className="arcade-panel">
        <div className="arcade-copy">
          <span className="arcade-badge">
            <i aria-hidden="true" />
            {t("Arcade · live")}
          </span>
          <h2 id="arcade-title">{t("Play on someone else's PC")}</h2>
          <p>
            {t(
              "In the Arcade, Lince players leave a game running on their PC for anyone to play. Get in line and play your turn from the browser, with no account and nothing to install.",
            )}
          </p>
          <ul className="arcade-perks">
            <li>{t("No account")}</li>
            <li>{t("Nothing to install")}</li>
            <li>{t("Free of charge")}</li>
          </ul>
          <div className="arcade-action">
            <a
              className="download"
              href={ARCADE_URL}
              onClick={() => onOpen("section")}
            >
              {t("Open the Arcade")}
            </a>
            <span className="arcade-live" aria-live="polite">
              {kiosks !== null && kiosks.length > 0 && <i aria-hidden="true" />}
              {status}
            </span>
          </div>
          <p className="arcade-note">
            {t(
              "Want to open yours? In Lince, go to Play with friends and set up a kiosk with one of your games.",
            )}
          </p>
        </div>
        {kiosks && kiosks.length > 0 ? (
          <ul className="arcade-kiosks">
            {kiosks.slice(0, SHOWN).map((entry) => (
              <li key={entry.code}>
                <a
                  href={`${ARCADE_URL}/${entry.code}`}
                  onClick={() => onOpen("kiosk")}
                >
                  {entry.art ? (
                    <img
                      src={entry.art}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="arcade-kiosk-blank" />
                  )}
                  <span
                    className={entry.free ? "arcade-chip free" : "arcade-chip"}
                  >
                    {entry.free
                      ? t("Free")
                      : entry.waiting
                        ? t("{count} in line", { count: String(entry.waiting) })
                        : t("In a game")}
                  </span>
                  <span className="arcade-kiosk-text">
                    <b>{entry.title}</b>
                    {entry.host && (
                      <small>{t("On {host}'s PC", { host: entry.host })}</small>
                    )}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="arcade-wall" aria-hidden="true">
            {WALL.map((id) => (
              <li key={id}>
                <img src={`${ROOT}art/${id}.jpg`} alt="" loading="lazy" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
