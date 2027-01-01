import type { CSSProperties } from "react";
import { GameArtwork } from "../../components/GameArtwork";
import type { GameMetadata } from "../../types";
import { t } from "../../i18n";
import type { Coat } from "./LynxArt";
import type { Deed, Line } from "./memory";
import "./Words.css";

/** Its words one by one, with the game's name standing out. */
function spoken(text: string, title?: string) {
  const at = title ? text.indexOf(title) : -1;
  const end = at + (title?.length ?? 0);
  let from = 0;
  return text.split(" ").map((word, index) => {
    const start = from;
    from += word.length + 1;
    const named = at >= 0 && start < end && start + word.length > at;
    // A comma stuck to the name is not part of it.
    const cut = named ? Math.min(word.length, end - start) : 0;
    return (
      <span key={index} style={{ "--i": index } as CSSProperties}>
        {named ? <strong>{word.slice(0, cut)}</strong> : word}
        {named && word.slice(cut)}{" "}
      </span>
    );
  });
}

/** What the lynx is saying: its words, the game they are about, and what can
 * be answered. */
export function Words({
  line,
  coat,
  viewing,
  onHold,
  onAnswer,
  onOpen,
}: {
  line: Line;
  coat: Coat;
  viewing?: string;
  onHold: (held: boolean) => void;
  onAnswer: (deed: Deed) => void;
  onOpen: (game: GameMetadata) => void;
}) {
  const { entry, replies } = line;
  // On the game's own page its cover is already in sight.
  const elsewhere = entry && entry.game.id !== viewing ? entry.game : undefined;
  // "2h 57min" and "2 meses" stay on one line.
  const text = line.text.replace(/(\dh?) (?=\S)/g, "$1\u00a0");
  const title = entry?.game.title.replace(/(\dh?) (?=\S)/g, "$1\u00a0");
  const choice = replies && ["answer", "pick"].includes(replies[0].deed.do);
  return (
    <div
      // A new thing to say is a new balloon, which pops again.
      key={line.key + line.text}
      className={`companion-words words-${coat} ${elsewhere ? "with-cover" : ""}`}
      role="status"
      onPointerEnter={() => onHold(true)}
      onPointerLeave={() => onHold(false)}
      onFocus={() => onHold(true)}
      onBlur={() => onHold(false)}
    >
      {elsewhere && (
        <span className="companion-cover" aria-hidden="true">
          <GameArtwork game={elsewhere} />
        </span>
      )}
      <div>
        <p>{spoken(text, title)}</p>
        {(replies || elsewhere) && (
          <div className={`companion-replies ${choice ? "choice" : ""}`}>
            {replies?.map(({ label, deed }) => (
              <button key={label} onClick={() => onAnswer(deed)}>
                {label}
              </button>
            ))}
            {!replies && elsewhere && (
              <button onClick={() => onOpen(elsewhere)}>{t("Ver jogo")}</button>
            )}
          </div>
        )}
      </div>
      <svg className="companion-tail" viewBox="0 0 26 18" aria-hidden="true">
        <path d="M0 0H24C20 5 19 11 21 18 11 16 3 9 0 0Z" />
      </svg>
    </div>
  );
}
