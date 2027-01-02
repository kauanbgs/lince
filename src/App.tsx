import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Home,
  Library,
  Play,
  Compass,
  Download,
  Link2,
  Settings,
  Search,
  Smartphone,
  Users,
  Plus,
  X,
  Gamepad2,
  Trophy,
} from "lucide-react";
import { PageLoading } from "./components/PageLoading";
import { SearchSuggestions } from "./components/SearchSuggestions";
import { filterByTitle } from "./utils/titleSearch";
import { metadataProvider } from "./providers/metadata/LaunchboxMetadataProvider";
import {
  activeTransferStates,
  downloadPollInterval,
} from "./services/activity";
import { Modal } from "./components/Modal";
import { Toast } from "./components/Toast";
import { BrandMark } from "./components/Brand";
import { TitleBar } from "./components/TitleBar";
import { PhonePlayDialog } from "./components/PhonePlayDialog";
import { PartyDialog } from "./features/party/PartyDialog";
import { CoverThumb } from "./components/CoverThumb";
import { GameSetup, useGameSetup } from "./features/in-game/GameSetup";
import { skipNews, WhatsNew } from "./features/whats-new/WhatsNew";
import {
  RebrandIntro,
  shouldShowRebrandIntro,
} from "./features/whats-new/RebrandIntro";
import { UserProfile } from "./features/social/UserProfile";
import { SocialPanel } from "./features/social/SocialPanel";
import {
  SocialNotice,
  SocialUnreadBadge,
} from "./features/social/SocialActivity";
import { usePlayTogether } from "./components/PlayTogether";
import { PartyGuestScreen } from "./features/party/PartyGuestScreen";
import { startPartyChatRelay } from "./features/party/partyChatRelay";
import { partyOwnsInput } from "./features/party/partyInput";
import type { Friend } from "./services/social";
import type { Section as SettingsSection } from "./features/settings/SettingsPage";
import { Companion, CompanionBed } from "./features/companion/Companion";
import { AccountAvatar } from "./features/social/accountAvatars";
import { socialStore, startSocialClient } from "./services/social";
import { startMessages } from "./services/messages";
import { ChatUnreadBadge } from "./features/social/Messages";
import { useEmulators, useLibrary, useRefresh } from "./hooks/useLibrary";
import { useMobileWeb } from "./features/web-play/mobile/useMobileWeb";
import { bridge, isDesktop, isRemote } from "./services/bridge";
import { invoke, isTauri } from "./services/transport";
import { listen } from "./services/transport";
import { useUpdates } from "./services/updates";
import { usePageInterest } from "./services/recommendations";
import { setPhoneFrameRate, startPhoneVideoHost } from "./services/phoneVideo";
import {
  defaultSettings,
  type GameMetadata,
  type GameScope,
  type ImportCandidate,
  type LibraryGame,
  type DownloadImported,
} from "./types";
import {
  isNative,
  lastSpace,
  rememberSpace,
  spaceOf,
  type Space,
} from "./db/platforms";
import {
  forgetCatalog,
  librarySpaces,
  useGameScope,
} from "./hooks/useGameScope";
import { AppBackdrop } from "./components/AppBackdrop";
import { t } from "./i18n";
import { version as appVersion } from "../package.json";
import { failed } from "./utils/notice";
import { useNavSlide } from "./utils/motion";
import { isWebPlay } from "./services/webPlay";
const WebOnboarding = lazy(() =>
  import("./features/web-play/WebOnboarding").then((module) => ({
    default: module.WebOnboarding,
  })),
);
const WebHome = lazy(() =>
  import("./features/web-play/WebHome").then((module) => ({
    default: module.WebHome,
  })),
);
const WebGamePage = lazy(() =>
  import("./features/web-play/WebGamePage").then((module) => ({
    default: module.WebGamePage,
  })),
);
const WebPlayer = lazy(() =>
  import("./features/web-play/WebPlayer").then((module) => ({
    default: module.WebPlayer,
  })),
);
const WebCatalog = lazy(() =>
  import("./features/web-play/desktop/WebCatalog").then((module) => ({
    default: module.WebCatalog,
  })),
);
const WebOffer = lazy(() =>
  import("./features/web-play/desktop/WebOffer").then((module) => ({
    default: module.WebOffer,
  })),
);
const WebDownloads = lazy(() =>
  import("./features/web-play/desktop/WebDownloads").then((module) => ({
    default: module.WebDownloads,
  })),
);
const WebSources = lazy(() =>
  import("./features/web-play/desktop/WebSources").then((module) => ({
    default: module.WebSources,
  })),
);
const WatchFolder = lazy(() =>
  import("./features/web-play/WatchFolder").then((module) => ({
    default: module.WatchFolder,
  })),
);
const MobilePlay = lazy(() =>
  import("./features/web-play/mobile/MobilePlay").then((module) => ({
    default: module.MobilePlay,
  })),
);
const ModeChoice = lazy(() =>
  import("./features/mode/ModeChoice").then((module) => ({
    default: module.ModeChoice,
  })),
);
const HomePage = lazy(() =>
  import("./features/home/HomePage").then((module) => ({
    default: module.HomePage,
  })),
);
const MobileHome = lazy(() =>
  import("./features/home/MobileHome").then((module) => ({
    default: module.MobileHome,
  })),
);
const DiscoverPage = lazy(() =>
  import("./features/discover/DiscoverPage").then((module) => ({
    default: module.DiscoverPage,
  })),
);
const CollectionPage = lazy(() =>
  import("./features/library/CollectionPage").then((module) => ({
    default: module.CollectionPage,
  })),
);
const ImportDialog = lazy(() =>
  import("./features/library/ImportDialog").then((module) => ({
    default: module.ImportDialog,
  })),
);
const GamePage = lazy(() =>
  import("./features/games/GamePage").then((module) => ({
    default: module.GamePage,
  })),
);
const DownloadsPage = lazy(() =>
  import("./features/downloads/DownloadsPage").then((module) => ({
    default: module.DownloadsPage,
  })),
);
const SourcesPage = lazy(() =>
  import("./features/downloads/SourcesPage").then((module) => ({
    default: module.SourcesPage,
  })),
);
const AchievementsPage = lazy(() =>
  import("./features/achievements/AchievementsPage").then((module) => ({
    default: module.AchievementsPage,
  })),
);
const SettingsPage = lazy(() =>
  import("./features/settings/SettingsPage").then((module) => ({
    default: module.SettingsPage,
  })),
);
const loadBigPicture = () => import("./features/big-picture/BigPicture");
const BigPicture = lazy(() =>
  loadBigPicture().then((module) => ({
    default: module.BigPicture,
  })),
);
type Page =
  | "Home"
  | "Library"
  | "Achievements"
  | "Discover"
  | "Downloads"
  | "Sources"
  | "Settings";
