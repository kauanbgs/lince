import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Heart, House, Moon, EyeOff, Shirt } from "lucide-react";
import { ContextMenu } from "../../components/ContextMenu";
import { bridge } from "../../services/bridge";
import { socialStore } from "../../services/social";
import { listen } from "../../services/transport";
import type { AppSettings, GameMetadata, LibraryGame } from "../../types";
import { motionEnabled } from "../../utils/motion";
import { t } from "../../i18n";
import { Lynx } from "./lynx";
import { LynxArt, type Act, type Coat, type Outfit } from "./LynxArt";
import {
  aboutGame,
  afterGame,
  openings,
  type Line,
  type Memory,
} from "./memory";
import "./Companion.css";
import "./LynxArt.css";

const Wardrobe = lazy(() => import("./Wardrobe"));
/** The opening it used last, so the next visit starts with another. */
const SAID = "lince-companion-said";
const OPENING_AFTER = 3500;

export function Companion({
  library,
  playing,
  level,
  coat = "classic",
  outfit = "none",
  onLevel,
  onWear,
  onOpen,
}: {
  library: LibraryGame[];
  playing?: LibraryGame;
  level: "free" | "bed";
  onLevel: (level: NonNullable<AppSettings["companion"]>) => void;
  coat?: Coat;
  outfit?: Outfit;
  onWear: (coat: Coat, outfit: Outfit) => void;
  onOpen: (game: GameMetadata) => void;
}) {
  const [act, setAct] = useState<Act>();
  const [wardrobe, setWardrobe] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const shape = useRef<HTMLSpanElement>(null);
  const lynx = useRef<Lynx>(undefined);
  const [line, setLine] = useState<Line>();
  const [hearts, setHearts] = useState<{ id: number; x: number }[]>([]);
  const [menu, setMenu] = useState<{ x: number; y: number }>();
  const { data: sessions, refetch } = useQuery({
    queryKey: ["play-history"],
    queryFn: bridge.playHistory,
  });
  const overview = useQuery({
    queryKey: ["achievements-overview"],
    queryFn: bridge.achievementsOverview,
  }).data;
  const friendRows = useSyncExternalStore(
    socialStore.subscribe,
    socialStore.snapshot,
  ).friends;
  const memory = useMemo<Memory>(
    () => ({
      library,
      sessions: sessions ?? [],
      achievements:
        overview?.state === "ready"
          ? new Map(
              overview.games.flatMap((game) =>
                game.progress
                  ? [[game.libraryItemId, game.progress] as const]
                  : [],
              ),
            )
          : undefined,
      friends: friendRows.flatMap((friend) =>
        friend.displayName &&
        friend.presence?.status !== "offline" &&
        friend.presence?.playing
          ? [{ name: friend.displayName, title: friend.presence.playing.title }]
          : [],
      ),
    }),
    [library, sessions, overview, friendRows],
  );
  const latest = useRef(memory);
  latest.current = memory;

  const say = useCallback((next?: Line) => {
    if (lynx.current) lynx.current.talking = Boolean(next);
    setLine(next);
  }, []);
  useEffect(() => {
    if (!line) return;
    const hide = setTimeout(() => say(), 4500 + line.text.length * 55);
    return () => clearTimeout(hide);
  }, [line, say]);

  const away = Boolean(playing);
  useEffect(() => {
    if (away || !body.current || !shape.current) return;
    const creature = new Lynx(body.current, shape.current);
    lynx.current = creature;
    creature.onAct = setAct;
    if (level === "bed") creature.sleep(true);
    return () => {
      creature.destroy();
      setAct(undefined);
      lynx.current = undefined;
    };
    // The level is followed below; only coming and going starts it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [away]);
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) started.current = true;
    else if (level === "bed") lynx.current?.sleep(true);
    else lynx.current?.roam();
  }, [level]);

  // One opening per visit, once there is something to remember.
  const opened = useRef(false);
  const ready = library.length > 0 && sessions !== undefined;
  useEffect(() => {
    if (!ready || opened.current || away || level !== "free") return;
    let open = 0;
    const attempt = () => {
      // In someone's hand or behind a window: it waits for a better time.
      if (
        lynx.current?.busy ||
        document.querySelector("[aria-modal='true'],.modal-backdrop")
      ) {
        open = window.setTimeout(attempt, OPENING_AFTER);
        return;
      }
      opened.current = true;
      const options = openings(latest.current);
      const before = localStorage.getItem(SAID);
      const key = (x: Line) => `${x.key}:${x.entry?.item.id ?? ""}`;
      const next = options.find((x) => key(x) !== before) ?? options[0];
      if (!next) return;
      localStorage.setItem(SAID, key(next));
      say(next);
    };
    open = window.setTimeout(attempt, OPENING_AFTER);
    return () => clearTimeout(open);
  }, [ready, away, level, say]);

  // A game closed: it comes back with what it saw.
  const unlocked = useRef(0);
  const played = useRef<LibraryGame>(undefined);
  useEffect(() => {
    const unlisten = listen<{ count: number }>(
      "achievements-unlocked",
      ({ payload }) => {
        unlocked.current += payload.count;
        lynx.current?.celebrate();
      },
    );
    return () => void unlisten.then((stop) => stop());
  }, []);
  useEffect(() => {
    if (playing) {
      played.current = playing;
      unlocked.current = 0;
      say();
      return;
    }
    const entry = played.current;
    if (!entry) return;
    played.current = undefined;
    opened.current = true;
    let gone = false;
    // The window comes back first; RetroArch's unlocks are read at the end.
    const wait = setTimeout(async () => {
      const { data } = await refetch();
      if (gone || !data) return;
      const next = afterGame(
        entry,
        { ...latest.current, sessions: data },
        unlocked.current,
      );
      if (!next || level !== "free") return;
      lynx.current?.celebrate();
      say(next);
    }, 1200);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [playing, refetch, say, level]);

  // --- touching it -----------------------------------------------------------
  const press = useRef<{ x: number; y: number; dragging: boolean }>(undefined);
  const stroke = useRef({ x: 0, way: 0, turns: 0, at: 0 });
  const told = useRef({ about: "", next: 0 });

  const love = () => {
    lynx.current?.feel("happy", 1600);
    if (!motionEnabled()) return;
    const id = performance.now();
    setHearts((now) => [
      ...now.slice(-5),
      { id, x: Math.round(Math.random() * 26 - 13) },
    ]);
  };
  /** The next thing it remembers: of the game it stands on, or in general. */
  const tell = () => {
    const creature = lynx.current;
    if (!creature) return;
    creature.wake();
    const id = creature.game;
    const entry = id && library.find((x) => x.game.id === id);
    const lines: Line[] = entry
      ? aboutGame(entry, memory)
      : id
        ? [
            {
              key: "stranger",
              text: t("Esse ainda não é nosso. Não sei nada dele."),
            },
          ]
        : openings(memory);
    const about = id ?? "";
    if (told.current.about !== about) told.current = { about, next: 0 };
    const next = lines[told.current.next % Math.max(1, lines.length)];
    told.current.next++;
    say(
      next ?? {
        key: "blank",
        text: t("Jogue alguma coisa. Eu vou guardando."),
      },
    );
  };

  const down = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, y: event.clientY, dragging: false };
  };
  const moved = (event: ReactPointerEvent) => {
    const { clientX: x, clientY: y } = event;
    const held = press.current;
    if (held) {
      if (!held.dragging && Math.hypot(x - held.x, y - held.y) > 6) {
        held.dragging = true;
        say();
        lynx.current?.grab(x, y);
      }
      if (held.dragging) lynx.current?.drag(x, y);
      return;
    }
    // Rubbed back and forth, it likes that.
    const s = stroke.current;
    if (performance.now() - s.at > 600) s.turns = 0;
    const way = Math.sign(x - s.x);
    if (way && s.way && way !== s.way && ++s.turns >= 3) {
      s.turns = 1;
      love();
    }
    if (way) s.way = way;
    stroke.current = { ...s, x, at: performance.now() };
  };
  const up = () => {
    const held = press.current;
    press.current = undefined;
    if (!held?.dragging) return;
    justDragged.current = true;
    const creature = lynx.current;
    if (!creature) return;
    creature.dropped = true;
    // Set down on a game, it says what it knows of it.
    creature.onRest = () => {
      creature.onRest = undefined;
      if (creature.game) tell();
    };
    creature.drop();
  };
  const justDragged = useRef(false);

  // Its bed is a button in the bottom bar: a click sends it to sleep there.
  useEffect(() => {
    const call = () => {
      say();
      lynx.current?.sleep();
    };
    const dress = () => setWardrobe(true);
    addEventListener("lince-companion-bed", call);
    addEventListener("lince-companion-wardrobe", dress);
    return () => {
      removeEventListener("lince-companion-bed", call);
      removeEventListener("lince-companion-wardrobe", dress);
    };
  }, [say]);

  if (away) return null;
  return (
    <>
      <div className="companion lynx-live" ref={body} data-mood="calm">
        {line && (
          <div className="companion-words" role="status">
            {/* "2h 57min" stays on one line. */}
            <p>{line.text.replace(/(\dh) (\d)/g, "$1\u00a0$2")}</p>
            {line.entry && (
              <button
                onClick={() => {
                  const { game } = line.entry!;
                  say();
                  onOpen(game);
                }}
              >
                {t("Ver jogo")}
              </button>
            )}
          </div>
        )}
        {hearts.map(({ id, x }) => (
          <span
            key={id}
            className="companion-heart"
            style={{ "--x": `${x}px` } as React.CSSProperties}
            onAnimationEnd={() =>
              setHearts((now) => now.filter((heart) => heart.id !== id))
            }
          >
            <Heart size={11} fill="currentColor" aria-hidden="true" />
          </span>
        ))}
        <button
          className="companion-lynx"
          aria-label={t("Lince: ouvir o que ele lembra")}
          onPointerDown={down}
          onPointerMove={moved}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={() => {
            if (justDragged.current) justDragged.current = false;
            else tell();
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            setMenu({ x: event.clientX, y: event.clientY });
          }}
        >
          <span className="companion-shape" ref={shape}>
            <LynxArt coat={coat} outfit={outfit} act={act} />
          </span>
        </button>
      </div>
      {wardrobe && (
        <Suspense fallback={null}>
          <Wardrobe
            coat={coat}
            outfit={outfit}
            onWear={onWear}
            onClose={(next) => {
              setWardrobe(false);
              say();
              if (next === "sleep") lynx.current?.sleep(level === "bed");
              else if (next) lynx.current?.ask(next);
            }}
          />
        </Suspense>
      )}
      {menu && (
        <ContextMenu
          {...menu}
          onClose={() => setMenu(undefined)}
          items={[
            {
              label: t("Camarim"),
              icon: <Shirt size={15} />,
              onSelect: () => setWardrobe(true),
            },
            level === "free"
              ? {
                  label: t("Ficar na caminha"),
                  icon: <Moon size={15} />,
                  onSelect: () => onLevel("bed"),
                }
              : {
                  label: t("Deixar solto"),
                  icon: <House size={15} />,
                  onSelect: () => onLevel("free"),
                },
            {
              label: t("Esconder o lince"),
              icon: <EyeOff size={15} />,
              onSelect: () => onLevel("off"),
            },
          ]}
        />
      )}
    </>
  );
}

/** Where it sleeps, for the bottom bar. */
export function CompanionBed() {
  return (
    <button
      className="companion-bed"
      aria-label={t("Chamar o lince para a caminha")}
      title={t("Chamar o lince para a caminha")}
      onClick={() => dispatchEvent(new Event("lince-companion-bed"))}
    />
  );
}
