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
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Dices,
  EyeOff,
  Heart,
  MessageCircle,
  MessageCircleOff,
  Shirt,
} from "lucide-react";
import { ContextMenu } from "../../components/ContextMenu";
import { bridge } from "../../services/bridge";
import { publicProfile, socialStore, type Friend } from "../../services/social";
import { listen } from "../../services/transport";
import type { DownloadJob, GameMetadata, LibraryGame } from "../../types";
import { motionEnabled } from "../../utils/motion";
import { t } from "../../i18n";
import { Lynx } from "./lynx";
import { LynxArt, type Act, type Coat, type Outfit } from "./LynxArt";
import { askTime, confided, followUps, questions, suggest } from "./chat";
import {
  choose,
  nameOf,
  readDiary,
  stale,
  writeDiary,
  type Diary,
} from "./diary";
import {
  aboutGame,
  afterGame,
  daysBetween,
  openings,
  type Deed,
  type Line,
  type Memory,
} from "./memory";
import {
  arrived,
  busy,
  dressed,
  failed,
  favorited,
  pestered,
  petted,
  removed,
  smallTalk,
  starred,
  undecided,
  whileWaiting,
  woken,
} from "./voice";
import { Words } from "./Words";
import "./Companion.css";
import "./LynxArt.css";

const Wardrobe = lazy(() => import("./Wardrobe"));
const OPENING_AFTER = 3500;
/** Between one thing it says by itself and the next. */
const PAUSE = 12 * 60_000;
/** Looking without choosing: pages opened, or minutes around the covers. */
const LOOKED = 6;
const BROWSED = 3 * 60_000;
const NO_JOBS: DownloadJob[] = [];

/** What it may bring up by itself, the most particular first. */
function thoughts(memory: Memory, jobs: DownloadJob[], diary: Diary): Line[] {
  const now = new Date();
  const lines: Line[] = [];
  const add = (key: string, text: string) => lines.push({ key, text });
  const gone = daysBetween(new Date(diary.seen), now);
  const since = daysBetween(new Date(diary.met), now);
  if (gone >= 7)
    add("absence", t("{count} dias. Guardei seu lugar.", { count: gone }));
  if ([30, 100, 365, 1000].includes(since))
    add(
      "met",
      t("Faz {count} dias que a gente se conheceu.", { count: since }),
    );
  if (now.getHours() >= 1 && now.getHours() < 5)
    add(
      "night",
      t("São {hour}h. Eu não conto para ninguém.", { hour: now.getHours() }),
    );
  const wait = whileWaiting(jobs, memory);
  if (wait) lines.push(wait);
  lines.push(...followUps(memory, diary, now));
  // Dropped is never brought up again; finished is not called waiting.
  const done = (line: Line) => {
    const fate = diary.answers[`fate:${line.entry?.item.id}`]?.answer;
    return (
      fate === "dropped" ||
      (fate === "finished" && ["left", "waiting"].includes(line.key))
    );
  };
  const asked = questions(memory, diary, now);
  lines.push(
    ...openings(memory, now).filter(
      (line) =>
        !done(line) &&
        // The question says the same, and waits for an answer.
        !(line.key === "left" && asked.some((x) => x.entry === line.entry)),
    ),
    ...asked,
  );
  return lines;
}

/** What cannot wait its turn: it is only true now, or was promised. */
const PRESSING = new Set([
  "party",
  "friend",
  "wait",
  "anniversary",
  "promise",
  "rested",
]);
/** What it says to whoever asks: no fixed order, and any game may come up. */
function chat(memory: Memory, jobs: DownloadJob[], diary: Diary): Line {
  const all = thoughts(memory, jobs, diary);
  const pressing = all.find((x) => PRESSING.has(x.key) && !stale(diary, x));
  if (pressing) return pressing;
  const games = memory.library
    .filter(
      (x) =>
        !["dropped", "finished"].includes(
          diary.answers[`fate:${x.item.id}`]?.answer ?? "",
        ),
    )
    .map((x) => aboutGame(x, memory)[0]);
  const pool = [
    // The game waiting the longest is already among the games. A question
    // is not asked again so soon.
    ...all.filter(
      (x) => x.key !== "waiting" && !(x.replies && stale(diary, x)),
    ),
    ...games,
    ...(memory.library.length > 2 ? [undecided()] : []),
  ];
  if (!pool.length)
    return {
      key: "blank",
      text: t("Jogue alguma coisa. Eu vou guardando."),
    };
  const next = choose([...pool, { key: "small", text: "" }], diary)!;
  return next.key === "small" ? smallTalk() : next;
}