const pageLabels: Record<Page, string> = {
  Home: t("Início"),
  Library: t("Biblioteca"),
  Achievements: t("Conquistas"),
  Discover: t("Catálogo"),
  Downloads: t("Downloads"),
  Sources: t("Fontes"),
  Settings: t("Configurações"),
};
// A phone browses, downloads and plays; emulators and settings stay on the PC.
// The web build leaves out what needs the PC: settings and achievements.
const navItems = isWebPlay
  ? [
      { page: "Home" as Page, icon: Home },
      { page: "Library" as Page, icon: Library },
      { page: "Discover" as Page, icon: Compass },
      { page: "Downloads" as Page, icon: Download },
      { page: "Sources" as Page, icon: Link2 },
    ]
  : isRemote
    ? [
        { page: "Home" as Page, icon: Home },
        { page: "Discover" as Page, icon: Compass },
        { page: "Library" as Page, icon: Library },
        { page: "Downloads" as Page, icon: Download },
      ]
    : [
        { page: "Home" as Page, icon: Home },
        { page: "Library" as Page, icon: Library },
        { page: "Discover" as Page, icon: Compass },
        { page: "Downloads" as Page, icon: Download },
        { page: "Achievements" as Page, icon: Trophy },
        { page: "Sources" as Page, icon: Link2 },
        { page: "Settings" as Page, icon: Settings },
      ];
