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
import { Heart, EyeOff, Shirt } from "lucide-react";
import { ContextMenu } from "../../components/ContextMenu";
import { bridge } from "../../services/bridge";
import { socialStore } from "../../services/social";
import { listen } from "../../services/transport";
import type { GameMetadata, LibraryGame } from "../../types";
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
  coat = "classic",
  outfit = "none",
  viewing,
  onHide,
  onWear,
  onOpen,
}: {
  library: LibraryGame[];
  playing?: LibraryGame;
  /** The game on screen, by catalog id. */
  viewing?: string;
  onHide: () => void;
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
    return () => {
      creature.destroy();
      setAct(undefined);
      lynx.current = undefined;
    };
  }, [away]);
  // One opening per visit, once there is something to remember.
  const opened = useRef(false);
  const ready = library.length > 0 && sessions !== undefined;
  useEffect(() => {
    if (!ready || opened.current || away) return;
    let open = 0;
    const attempt = () => {
      // Already talking or behind a window: it waits for a better time.
      if (
        lynx.current?.talking ||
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
  }, [ready, away, say]);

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
      if (!next) return;
      lynx.current?.celebrate();
      say(next);
    }, 1200);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [playing, refetch, say]);

  // --- touching it -----------------------------------------------------------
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
  /** The next thing it remembers: of the game on screen, or in general. */
  const tell = () => {
    lynx.current?.wake();
    const entry = viewing && library.find((x) => x.game.id === viewing);
    const lines: Line[] = entry
      ? aboutGame(entry, memory)
      : viewing
        ? [
            {
              key: "stranger",
              text: t("Esse ainda não é nosso. Não sei nada dele."),
            },
          ]
        : openings(memory);
    const about = viewing ?? "";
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

  // Rubbed back and forth, it likes that.
  const rub = ({ clientX: x }: ReactPointerEvent) => {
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

  // Its bed is a button in the bottom bar: a click sends it to sleep, or wakes it.
  useEffect(() => {
    const call = () => {
      say();
      if (lynx.current?.asleep) lynx.current.wake();
      else lynx.current?.sleep();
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
            {line.entry && line.entry.game.id !== viewing && (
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
          onPointerMove={rub}
          onClick={tell}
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
              if (next === "sleep") lynx.current?.sleep();
              else if (next) lynx.current?.perform(next, 14_000);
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
            {
              label: t("Esconder o lince"),
              icon: <EyeOff size={15} />,
              onSelect: onHide,
            },
          ]}
        />
      )}
    </>
  );
}

/** Its cushion, in the bottom bar. */
export function CompanionBed() {
  return (
    <button
      className="companion-bed"
      aria-label={t("Pôr o lince para dormir ou acordar")}
      title={t("Pôr o lince para dormir ou acordar")}
      onClick={() => dispatchEvent(new Event("lince-companion-bed"))}
    >
      <svg viewBox="0 0 96 22" aria-hidden="true">
        <path d="M0 22V9a9 9 0 0 1 18 0v3h60V9a9 9 0 0 1 18 0v13Z" />
        <path d="M10 22v-3a6 6 0 0 1 6-6h64a6 6 0 0 1 6 6v3Z" />
      </svg>
    </button>
  );
}