export function Companion({
  library,
  playing,
  coat = "classic",
  outfit = "none",
  viewing,
  browsing,
  jobs = NO_JOBS,
  onHide,
  onWear,
  onOpen,
  onPlay,
  onDownloads,
  onParty,
  onJoin,
}: {
  library: LibraryGame[];
  playing?: LibraryGame;
  /** The game on screen, by catalog id. */
  viewing?: string;
  /** Among covers, with none chosen. */
  browsing: boolean;
  jobs?: DownloadJob[];
  onHide: () => void;
  coat?: Coat;
  outfit?: Outfit;
  onWear: (coat: Coat, outfit: Outfit) => void;
  onOpen: (game: GameMetadata) => void;
  onPlay: (game: GameMetadata) => void;
  onDownloads: () => void;
  onParty: () => void;
  onJoin: (friend: Friend) => void;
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
  // The public page of each friend, as their profile shows it.
  const profiles = useQueries({
    queries: friendRows.slice(0, 5).map((friend) => ({
      queryKey: ["companion-friend", friend.id],
      queryFn: () => publicProfile(friend.id),
      staleTime: 6 * 3_600_000,
      retry: false,
    })),
    combine: (results) => results.map((x) => x.data),
  });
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
      friends: friendRows.flatMap((friend) => {
        if (!friend.displayName) return [];
        const online =
          friend.presence !== undefined && friend.presence.status !== "offline";
        const profile = profiles.find((x) => x?.id === friend.id);
        return [
          {
            id: friend.id,
            name: friend.displayName,
            online,
            title: online ? friend.presence?.playing?.title : undefined,
            party: online && Boolean(friend.presence?.party?.joinable),
            played: profile?.historyVisible
              ? profile.recentGames.map((game) => ({
                  title: game.title,
                  seconds: game.playSeconds,
                }))
              : undefined,
          },
        ];
      }),
    }),
    [library, sessions, overview, friendRows, profiles],
  );
  const latest = useRef(memory);
  latest.current = memory;

  const diary = useRef<Diary>(undefined);
  diary.current ??= readDiary();
  const [quiet, setQuiet] = useState(Boolean(diary.current.quiet));
  const keep = useCallback((change: (diary: Diary) => void) => {
    change(diary.current!);
    writeDiary(diary.current!);
  }, []);
  const lastSaid = useRef(performance.now());
  const speaking = useRef(line);
  speaking.current = line;
  const say = useCallback(
    (next?: Line) => {
      if (lynx.current) lynx.current.talking = Boolean(next);
      setLine(next);
      lastSaid.current = performance.now();
      if (next) keep((x) => (x.heard[nameOf(next)] = Date.now()));
    },
    [keep],
  );
  /** The pointer is on the words: they stay. */
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!line || held) return;
    const time = (line.replies ? 11_000 : 4500) + line.text.length * 55;
    const hide = setTimeout(() => say(), time);
    return () => clearTimeout(hide);
  }, [line, held, say]);
  useEffect(() => {
    if (!line) setHeld(false);
  }, [line]);

  // It nods along with its words.
  const voice = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!line || !motionEnabled()) return;
    const beats = Math.min(14, line.text.split(" ").length);
    const nod = voice.current?.animate(
      [
        { transform: "none" },
        { transform: "scale(1.035, 0.94)" },
        { transform: "none" },
      ],
      { duration: 150, iterations: beats, easing: "ease-in-out" },
    );
    return () => nod?.cancel();
  }, [line]);

  // News waits for a free moment, and for someone to hear it.
  const news = useRef<Line[]>([]);
  const tellNews = useCallback((next?: Line) => {
    if (next && !diary.current!.quiet)
      news.current = [...news.current.slice(-1), next];
  }, []);

  const away = Boolean(playing);
  useEffect(() => {
    if (away || !body.current || !shape.current) return;
    const creature = new Lynx(body.current, shape.current);
    lynx.current = creature;
    creature.onAct = (next) => {
      setAct(next);
      heardAct.current = false;
    };
    creature.onCatch = () => {
      keep((x) => x.stars++);
      // Every star is counted; only some are worth a word.
      const { stars } = diary.current!;
      if (stars === 1 || stars % 5 === 0) tellNews(starred(stars));
    };
    return () => {
      creature.destroy();
      setAct(undefined);
      lynx.current = undefined;
    };
  }, [away, keep, tellNews]);
  const downloads = useRef(jobs);
  downloads.current = jobs;
  /** Something it hasn't said lately. */
  const fresh = useCallback(
    () =>
      thoughts(latest.current, downloads.current, diary.current!).find(
        (x) => !stale(diary.current!, x),
      ),
    [],
  );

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
      const next = fresh();
      keep((x) => (x.seen = Date.now()));
      if (next && !diary.current!.quiet) say(next);
    };
    open = window.setTimeout(attempt, OPENING_AFTER);
    return () => clearTimeout(open);
  }, [ready, away, say, fresh, keep]);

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
        diary.current,
      );
      if (!next || diary.current!.quiet) return;
      lynx.current?.celebrate();
      say(next);
    }, 1200);
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [playing, refetch, say]);

  // --- what happens around it --------------------------------------------------
  useEffect(() => {
    const unlisten = listen<{ gameId: string }>(
      "download-imported",
      ({ payload }) => pendingArrivals.current.push(payload.gameId),
    );
    return () => void unlisten.then((stop) => stop());
  }, []);
  const pendingArrivals = useRef<string[]>([]);
  const shelf = useRef<LibraryGame[]>(undefined);
  useEffect(() => {
    const was = shelf.current;
    shelf.current = library;
    if (!was?.length || was === library) return;
    for (const id of pendingArrivals.current) {
      const entry = library.find((x) => x.game.id === id);
      if (!entry) continue;
      pendingArrivals.current = pendingArrivals.current.filter((x) => x !== id);
      lynx.current?.celebrate();
      return tellNews(arrived(entry, latest.current));
    }
    const now = new Map(library.map((x) => [x.item.id, x]));
    const gone = was.filter((x) => !now.has(x.item.id));
    if (gone.length === 1 && library.length < was.length)
      return tellNews(removed(gone[0]));
    const liked = was.filter(
      (x) => !x.item.favorite && now.get(x.item.id)?.item.favorite,
    );
    if (liked.length === 1) tellNews(favorited(now.get(liked[0].item.id)!));
  }, [library, tellNews]);
  const states = useRef<Map<string, string>>(undefined);
  useEffect(() => {
    const was = states.current;
    states.current = new Map(jobs.map((job) => [job.id, job.state]));
    const broken = jobs.find(
      (job) =>
        job.state === "FAILED" &&
        was?.has(job.id) &&
        was.get(job.id) !== "FAILED",
    );
    if (broken) tellNews(failed(broken));
  }, [jobs, tellNews]);

  // Many pages opened and nothing played: it offers a hand, once a visit.
  const looked = useRef(new Set<string>());
  const browsed = useRef(0);
  const offered = useRef(false);
  useEffect(() => {
    if (viewing) looked.current.add(viewing);
  }, [viewing]);
  useEffect(() => {
    if (!playing) return;
    looked.current.clear();
    browsed.current = 0;
  }, [playing]);

  const among = useRef(browsing);
  among.current = browsing;
  useEffect(() => {
    if (away) return;
    const beat = setInterval(() => {
      const creature = lynx.current;
      if (!creature || document.hidden || !opened.current) return;
      const now = performance.now();
      if (among.current && creature.company) browsed.current += 1000;
      if (creature.company && Date.now() - diary.current!.seen > 600_000)
        keep((x) => (x.seen = Date.now()));
      if (
        creature.resting ||
        !creature.company ||
        document.querySelector("[aria-modal='true'],.modal-backdrop")
      )
        return;
      // Away from the computer, the news is still news on the way back.
      if (creature.asleep) return;
      // News may cut small talk short, not a question.
      const said = speaking.current;
      if (said && (said.replies || now - lastSaid.current < 3000)) return;
      const next = news.current.shift();
      if (next) {
        say(next);
        return;
      }
      if (said || diary.current!.quiet) return;
      if (
        !offered.current &&
        latest.current.library.length > 2 &&
        (looked.current.size >= LOOKED || browsed.current >= BROWSED) &&
        now - lastSaid.current > 60_000
      ) {
        offered.current = true;
        return say(undecided());
      }
      if (now - lastSaid.current < PAUSE) return;
      say(fresh() ?? chat(latest.current, downloads.current, diary.current!));
    }, 1000);
    return () => clearInterval(beat);
  }, [away, say, fresh, keep]);

  // --- touching it -----------------------------------------------------------
  const stroke = useRef({ x: 0, way: 0, turns: 0, at: 0 });
  const told = useRef({ about: "", said: new Set<string>() });
  const heardAct = useRef(false);
  const loved = useRef(0);
  const clicks = useRef<number[]>([]);

  const love = () => {
    lynx.current?.feel("happy", 1600);
    const words = petted(++loved.current);
    if (words) say(words);
    if (!motionEnabled()) return;
    const id = performance.now();
    setHearts((now) => [
      ...now.slice(-5),
      { id, x: Math.round(Math.random() * 26 - 13) },
    ]);
  };
  /** The next thing it has to say: of the game on screen, or in general. */
  const tell = () => {
    const creature = lynx.current;
    if (!creature) return;
    const slept = creature.asleep;
    creature.wake();
    if (slept) return say(woken());
    const now = performance.now();
    clicks.current = [...clicks.current.filter((at) => now - at < 5000), now];
    if (clicks.current.length >= 6) {
      clicks.current = [];
      return say(pestered());
    }
    if (act && !heardAct.current) {
      heardAct.current = true;
      return say(busy(act));
    }
    const entry = viewing && library.find((x) => x.game.id === viewing);
    const about = viewing ?? "";
    if (told.current.about !== about) told.current = { about, said: new Set() };
    const { said } = told.current;
    if (entry) {
      // All it knows of this game, each once; then it changes the subject.
      const next = choose(
        [
          ...aboutGame(entry, memory),
          ...confided(entry, diary.current!),
        ].filter((x) => !said.has(x.key)),
        diary.current!,
      );
      if (next) {
        said.add(next.key);
        return say(next);
      }
    } else if (viewing && !said.size) {
      said.add("stranger");
      return say({
        key: "stranger",
        text: t("Esse ainda não é nosso. Não sei nada dele."),
      });
    }
    say(chat(memory, jobs, diary.current!));
  };
  /** A button in its words was pressed. */
  const answer = (deed: Deed) => {
    switch (deed.do) {
      case "say":
        return say({ key: "reply", text: deed.text });
      case "answer":
        keep(
          (x) =>
            (x.answers[deed.about] = { answer: deed.answer, at: Date.now() }),
        );
        lynx.current?.feel("happy", 1800);
        return say({ key: "reply", text: deed.then });
      case "ask-time":
        return say(askTime());
      case "pick":
        return say(suggest(latest.current, diary.current!, deed));
      case "play":
        say();
        return onPlay(deed.entry.game);
      case "downloads":
        say();
        return onDownloads();
      case "party":
        say();
        return onParty();
      case "join": {
        say();
        const friend = friendRows.find((x) => x.id === deed.friend);
        if (friend) onJoin(friend);
      }
    }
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

  const worn = useRef({ coat, outfit });
  const wearing = useRef({ coat, outfit });
  wearing.current = { coat, outfit };
  const open = useCallback(() => {
    worn.current = wearing.current;
    setWardrobe(true);
  }, []);
  // Its bed is a button in the bottom bar: a click sends it to sleep, or wakes it.
  useEffect(() => {
    const call = () => {
      say();
      if (lynx.current?.asleep) lynx.current.wake();
      else lynx.current?.sleep();
    };
    const dress = () => open();
    addEventListener("lince-companion-bed", call);
    addEventListener("lince-companion-wardrobe", dress);
    return () => {
      removeEventListener("lince-companion-bed", call);
      removeEventListener("lince-companion-wardrobe", dress);
    };
  }, [say, open]);

  if (away) return null;
  return (
    <>
      <div className="companion lynx-live" ref={body} data-mood="calm">
        {line && (
          <Words
            line={line}
            coat={coat}
            viewing={viewing}
            onHold={setHeld}
            onAnswer={answer}
            onOpen={(game) => {
              say();
              onOpen(game);
            }}
          />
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
          ref={voice}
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
              const words = dressed(worn.current, { coat, outfit });
              if (next === "sleep") say();
              else say(words);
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
              onSelect: open,
            },
            {
              label: t("O que eu jogo?"),
              icon: <Dices size={15} />,
              onSelect: () => {
                lynx.current?.wake();
                say(askTime());
              },
            },
            {
              label: quiet ? t("Pode falar") : t("Ficar quieto"),
              icon: quiet ? (
                <MessageCircle size={15} />
              ) : (
                <MessageCircleOff size={15} />
              ),
              onSelect: () => {
                keep((x) => (x.quiet = !quiet));
                setQuiet(!quiet);
                news.current = [];
                if (!quiet) say({ key: "reply", text: t("Tá bom. Me chama.") });
                else say({ key: "reply", text: t("Eu tinha tanta coisa.") });
              },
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
