import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";
import { useEmulators, useLibrary } from "../../hooks/useLibrary";
import { isTauri } from "../../services/transport";
import { GameArtwork } from "../../components/GameArtwork";
import { hasRuntimeMenu } from "../../components/InGameMenuHelp";
import { t } from "../../i18n";
import type { PartySession, PartyState } from "./partySession";
import {
  closeAllKiosks,
  closeKiosk,
  freeKioskSlot,
  nextKioskName,
  KIOSK_SLOTS,
  kioskRoomsStore,
  openKiosk,
  type KioskRoomEntry,
} from "./kioskRooms";
import {
  KIOSK_GAME_ID,
  KIOSK_MINUTES,
  kioskSetupError,
  loadKioskSetup,
  saveKioskSetup,
  type KioskSetup,
} from "./partyKiosk";

/** Chooses the kiosk's game and the turn length, then opens the kiosk. */
export function KioskSetupForm({
  defaultName,
  onOpen,
  onCancel,
}: {
  defaultName: string;
  onOpen: (setup: KioskSetup) => void;
  onCancel: () => void;
}) {
  const library = useLibrary();
  const emulators = useEmulators();
  const saved = useMemo(loadKioskSetup, []);
  const [name, setName] = useState(defaultName);
  const [minutes, setMinutes] = useState(saved?.minutes || 15);
  const [chosen, setChosen] = useState<string | null>(
    () => saved?.games[0]?.id ?? null,
  );
  const [filter, setFilter] = useState("");
  const games = useMemo(
    () =>
      (library.data ?? [])
        .filter(
          (entry) =>
            entry.item.installed &&
            KIOSK_GAME_ID.test(entry.item.id) &&
            // A kiosk opens only what runs in the Lince Runtime (kiosk.rs).
            hasRuntimeMenu(entry, emulators.data ?? []),
        )
        .map((entry) => ({
          id: entry.item.id,
          title: entry.game.title,
          game: entry.game,
        }))
        .sort((a, b) => a.title.localeCompare(b.title)),
    [library.data, emulators.data],
  );
  const query = filter.trim().toLowerCase();
  const shown = games.filter((game) =>
    game.title.toLowerCase().includes(query),
  );
  const picked = games.find((game) => game.id === chosen);
  const setup: KioskSetup = {
    name,
    minutes,
    games: picked
      ? [
          {
            id: picked.id,
            title: picked.title,
            cover: picked.game.coverUrl,
            background:
              picked.game.backgroundUrl ?? picked.game.screenshots?.[0],
          },
        ]
      : [],
  };
  const problem = kioskSetupError(setup);
  const open = () => {
    if (problem) return;
    saveKioskSetup(setup);
    onOpen(setup);
  };
  return (
    <div className="party-kiosk-setup">
      <label>
        {t("Nome do quiosque")}
        <input
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <fieldset className="party-kiosk-minutes">
        <legend>{t("Cada vez dura")}</legend>
        <div>
          {KIOSK_MINUTES.map((value) => (
            <label key={value} className={value === minutes ? "on" : ""}>
              <input
                type="radio"
                name={`kiosk-minutes-${defaultName}`}
                checked={value === minutes}
                onChange={() => setMinutes(value)}
              />
              {t("{minutes} min", { minutes: value })}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="party-kiosk-games">
        <legend>
          {picked
            ? t("Jogo do quiosque: {title}", { title: picked.title })
            : t("Escolha o jogo do quiosque")}
        </legend>
        <div className="party-kiosk-games-head">
          <span className="party-kiosk-search">
            <Search size={14} />
            <input
              value={filter}
              placeholder={t("Buscar na biblioteca")}
              aria-label={t("Buscar na biblioteca")}
              onChange={(event) => setFilter(event.target.value)}
            />
          </span>
        </div>
        {library.isLoading || emulators.isLoading ? (
          <p>{t("Carregando a biblioteca…")}</p>
        ) : !games.length ? (
          <p>
            {t(
              "Você ainda não tem um jogo que o quiosque abra. Ele funciona com jogos de console que rodam no próprio Lince; PC, PS3 e Switch ficam de fora.",
            )}
          </p>
        ) : !shown.length ? (
          <p>{t("Nenhum jogo com esse nome.")}</p>
        ) : (
          <ul>
            {shown.map((game) => (
              <li key={game.id}>
                <label className={chosen === game.id ? "on" : ""}>
                  <input
                    type="radio"
                    name={`kiosk-game-${defaultName}`}
                    checked={chosen === game.id}
                    onChange={() => setChosen(game.id)}
                  />
                  <GameArtwork game={game.game} />
                  <span>{game.title}</span>
                  {chosen === game.id && (
                    <Check size={14} className="party-kiosk-tick" />
                  )}
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      {games.length > 0 && (
        <p className="party-note">
          {t("Jogos de PC, PS3 e Switch não abrem no quiosque.")}
        </p>
      )}
      <p className="party-note">
        {t(
          "Sirva só jogos que você pode distribuir, como homebrew com licença livre. Quem entrar joga com o controle J1 e só vê a janela do jogo, que abre sozinha quando chega a vez.",
        )}
      </p>
      {problem && setup.games.length > 0 && (
        <p className="party-friends-error">{t(problem)}</p>
      )}
      <div className="party-kiosk-actions">
        <button
          className="button primary party-create"
          disabled={!isTauri || Boolean(problem)}
          onClick={open}
        >
          {t("Abrir quiosque")}
        </button>
        <button className="button secondary" onClick={onCancel}>
          {t("Cancelar")}
        </button>
      </div>
    </div>
  );
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** An open kiosk: who plays now and for how long, who waits, and its link. */
export function KioskRoom({
  room,
  session,
}: {
  room: PartyState;
  session: PartySession;
}) {
  const [copied, setCopied] = useState(false);
  const player = room.guests.find((guest) => guest.player === 1);
  const line = room.guests.filter((guest) => guest.player === null);
  const minutes = room.kiosk?.minutes ?? 0;
  const now = useNow(Boolean(player?.ends));
  const left = player?.ends ? Math.max(0, player.ends - now) : 0;
  const clock = `${Math.floor(left / 60000)}:${String(
    Math.floor(left / 1000) % 60,
  ).padStart(2, "0")}`;
  const share = minutes ? Math.min(1, left / (minutes * 60000)) : 0;
  const game = room.kiosk?.games.find((g) => g.id === room.kioskGame);
  const arcade = room.url ? new URL("/arcade", room.url).href : "";
  const copy = () =>
    void navigator.clipboard.writeText(room.url).then(() => setCopied(true));
  // At worst, the turn now playing just began.
  const startsIn = (place: number) =>
    Math.ceil((player ? left / 60000 : 0) + place * minutes);
  return (
    <section className="party-kiosk" aria-label={t("Quiosque")}>
      <div className={`party-kiosk-now ${player ? "playing" : ""}`}>
        {player ? (
          <>
            <div className="party-kiosk-now-head">
              <strong>{t("{name} está jogando", { name: player.name })}</strong>
              <span className="party-kiosk-clock" aria-hidden={!player.ends}>
                {player.ends ? clock : ""}
              </span>
            </div>
            {player.ends && (
              <div
                className="party-kiosk-time"
                role="progressbar"
                aria-label={t("Tempo restante")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(share * 100)}
                aria-valuetext={clock}
              >
                <span style={{ width: `${share * 100}%` }} />
              </div>
            )}
            <p>
              {game && !room.kioskBusy ? (
                game.title
              ) : (
                <>
                  <LoaderCircle size={13} className="spin" />
                  {t("Abrindo o jogo…")}
                </>
              )}
            </p>
            <button
              className="button secondary"
              onClick={() => session.removeGuest(player.id)}
            >
              {t("Encerrar esta vez")}
            </button>
          </>
        ) : (
          <p>{t("Ninguém jogando. Quem abrir o link joga na hora.")}</p>
        )}
      </div>
      <div className="party-kiosk-queue">
        <strong>{t("Fila ({count})", { count: line.length })}</strong>
        {line.length ? (
          <ol className="party-kiosk-line" aria-label={t("Fila")}>
            {line.map((guest, index) => (
              <li key={guest.id}>
                <span className="party-kiosk-place">{index + 1}</span>
                <span className="party-kiosk-who">{guest.name}</span>
                {minutes > 0 && (
                  <small>
                    {t("começa em até {minutes} min", {
                      minutes: startsIn(index),
                    })}
                  </small>
                )}
                <button
                  className="text-button"
                  aria-label={t("Tirar {name} da fila", { name: guest.name })}
                  onClick={() => session.removeGuest(guest.id)}
                >
                  {t("Tirar da fila")}
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p>{t("Ninguém esperando na fila.")}</p>
        )}
      </div>
      <div className="party-link-copy">
        <input
          readOnly
          value={room.url}
          aria-label={t("Link do quiosque")}
          onFocus={(event) => event.currentTarget.select()}
        />
        <button className="button secondary" onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? t("Link copiado") : t("Copiar link")}
        </button>
      </div>
      {arcade && (
        <p className="party-note">
          {t("Também aparece na vitrine: {arcade}", { arcade })}
        </p>
      )}
    </section>
  );
}

/** One open kiosk as a line: its name, who plays and for how long, its line,
 * and its link. Opens to the whole room; a lone kiosk starts open. */
function KioskCard({
  entry,
  alone,
}: {
  entry: KioskRoomEntry;
  alone: boolean;
}) {
  const { session } = entry;
  const room = useSyncExternalStore(
    session.partyStore.subscribe,
    session.partyStore.snapshot,
  );
  const [open, setOpen] = useState(alone);
  const [copied, setCopied] = useState(false);
  const setup = room.kiosk;
  const name = setup?.name || t("Quiosque");
  const player = room.guests.find((guest) => guest.player === 1);
  const waiting = room.guests.filter((guest) => guest.player === null).length;
  const now = useNow(Boolean(player?.ends));
  const left = player?.ends ? Math.max(0, player.ends - now) : 0;
  const clock = `${Math.floor(left / 60000)}:${String(
    Math.floor(left / 1000) % 60,
  ).padStart(2, "0")}`;
  const game = setup?.games.find((g) => g.id === room.kioskGame);
  const copy = () =>
    void navigator.clipboard.writeText(room.url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  const status =
    room.phase === "connecting" ? (
      <>
        <LoaderCircle size={13} className="spin" />
        {t("Abrindo quiosque…")}
      </>
    ) : room.error ? (
      <span className="party-kiosk-row-error">{t(room.error)}</span>
    ) : player ? (
      <>
        <span className="party-kiosk-row-player">
          {t("{name} jogando", { name: player.name })}
          {game ? ` · ${game.title}` : ""}
        </span>
        {player.ends && <span className="party-kiosk-clock">{clock}</span>}
      </>
    ) : (
      t("Livre")
    );
  return (
    <article className={`party-kiosk-card ${open ? "open" : ""}`}>
      <div className="party-kiosk-row">
        <button
          className="party-kiosk-row-toggle"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronRight size={16} aria-hidden className="party-kiosk-chevron" />
          <span className="party-kiosk-row-text">
            <strong>{name}</strong>
            <span className="party-kiosk-row-status">{status}</span>
          </span>
          {room.phase === "open" && (
            <span className={`party-kiosk-row-line ${waiting ? "busy" : ""}`}>
              {t("Fila: {count}", { count: waiting })}
            </span>
          )}
        </button>
        {room.url && (
          <button
            className="icon-button"
            aria-label={
              copied ? t("Link copiado") : t("Copiar link de {name}", { name })
            }
            title={copied ? t("Link copiado") : t("Copiar link")}
            onClick={copy}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
        )}
        <button
          className="icon-button"
          aria-label={t("Fechar {name}", { name })}
          title={t("Fechar quiosque")}
          onClick={() => closeKiosk(entry.slot)}
        >
          <X size={16} />
        </button>
      </div>
      {open && (
        <div className="party-kiosk-details">
          {setup && (
            <p className="party-note">
              {t("{minutes} min por vez · {title}", {
                minutes: setup.minutes,
                title: setup.games[0]?.title ?? "",
              })}
            </p>
          )}
          {room.phase === "open" && <KioskRoom room={room} session={session} />}
        </div>
      )}
    </article>
  );
}

export function KioskList({ defaultName }: { defaultName: string }) {
  const rooms = useSyncExternalStore(
    kioskRoomsStore.subscribe,
    kioskRoomsStore.snapshot,
  );
  const [setup, setSetup] = useState(false);
  const [closingAll, setClosingAll] = useState(false);
  const free = freeKioskSlot(rooms) !== null;
  const savedName = useMemo(
    () => loadKioskSetup()?.name || defaultName,
    [defaultName, setup],
  );
  const open = (value: KioskSetup) => {
    if (openKiosk(value) !== null) setSetup(false);
  };
  return (
    <div className="party-kiosk-intro">
      <strong>
        {rooms.length
          ? t("Quiosques ({count} de {max})", {
              count: rooms.length,
              max: KIOSK_SLOTS,
            })
          : t("Modo quiosque")}
      </strong>
      <p>
        {rooms.length
          ? t(
              "Cada quiosque tem o próprio jogo e a própria fila. Os jogos rodam em janelas próprias, atrás das suas, e não usam seu teclado nem seus controles.",
            )
          : t(
              "Deixe o PC servindo jogos para qualquer pessoa na vitrine do Lince Arcade. Uma pessoa joga por vez, as outras esperam na fila.",
            )}
      </p>
      {rooms.length > 0 && (
        <div className="party-kiosk-rows">
          {rooms.map((entry) => (
            <KioskCard
              key={entry.slot}
              entry={entry}
              alone={rooms.length === 1}
            />
          ))}
        </div>
      )}
      {rooms.length > 1 &&
        (closingAll ? (
          <div className="party-kiosk-close-all" role="group">
            <span>
              {t(
                "Fechar os {count} quiosques? Quem está jogando sai da partida.",
                {
                  count: rooms.length,
                },
              )}
            </span>
            <button
              className="button danger"
              onClick={() => {
                closeAllKiosks();
                setClosingAll(false);
              }}
            >
              {t("Fechar todos")}
            </button>
            <button
              className="button secondary"
              onClick={() => setClosingAll(false)}
            >
              {t("Cancelar")}
            </button>
          </div>
        ) : (
          <button
            className="text-button party-kiosk-close-all"
            onClick={() => setClosingAll(true)}
          >
            {t("Fechar todos os quiosques")}
          </button>
        ))}
      {setup && free ? (
        <KioskSetupForm
          // Another kiosk starts from the saved games, under a name of its own.
          defaultName={nextKioskName(savedName, rooms)}
          onOpen={open}
          onCancel={() => setSetup(false)}
        />
      ) : free ? (
        <button
          className="button secondary"
          disabled={!isTauri}
          onClick={() => setSetup(true)}
        >
          {rooms.length ? t("Abrir outro quiosque") : t("Configurar quiosque")}
        </button>
      ) : (
        <p className="party-note">{t("Feche um quiosque para abrir outro.")}</p>
      )}
    </div>
  );
}