export function App() {
  const [page, setPage] = useState<Page>("Home");
  const [selected, setSelected] = useState<GameMetadata>();
  /** A game opened on a given tab, such as its achievements. */
  const [gameTab, setGameTab] = useState<{ id: string; tab: string }>();
  const [settingsSection, setSettingsSection] =
    useState<SettingsSection>("General");
  const [importing, setImporting] = useState(false);
  const [importGame, setImportGame] = useState<GameMetadata>();
  const [importCandidate, setImportCandidate] = useState<ImportCandidate>();
  const [playing, setPlaying] = useState<LibraryGame>();
  /** The game "Continuar" on the home page asked to start on its own page. */
  const [playNow, setPlayNow] = useState<string>();
  /** The web build's game, running in the browser over the app. */
  const [webGame, setWebGame] = useState<LibraryGame>();
  /** A phone starts the web game over instead of where it stopped. */
  const [webFresh, setWebFresh] = useState(false);
  const mobileWeb = useMobileWeb();
  /** The web build's tour, from "Como jogar". The first visit opens on the
   * games themselves, not on a dialog. */
  const [onboarding, setOnboarding] = useState(false);
  const downloads = useQuery({
    queryKey: ["download-jobs"],
    queryFn: bridge.downloadJobs,
    refetchInterval: (query) =>
      downloadPollInterval(query.state.data, isDesktop, Boolean(playing)),
    refetchIntervalInBackground: false,
  });
  const jobs = downloads.data ?? [];
  const activeDownloads = jobs.filter((j) => activeTransferStates.has(j.state));
  const [query, setQuery] = useState("");
  const [platform, setPlatformState] = useState("all");
  const setPlatform = (value: string) => {
    setPlatformState(value);
    if (value !== "all") rememberSpace(spaceOf(value));
  };
  const [toast, setToast] = useState("");
  const [help, setHelp] = useState(false);
  const [changelog, setChangelog] = useState(false);
  // Shown before the news, once, to everyone on a version under the new name.
  const [intro, setIntro] = useState(
    () => !isWebPlay && !isRemote && shouldShowRebrandIntro(),
  );
  const { spaces } = useGameScope();
  /** The mode screen, opened again from the lynx in the title bar. */
  const [choosingMode, setChoosingMode] = useState(false);
  const [bigPicture, setBigPicture] = useState(false);
  // The desktop window has no system title bar; Big Picture covers the screen.
  // A paired phone has a backend but no Tauri window to drag or close.
  const titleBar = isTauri && !bigPicture;
  useEffect(() => {
    document.documentElement.classList.toggle("custom-titlebar", titleBar);
  }, [titleBar]);
  // Encodes phone play video while phone play runs, from any screen.
  useEffect(() => startPhoneVideoHost(), []);
  // Shows the host's Party chat over a running game.
  useEffect(() => startPartyChatRelay(), []);
  const [downloadArrival, setDownloadArrival] = useState<DownloadImported>();
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [partyOpen, setPartyOpen] = useState(false);
  const [profileId, setProfileId] = useState<string>();
  const [socialOpen, setSocialOpen] = useState(false);
  const [socialView, setSocialView] = useState<
    "friends" | "activity" | "people"
  >("friends");
  const playTogether = usePlayTogether();
  const [guestFriend, setGuestFriend] = useState<Friend>();
  const social = useSyncExternalStore(
    socialStore.subscribe,
    socialStore.snapshot,
  );
  // With an account, the sidebar's profile button is the account's icon.
  const account = social.session.hasSession ? social.session.user : null;
  useEffect(() => {
    setProfileId(undefined);
  }, [page, selected?.id, social.session.user?.id]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState("");
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [page, selected?.id]);
  const { data: library = [], isPending, error } = useLibrary();
  const { data: emulators = [] } = useEmulators();
  const refresh = useRefresh();
  const libraryRef = useRef(library);
  const searchInput = useRef<HTMLInputElement>(null);
  const sidebarNav = useRef<HTMLElement>(null);
  useNavSlide(sidebarNav, selected ? undefined : page);
  libraryRef.current = library;
  // Leaving a web game reloads the page (EmulatorJS can't be stopped); the
  // address then names the game, so its page opens again.
  useEffect(() => {
    if (!isWebPlay || !library.length) return;
    const id = new URLSearchParams(location.hash.slice(1)).get("game");
    if (!id) return;
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    const entry = library.find((x) => x.item.id === id);
    if (entry) setSelected(entry.game);
  }, [library]);
  const notify = useCallback((s: string) => setToast(s), []);
  useEffect(() => startSocialClient(notify), [notify]);
  useEffect(() => startMessages(notify), [notify]);
  const { data: settings = defaultSettings, isSuccess: settingsLoaded } =
    useQuery({
      queryKey: ["settings"],
      queryFn: bridge.settings,
    });
  useEffect(
    () => setPhoneFrameRate(settings.phoneFrameRate ?? 30),
    [settings.phoneFrameRate],
  );
  const updates = useUpdates({
    enabled: isTauri && settingsLoaded,
    automatic: settings.autoUpdate !== false,
    playing: Boolean(playing),
    notify,
  });
  const updateVersion = updates.phase === "idle" ? undefined : updates.version;
  const updating =
    updates.phase === "downloading" || updates.phase === "installing";
  useEffect(() => {
    if (!isDesktop) return;
    const unlisten = listen<DownloadImported>(
      "download-imported",
      async ({ payload }) => {
        await refresh();
        setDownloadArrival(payload);
        setPage("Library");
        notify(t("Download finished and was added to your library."));
      },
    );
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, [notify, refresh]);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!isDesktop) return;
    const unlocked = listen<{
      libraryItemId: string;
      title: string;
      count: number;
      points: number;
    }>("achievements-unlocked", ({ payload }) => {
      // PC achievements have no points.
      const { title, count, points } = payload;
      if (!points)
        notify(
          count === 1
            ? t("Você desbloqueou 1 conquista em {title}.", { title })
            : t("Você desbloqueou {count} conquistas em {title}.", {
                count,
                title,
              }),
        );
      else
        notify(
          payload.count === 1
            ? t("Você desbloqueou 1 conquista em {title} (+{points} pontos).", {
                title: payload.title,
                points: payload.points,
              })
            : t(
                "Você desbloqueou {count} conquistas em {title} (+{points} pontos).",
                {
                  count: payload.count,
                  title: payload.title,
                  points: payload.points,
                },
              ),
        );
      void queryClient.invalidateQueries({
        queryKey: ["game-achievements", payload.libraryItemId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["achievements-account"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["achievements-overview"],
      });
    });
    // The runtime named the game's set during a session without unlocks;
    // a page that was told to wait for the first session reads it now.
    const identified = listen<string>(
      "achievements-identified",
      ({ payload }) => {
        void queryClient.invalidateQueries({
          queryKey: ["game-achievements", payload],
        });
        void queryClient.invalidateQueries({
          queryKey: ["achievements-overview"],
        });
      },
    );
    const signedOut = listen("achievements-signed-out", () => {
      queryClient.setQueryData(["achievements-account"], null);
      void queryClient.invalidateQueries({ queryKey: ["game-achievements"] });
      void queryClient.invalidateQueries({
        queryKey: ["achievements-overview"],
      });
      notify(
        t(
          "Sua sessão do RetroAchievements expirou. Entre de novo em Configurações.",
        ),
      );
    });
    return () => {
      void unlocked.then((unlisten) => unlisten());
      void identified.then((unlisten) => unlisten());
      void signedOut.then((unlisten) => unlisten());
    };
  }, [notify, queryClient]);
  useEffect(() => {
    if (!isDesktop) return;
    const started = listen<string>("game-started", ({ payload }) => {
      setPlaying(libraryRef.current.find((entry) => entry.item.id === payload));
    });
    const finished = listen<string>("game-finished", ({ payload }) => {
      setPlaying((current) =>
        current?.item.id === payload ? undefined : current,
      );
      void refresh();
    });
    const watching = listen("guest-pads-unavailable", () =>
      notify(
        t(
          "O driver dos controles (ViGEmBus) não foi instalado: os convidados veem o jogo, mas não jogam. Para tentar de novo, reabra o jogo.",
        ),
      ),
    );
    return () => {
      void started.then((unlisten) => unlisten());
      void finished.then((unlisten) => unlisten());
      void watching.then((unlisten) => unlisten());
    };
  }, [refresh, notify]);
  useEffect(() => {
    if (!isRemote) return;
    void invoke<{ id: string } | null>("in_game_status")
      .then((session) => {
        if (session)
          setPlaying(
            libraryRef.current.find((entry) => entry.item.id === session.id),
          );
      })
      .catch(() => undefined);
  }, [library.length]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.animations = String(settings.animations);
  }, [settings]);
  useEffect(() => {
    // The game covers this window; its animations would only take CPU from it.
    document.documentElement.dataset.playing = String(Boolean(playing));
  }, [playing]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (partyOwnsInput()) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  /** The space the player was last in, unless only the other has games. */
  const homeSpace = (p: Page): string => {
    if (isWebPlay) return "all";
    const shown = p === "Library" ? librarySpaces(spaces, library) : spaces;
    const last = lastSpace(shown);
    const has = (space: Space) =>
      library.some((x) => spaceOf(x.game.platformId) === space);
    const other: Space = last === "pc" ? "consoles" : "pc";
    return p === "Library" && !has(last) && has(other) ? other : last;
  };
  /** A search starts in both spaces and goes back to one when it ends. */
  const search = (value: string, target = page) => {
    setQuery(value);
    if (isWebPlay) return;
    if (value && !query && ["all", "pc", "consoles"].includes(platform))
      setPlatform("all");
    else if (!value && platform === "all") setPlatform(homeSpace(target));
  };
  const navigate = (p: Page, filter?: string) => {
    setProfileId(undefined);
    setSearchOpen(false);
    setPage(p);
    setSelected(undefined);
    setSettingsSection("General");
    setQuery("");
    if (p === "Library" || p === "Discover")
      setPlatform(filter ?? homeSpace(p));
  };
  const openImport = (g?: GameMetadata) => {
    if (isWebPlay) {
      void import("./features/web-play/mobile/files")
        .then(
          async (m) => (await m.addOwnFiles(await m.pickFiles(true))).length,
        )
        .then(async (added) => {
          if (!added) return;
          await refresh();
          navigate("Library");
          notify(
            added === 1
              ? t("Jogo adicionado. Ele fica só neste navegador.")
              : t("{count} jogos adicionados. Eles ficam só neste navegador.", {
                  count: added,
                }),
          );
        })
        .catch((e) => {
          // Files before the one that failed are already in.
          void refresh();
          notify(failed(e));
        });
      return;
    }
    if (isRemote)
      return notify(
        t("Adicione arquivos pelo computador, ou baixe pelo catálogo daqui."),
      );
    setImportCandidate(undefined);
    setImportGame(g);
    setImporting(true);
  };
  useEffect(() => {
    if (!isDesktop) return;
    // The runtime registers itself in the background on first start.
    const unlisten = listen("emulators-changed", () => void refresh());
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, [refresh]);
  const gameSetup = useGameSetup();
  const updateOverlay =
    updates.phase === "installing" ? (
      <div className="update-overlay" role="status">
        <Download size={28} />
        <strong>
          {updates.version
            ? t("Atualizando o Lince para {version}", {
                version: updates.version,
              })
            : t("Atualizando o Lince")}
        </strong>
        <span>{t("O app reabre sozinho em alguns segundos.")}</span>
      </div>
    ) : (
      gameSetup && <GameSetup step={gameSetup} />
    );
  // Time on a game's page feeds recommendations; playing or Big Picture pauses it.
  usePageInterest(selected, Boolean(playing) || bigPicture);
  // A web game owns the screen; nothing else runs behind it.
  if (webGame)
    return (
      <Suspense fallback={<PageLoading />}>
        <WebPlayer entry={webGame} touch={mobileWeb} fresh={webFresh} />
      </Suspense>
    );
  // Unmount desktop pages while the console owns the screen: no hidden catalog,
  // images, observers or page queries behind Big Picture.
  if (bigPicture)
    return (
      <>
        {updateOverlay}
        <Suspense
          fallback={
            <div className="console-loading" role="status">
              {t("Abrindo modo console…")}
            </div>
          }
        >
          <BigPicture
            library={library}
            emulators={emulators}
            jobs={jobs}
            downloadArrival={downloadArrival}
            refresh={refresh}
            onClose={() => setBigPicture(false)}
            onUpdate={() => void updates.install()}
            updateVersion={updateVersion}
            updating={updating}
            notify={notify}
          />
        </Suspense>
      </>
    );
  /** The lynx lives in the desktop app only. */
  const companion = isTauri && !isRemote && settings.companion !== "off";
  const askScope =
    isDesktop &&
    !isRemote &&
    settingsLoaded &&
    !isPending &&
    !error &&
    !library.length &&
    !settings.gameScope;
  const chooseScope = async (gameScope: GameScope) => {
    const next = { ...settings, gameScope };
    await bridge.saveSettings(next);
    skipNews(appVersion);
    queryClient.setQueryData(["settings"], next);
    forgetCatalog(queryClient);
  };
  const activeEntry = library.find(
    (x) =>
      x.game.id === selected?.id ||
      // The web build's games keep their own id and point to the catalog's.
      (isWebPlay &&
        x.game.externalId !== undefined &&
        `lb-${x.game.externalId}` === selected?.id),
  );
  const shownLibrary = filterByTitle(
    library,
    libraryFilter,
    (x) => x.game.title,
  );
  const sidebarGroups = [
    {
      id: "pc",
      name: t("PC"),
      games: shownLibrary.filter((x) => isNative(x.game.platformId)),
    },
    {
      id: isWebPlay ? "all" : "consoles",
      name: t("Consoles"),
      games: shownLibrary.filter((x) => !isNative(x.game.platformId)),
    },
  ].filter((group) => group.games.length);
  const downloading = activeDownloads[0];
  return (
    <div className={`app density-${settings.density}`}>
      <AppBackdrop paused={Boolean(playing)} />
      {titleBar && <TitleBar onMode={() => setChoosingMode(true)} />}
      <SocialNotice
        onOpen={(view) => {
          setSocialView(view);
          setSocialOpen(true);
        }}
      />
      {updateOverlay}
      {isWebPlay && (
        <Suspense fallback={null}>
          <WatchFolder refresh={refresh} notify={notify} />
        </Suspense>
      )}
      {mobileWeb ? (
        <Suspense fallback={<PageLoading />}>
          <MobilePlay
            library={library}
            isPending={isPending}
            selected={selected}
            onSelect={setSelected}
            onPlay={(entry, fresh) => {
              setWebFresh(fresh);
              setWebGame(entry);
            }}
            account={account}
            accountIcon={
              <AccountAvatar
                avatar={account?.avatar}
                image={account?.avatarImage}
                size={44}
              />
            }
            unread={
              <>
                {social.incoming.length > 0 && (
                  <b className="sidebar-profile-badge">
                    {social.incoming.length}
                  </b>
                )}
                <SocialUnreadBadge />
                <ChatUnreadBadge />
              </>
            }
            onAccount={() => setSocialOpen(true)}
            onTab={() => setProfileId(undefined)}
            refresh={refresh}
            notify={notify}
          >
            {profileId && (
              <UserProfile
                key={profileId}
                userId={profileId}
                notify={notify}
                onBack={() => {
                  setProfileId(undefined);
                  setSocialOpen(true);
                }}
                onJoinParty={setGuestFriend}
              />
            )}
          </MobilePlay>
        </Suspense>
      ) : (
        <>
          <aside className="sidebar">
            {!isRemote && (
              <button
                className="sidebar-profile"
                aria-expanded={socialOpen}
                onClick={() => setSocialOpen((open) => !open)}
                title={
                  account ? t("Conta e amigos") : t("Criar conta ou entrar")
                }
              >
                <AccountAvatar
                  avatar={account?.avatar}
                  image={account?.avatarImage}
                  size={36}
                  status={
                    !account
                      ? undefined
                      : account.appearOffline
                        ? "offline"
                        : social.connected
                          ? playing
                            ? "playing"
                            : "online"
                          : "idle"
                  }
                />
                {social.incoming.length > 0 && (
                  <b className="sidebar-profile-badge">
                    {social.incoming.length}
                  </b>
                )}
                <SocialUnreadBadge />
                <ChatUnreadBadge />
                <span>
                  <strong>{account?.displayName ?? t("Sem conta")}</strong>
                  <small>
                    {playing
                      ? t("Jogando {title}", { title: playing.game.title })
                      : account
                        ? t("Amigos e conta")
                        : t("Criar conta ou entrar")}
                  </small>
                </span>
              </button>
            )}
            <nav
              className="sidebar-nav"
              ref={sidebarNav}
              aria-label={t("Navegação")}
            >
              {navItems.map((n) => (
                <button
                  key={n.page}
                  aria-current={
                    page === n.page && !selected ? "page" : undefined
                  }
                  className={page === n.page && !selected ? "active" : ""}
                  onClick={() => navigate(n.page)}
                >
                  <n.icon size={17} strokeWidth={1.8} />
                  <span>{pageLabels[n.page]}</span>
                  {n.page === "Downloads" && activeDownloads.length > 0 && (
                    <small>{activeDownloads.length}</small>
                  )}
                </button>
              ))}
            </nav>
            {!isRemote && !isWebPlay && (
              <nav className="sidebar-together" aria-label={t("Jogar junto")}>
                <h2>{t("Jogar junto")}</h2>
                <button
                  onClick={() => setPhoneOpen(true)}
                  title={t("Jogar no celular")}
                  aria-label={t("Jogar no celular")}
                >
                  <Smartphone size={18} />
                  <span>{t("Jogar no celular")}</span>
                  {playTogether.phoneActive && (
                    <i aria-label={t("Conexão ativa")} />
                  )}
                </button>
                <button
                  onClick={() => setPartyOpen(true)}
                  title={t("Jogar com amigos")}
                  aria-label={t("Jogar com amigos")}
                >
                  <Users size={18} />
                  <span>{t("Jogar com amigos")}</span>
                  {playTogether.partyActive && (
                    <i aria-label={t("Party aberto")} />
                  )}
                </button>
              </nav>
            )}
            <section
              className="sidebar-library"
              aria-label={t("Minha biblioteca")}
            >
              <div className="sidebar-library-heading">
                <button
                  className={page === "Library" && !selected ? "active" : ""}
                  onClick={() => navigate("Library")}
                >
                  {t("Minha biblioteca")}
                </button>
                <button
                  className="icon-button"
                  aria-label={t("Adicionar jogo")}
                  title={
                    isWebPlay
                      ? t("Abrir uma ROM do seu computador")
                      : t("Adicionar jogo")
                  }
                  onClick={() => openImport()}
                >
                  <Plus size={16} />
                </button>
              </div>
              {library.length > 0 && (
                <input
                  className="sidebar-filter"
                  aria-label={t("Filtrar biblioteca")}
                  placeholder={t("Filtrar biblioteca")}
                  value={libraryFilter}
                  onChange={(e) => setLibraryFilter(e.target.value)}
                />
              )}
              <div className="sidebar-games">
                {sidebarGroups.map((group) => (
                  <section key={group.id} aria-label={group.name}>
                    <button
                      className="sidebar-space"
                      onClick={() => navigate("Library", group.id)}
                    >
                      {group.name} <small>{group.games.length}</small>
                    </button>
                    <ul>
                      {group.games.map(({ game, item }) => (
                        <li key={item.id}>
                          <button
                            className={selected?.id === game.id ? "active" : ""}
                            onClick={() => {
                              setProfileId(undefined);
                              setSelected(game);
                            }}
                            title={game.title}
                          >
                            <CoverThumb game={game}>
                              <Gamepad2 size={16} />
                            </CoverThumb>
                            <span>{game.title}</span>
                            {playing?.item.id === item.id && (
                              <small className="sidebar-playing">
                                {t("jogando")}
                              </small>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              {library.length === 0 && (
                <p className="sidebar-empty">
                  {t("Os jogos que você adicionar aparecem aqui.")}
                </p>
              )}
            </section>
          </aside>
          <main>
            <header className="header">
              {selected && (
                <button
                  className="icon-button header-back"
                  aria-label={t("Voltar")}
                  onClick={() => setSelected(undefined)}
                >
                  <ArrowLeft size={18} />
                </button>
              )}
              {isRemote && searchOpen ? null : isRemote &&
                !selected &&
                page === "Home" ? (
                <span className="header-brand">
                  <BrandMark /> {t("Lince")}
                </span>
              ) : (
                <h1>
                  {profileId
                    ? t("Perfil")
                    : selected
                      ? selected.title
                      : pageLabels[page]}
                </h1>
              )}
              <div className="header-actions">
                {updateVersion && (
                  <button
                    className="button primary"
                    disabled={updating}
                    onClick={() => void updates.install()}
                  >
                    <Download size={16} />
                    {updates.phase === "downloading"
                      ? t("Baixando {version}…", { version: updateVersion })
                      : updates.phase === "installing"
                        ? "Atualizando…"
                        : updates.phase === "ready"
                          ? t("Reiniciar e atualizar para {version}", {
                              version: updateVersion,
                            })
                          : t("Atualizar para {version}", {
                              version: updateVersion,
                            })}
                  </button>
                )}
                {isWebPlay ? null : isRemote ? (
                  <>
                    {playing && (
                      <a className="button primary" href="/play">
                        <Play size={15} fill="currentColor" />{" "}
                        {t("Voltar ao jogo")}
                      </a>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      className="button big-picture-button"
                      onClick={() => setBigPicture(true)}
                      onPointerEnter={() => void loadBigPicture()}
                      onFocus={() => void loadBigPicture()}
                      title={t("Abrir Big Picture")}
                      aria-label={t("Abrir Big Picture")}
                    >
                      <Gamepad2 size={18} /> <span>{t("Big Picture")}</span>
                    </button>
                  </>
                )}
                {isRemote && !searchOpen && (
                  <button
                    className="icon-button header-search-open"
                    aria-label={t("Buscar")}
                    onClick={() => setSearchOpen(true)}
                  >
                    <Search size={20} />
                  </button>
                )}
                <div className="header-search-wrap">
                  <label
                    className={`header-search ${isRemote && !searchOpen ? "collapsed" : ""}`}
                  >
                    <Search size={16} />
                    <input
                      id="global-search"
                      ref={searchInput}
                      autoComplete="off"
                      autoFocus={isRemote && searchOpen}
                      aria-label={t("Buscar jogos")}
                      placeholder={
                        page === "Library"
                          ? t("Buscar na biblioteca")
                          : t("Buscar jogos")
                      }
                      value={query}
                      onChange={(e) => {
                        search(e.target.value);
                        if (page !== "Library") setPage("Discover");
                        setSelected(undefined);
                      }}
                    />
                    {query && (
                      <button
                        className="icon-button"
                        aria-label={t("Limpar busca")}
                        onClick={() => search("")}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </label>
                  <SearchSuggestions
                    input={searchInput}
                    query={query}
                    enabled={page !== "Library"}
                    onPick={(suggestion) => {
                      searchInput.current?.blur();
                      metadataProvider
                        .getGame(suggestion.id)
                        .then((game) => {
                          setProfileId(undefined);
                          setSelected(game);
                        })
                        .catch((e) => notify(failed(e)));
                    }}
                    onSeeAll={() => {
                      searchInput.current?.blur();
                      setSelected(undefined);
                      setPage("Discover");
                    }}
                  />
                </div>
                {isRemote && searchOpen && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setSearchOpen(false);
                      search("");
                    }}
                  >
                    {t("Cancelar")}
                  </button>
                )}
              </div>
            </header>
            {error && (
              <div className="error-message" role="alert">
                {t("Could not load your library:")} {String(error)}{" "}
                <button className="text-button" onClick={() => void refresh()}>
                  {t("Retry")}
                </button>
              </div>
            )}
            <Suspense fallback={<PageLoading />}>
              {profileId ? (
                <UserProfile
                  key={profileId}
                  userId={profileId}
                  notify={notify}
                  onBack={() => {
                    setProfileId(undefined);
                    setSocialOpen(true);
                  }}
                  onJoinParty={setGuestFriend}
                />
              ) : selected && isWebPlay ? (
                activeEntry ? (
                  <WebGamePage
                    key={selected.id}
                    entry={activeEntry}
                    // Playing needs no account; it only adds friends and chat.
                    onPlay={() => setWebGame(activeEntry)}
                    onRemoved={() => {
                      setSelected(undefined);
                      void refresh();
                    }}
                    refresh={refresh}
                    notify={notify}
                  />
                ) : (
                  <WebOffer
                    key={selected.id}
                    game={selected}
                    library={library}
                    onSelect={setSelected}
                    onSources={() => navigate("Sources")}
                    refresh={refresh}
                    notify={notify}
                  />
                )
              ) : page === "Discover" && isWebPlay ? (
                <WebCatalog
                  library={library}
                  isPending={isPending}
                  query={query}
                  setQuery={search}
                  platform={platform}
                  setPlatform={setPlatform}
                  onSelect={setSelected}
                  onSources={() => navigate("Sources")}
                />
              ) : page === "Downloads" && isWebPlay ? (
                <WebDownloads
                  onSelect={setSelected}
                  onCatalog={() => navigate("Discover")}
                  notify={notify}
                />
              ) : page === "Sources" && isWebPlay ? (
                <WebSources notify={notify} />
              ) : page === "Home" && isWebPlay ? (
                <WebHome
                  library={library}
                  isPending={isPending}
                  onSelect={setSelected}
                  onPlay={setWebGame}
                  onLibrary={() => navigate("Library")}
                />
              ) : selected ? (
                <GamePage
                  key={selected.id}
                  game={selected}
                  entry={activeEntry}
                  emulators={emulators}
                  autoPlay={playNow === selected.id}
                  onAutoPlay={() => setPlayNow(undefined)}
                  initialTab={
                    gameTab?.id === selected.id ? gameTab.tab : undefined
                  }
                  onBack={() => {
                    setSelected(undefined);
                    setGameTab(undefined);
                  }}
                  onImport={(game) => openImport(game)}
                  onSelect={(game) => {
                    setSelected(game);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  refresh={refresh}
                  notify={notify}
                />
              ) : page === "Home" && isRemote ? (
                <MobileHome
                  library={library}
                  onSelect={setSelected}
                  onLibrary={() => navigate("Library")}
                  onDiscover={(space) => navigate("Discover", space)}
                />
              ) : page === "Home" ? (
                <HomePage
                  onFriends={() => {
                    setSocialView("friends");
                    setSocialOpen(true);
                  }}
                  onPhone={() => setPhoneOpen(true)}
                  onParty={() => setPartyOpen(true)}
                  library={library}
                  onSelect={setSelected}
                  onImport={() => openImport()}
                  playing={Boolean(playing)}
                  onPlay={(game) => {
                    setPlayNow(game.id);
                    setSelected(game);
                  }}
                  onLibrary={(space) => navigate("Library", space)}
                  onDiscover={(space) => navigate("Discover", space)}
                />
              ) : page === "Discover" ? (
                <DiscoverPage
                  query={query}
                  setQuery={search}
                  platform={platform}
                  setPlatform={setPlatform}
                  onSelect={setSelected}
                />
              ) : page === "Library" ? (
                <CollectionPage
                  key={page}
                  library={library}
                  isPending={isPending}
                  query={query}
                  setQuery={search}
                  platform={platform}
                  setPlatform={setPlatform}
                  onSelect={setSelected}
                  onImport={() => openImport()}
                  onDiscover={() => navigate("Discover")}
                  playing={Boolean(playing)}
                  onPlay={(game) => {
                    setPlayNow(game.id);
                    setSelected(game);
                  }}
                />
              ) : page === "Achievements" ? (
                <AchievementsPage
                  library={library}
                  onOpen={(game) => {
                    setGameTab({ id: game.id, tab: "Achievements" });
                    setSelected(game);
                  }}
                  onSignIn={() => {
                    navigate("Settings");
                    setSettingsSection("Achievements");
                  }}
                />
              ) : page === "Downloads" ? (
                <DownloadsPage
                  jobs={jobs}
                  onImport={() => openImport()}
                  onSelect={setSelected}
                  notify={notify}
                  onDownloaded={(candidate, game) => {
                    setImportCandidate(candidate);
                    setImportGame(game);
                    setImporting(true);
                  }}
                />
              ) : page === "Sources" ? (
                <SourcesPage />
              ) : (
                <SettingsPage
                  key={settingsSection}
                  notify={notify}
                  initialSection={settingsSection}
                />
              )}
            </Suspense>
          </main>
          {isWebPlay ? (
            <footer className="bottom-panel">
              <button onClick={() => navigate("Library")}>
                {t("{count} jogos que rodam no navegador", {
                  count: library.length,
                })}
              </button>
              <span className="web-play-footer-links">
                <button onClick={() => setOnboarding(true)}>
                  {t("Ver como jogar")}
                </button>
                <a href="https://lincee.site" target="_blank" rel="noreferrer">
                  {t("Baixe o Lince para Windows")}
                </a>
              </span>
            </footer>
          ) : (
            <footer className="bottom-panel">
              <button onClick={() => navigate("Downloads")}>
                {playing
                  ? t("Jogando {title}", { title: playing.game.title })
                  : downloading
                    ? t("Baixando {title} ({percent}%)", {
                        title: downloading.game?.title ?? downloading.name,
                        percent: downloading.progress.toFixed(0),
                      })
                    : t("Nenhum download em andamento")}
              </button>
              {companion && <CompanionBed />}
              <button
                onClick={() => setChangelog(true)}
                className="app-version"
                title={t("Ver as novidades desta versão")}
              >
                Lince v{appVersion}
                {isDesktop ? "" : t(" · prévia no navegador")}
              </button>
            </footer>
          )}
        </>
      )}
      {companion && settingsLoaded && !intro && !askScope && (
        <Companion
          library={library}
          playing={playing}
          viewing={selected?.id}
          browsing={
            !selected && !profileId && ["Home", "Library"].includes(page)
          }
          jobs={jobs}
          coat={settings.companionCoat}
          outfit={settings.companionOutfit}
          onWear={async (companionCoat, companionOutfit) => {
            const next = { ...settings, companionCoat, companionOutfit };
            queryClient.setQueryData(["settings"], next);
            await bridge.saveSettings(next);
          }}
          onHide={async () => {
            const next = { ...settings, companion: "off" as const };
            await bridge.saveSettings(next);
            queryClient.setQueryData(["settings"], next);
            notify(t("Para trazer o lince de volta, abra Configurações."));
          }}
          onOpen={(game) => {
            setProfileId(undefined);
            setSelected(game);
          }}
          onPlay={(game) => {
            setProfileId(undefined);
            setPlayNow(game.id);
            setSelected(game);
          }}
          onDownloads={() => navigate("Downloads")}
          onParty={() => setPartyOpen(true)}
          onJoin={setGuestFriend}
        />
      )}
      {intro && <RebrandIntro onDone={() => setIntro(false)} />}
      {/* Only on a new install: who has games already sees everything. */}
      {askScope && !intro && (
        <Suspense fallback={<div className="mode-loading" />}>
          <ModeChoice onChoose={chooseScope} notify={notify} />
        </Suspense>
      )}
      {choosingMode && (
        <Suspense fallback={null}>
          <ModeChoice
            current={settings.gameScope ?? "all"}
            onChoose={async (gameScope) => {
              if (gameScope !== (settings.gameScope ?? "all")) {
                await chooseScope(gameScope);
                navigate("Home");
              }
              setChoosingMode(false);
            }}
            onClose={() => setChoosingMode(false)}
            notify={notify}
          />
        </Suspense>
      )}
      {!isWebPlay && !intro && !askScope && (
        <WhatsNew
          version={appVersion}
          show={changelog}
          onHide={() => setChangelog(false)}
        />
      )}
      {partyOpen && (
        <PartyDialog
          onClose={() => setPartyOpen(false)}
          onSignIn={() => {
            setPartyOpen(false);
            setSocialOpen(true);
          }}
        />
      )}
      {socialOpen && (
        <>
          <div
            className="social-layer"
            aria-hidden="true"
            onClick={() => setSocialOpen(false)}
          />
          <SocialPanel
            onProfile={(id) => {
              setSocialOpen(false);
              setProfileId(id);
            }}
            initialView={socialView}
            onJoinParty={(friend) => {
              setSocialOpen(false);
              setGuestFriend(friend);
            }}
            notify={notify}
            onClose={() => setSocialOpen(false)}
          />
        </>
      )}
      {guestFriend && (
        <PartyGuestScreen
          friend={guestFriend}
          onClose={() => {
            setGuestFriend(undefined);
            setSocialOpen(true);
          }}
        />
      )}
      {/* Waits for the games, which its second step shows. */}
      {onboarding && library.length > 0 && (
        <Suspense fallback={null}>
          <WebOnboarding
            library={library}
            signedIn={Boolean(account)}
            onSignIn={() => {
              setSocialView("friends");
              setSocialOpen(true);
            }}
            onClose={() => setOnboarding(false)}
          />
        </Suspense>
      )}
      {phoneOpen && (
        <PhonePlayDialog onClose={() => setPhoneOpen(false)} notify={notify} />
      )}
      {importing && (
        <Suspense
          fallback={
            <div className="toast" role="status">
              {t("Abrindo…")}
            </div>
          }
        >
          <ImportDialog
            initial={importGame}
            initialCandidate={importCandidate}
            onClose={() => setImporting(false)}
            onImported={(game) => {
              void refresh();
              setImporting(false);
              setPage("Library");
              setSelected(game);
              notify(t("Game added to your library."));
            }}
          />
        </Suspense>
      )}
      {help && (
        <Modal title={t("Sobre o Lince")} onClose={() => setHelp(false)}>
          <p>
            {t(
              "Organize sua biblioteca, descubra jogos e gerencie seus emuladores. O runtime integrado configura os consoles compatíveis ao jogar. Jogos e BIOS não estão incluídos.",
            )}
          </p>
          <p className="notice">
            {isDesktop
              ? t("Aplicativo desktop · dados salvos neste dispositivo")
              : t(
                  "Prévia no navegador · abra o aplicativo para jogar e baixar arquivos.",
                )}
          </p>
          <p className="hint">
            {t(
              "Adicione suas fontes em Configurações → Downloads. Use Ctrl K para buscar ou entre no Big Picture para navegar pelo controle. Informações e imagens dos jogos vêm do LaunchBox Games Database.",
            )}
          </p>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
