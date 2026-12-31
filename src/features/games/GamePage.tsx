import { CatalogScreenshot } from "../../components/CatalogScreenshot";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { enrichGameMetadata } from "../../utils/metadata";
import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Play,
  Heart,
  FolderOpen,
  ShieldCheck,
  Trash2,
  LoaderCircle,
  ExternalLink,
  Search,
  Star,
  Users,
  Clapperboard,
  ChevronLeft,
  ChevronRight,
  Camera,
  Clock3,
  Gamepad2,
  FilePlus2,
  Trophy,
} from "lucide-react";
import { GameMedia } from "./GameMedia";
import "./GamePage.css";
import type {
  Emulator,
  GameMetadata,
  GameResolution,
  LibraryGame,
  NetplaySession,
} from "../../types";
import { defaultSettings, NETPLAY_PLATFORMS } from "../../types";
import { GameArtwork } from "../../components/GameArtwork";
import {
  catalogGameDetails,
  isCatalogGame,
} from "../../providers/metadata/LaunchboxMetadataProvider";
import { Modal } from "../../components/Modal";
import {
  boxRatio,
  isNative,
  mixesSystems,
  platformById,
} from "../../db/platforms";
import { GameResolver, MANAGED_RUNTIME_ID } from "../../services/GameResolver";
import { bridge, isDesktop, isRemote } from "../../services/bridge";
import { DownloadFolder } from "../downloads/DownloadFolder";
import { bestLink, releasesFor } from "../../services/downloadPlatform";
import { InGameMenuHelp } from "../../components/InGameMenuHelp";
import { GameCard } from "../../components/GameCard";
import { Shelf } from "../../components/Shelf";
import { SaveTimeline, saveStatesKey } from "./SaveTimeline";
import { NetplayDialog } from "./NetplayDialog";
import { LaunchFileDialog } from "./LaunchFileDialog";
import { ModsTab } from "./ModsTab";
import {
  AchievementsTab,
  achievementsProgress,
  useGameAchievements,
} from "../achievements/AchievementsTab";
import { AchievementsSummary } from "../achievements/AchievementsSummary";
import { RemoveGameDialog } from "../../components/RemoveGameDialog";
import { playedSha256 } from "../../services/mods";
import { formatRelative } from "../../utils/format";
import { genreNames } from "../../utils/genres";
import { locale, t } from "../../i18n";
import { failed } from "../../utils/notice";

const tabLabels: Record<string, string> = {
  Overview: t("Visão geral"),
  Saves: "Saves",
  Mods: t("Traduções e mods"),
  Achievements: t("Conquistas"),
  Screenshots: t("Imagens"),
  Details: t("Detalhes"),
};
const multiplayer = /co-?op|multiplayer|split/i;
export function GamePage({
  game: initialGame,
  entry,
  emulators,
  onBack,
  onImport,
  onSelect,
  refresh,
  notify,
  startOnline = false,
  initialTab = "Overview",
  autoPlay = false,
  onAutoPlay,
}: {
  game: GameMetadata;
  entry?: LibraryGame;
  emulators: Emulator[];
  onBack: () => void;
  onSelect: (game: GameMetadata) => void;
  onImport: (game: GameMetadata) => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
  /** Open with the online-play dialog showing (Big Picture's "Jogar online"). */
  startOnline?: boolean;
  /** The tab to open on, such as "Achievements" from the Achievements page. */
  initialTab?: string;
  /** Start the game as soon as the page opens; `onAutoPlay` consumes it. */
  autoPlay?: boolean;
  onAutoPlay?: () => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(initialTab);
  const native = isNative(initialGame.platformId);
  const achievementsAvailable = Boolean(entry) && isDesktop && !isRemote;
  const achievements = useGameAchievements(
    entry?.item.id,
    achievementsAvailable,
  );
  const achievementsCount = achievementsProgress(achievements.data);
  const details = useQuery({
    queryKey: [
      "game-detail",
      initialGame.metadataProvider,
      initialGame.id,
      initialGame.platformId,
    ],
    queryFn: () => catalogGameDetails(initialGame),
    enabled: isCatalogGame(initialGame),
    retry: false,
    staleTime: 86400000,
  });
  const game = useMemo(
    () => enrichGameMetadata(initialGame, details.data),
    [initialGame, details.data],
  );
  const [resolution, setResolution] = useState<GameResolution>();
  const [running, setRunning] = useState(false);
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [downloadOptions, setDownloadOptions] = useState(false);
  const [netplay, setNetplay] = useState(startOnline);
  const [chooseFile, setChooseFile] = useState(false);
  const { data: settings = defaultSettings } = useQuery({
    queryKey: ["settings"],
    queryFn: bridge.settings,
  });
  /** Only a PC game comes with the choice; consoles' files always come out. */
  const [autoExtract, setAutoExtract] = useState<boolean>();
  const extracts = !native || (autoExtract ?? settings.autoExtract !== false);
  const chooseExtract = async (on: boolean) => {
    setAutoExtract(on);
    if (isRemote) return;
    // The next download starts from the same choice.
    const next = { ...settings, autoExtract: on };
    await bridge.saveSettings(next);
    queryClient.setQueryData(["settings"], next);
  };
  const [downloadQuery, setDownloadQuery] = useState("");
  const [downloadSource, setDownloadSource] = useState("all");
  const [trailer, setTrailer] = useState<string>();
  const [lightbox, setLightbox] = useState<number>();
  const captures = useQuery({
    queryKey: ["game-captures", entry?.item.id],
    queryFn: () => bridge.gameCaptures(entry!.item.id),
    enabled: isDesktop && Boolean(entry),
  });
  // Your own captures first, then the catalog's gameplay images.
  const gallery = [
    ...(captures.data ?? []).map((c) => ({
      src: c.data,
      caption: t("Sua captura · {when}", {
        when: formatRelative(new Date(c.takenAt)),
      }),
      referrer: undefined,
    })),
    ...(game.screenshots ?? []).map((src, i) => ({
      src,
      caption: t("{title} · imagem {number}", {
        title: game.title,
        number: i + 1,
      }),
      referrer: "no-referrer" as const,
    })),
  ];
  const step = (delta: number) =>
    setLightbox((index) =>
      index === undefined
        ? index
        : (index + delta + gallery.length) % gallery.length,
    );
  const sourceMatches = useQuery({
    queryKey: ["game-download-options", game.id, downloadOptions],
    queryFn: async () =>
      releasesFor(await bridge.searchDownloadSources(game.title), game),
    enabled: downloadOptions,
  });
  const visibleMatches = (sourceMatches.data ?? []).filter(
    (match) =>
      match.title.toLowerCase().includes(downloadQuery.trim().toLowerCase()) &&
      (downloadSource === "all" || match.sourceId === downloadSource),
  );
  // Bumped after a BIOS is added so the resolver runs again.
  const [biosVersion, setBiosVersion] = useState(0);
  // An emulator registered while this screen was loaded (a phone keeps its
  // list from before) must be seen, or the game reads as unsupported.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ["emulators"] });
  }, [queryClient, game.id]);
  useEffect(() => {
    let active = true;
    new GameResolver(bridge.exists, bridge.runtimeBiosStatus)
      .resolve(game, entry?.item, emulators)
      .then((r) => {
        if (active) setResolution(r);
      })
      .catch((e) => notify(failed(e)));
    return () => {
      active = false;
    };
  }, [game, entry, emulators, notify, biosVersion]);
  const platform = platformById(game.platformId);
  const needsRuntimeBios =
    resolution?.state === "MISSING_BIOS" &&
    resolution.emulator?.id === MANAGED_RUNTIME_ID;
  async function addRuntimeBios() {
    await action(async () => {
      const images = await bridge.installRuntimeBios(game.platformId);
      if (images === null) return;
      notify(
        images === 1
          ? t("BIOS adicionada. Pronto para jogar.")
          : t("{count} BIOS adicionadas. Pronto para jogar.", {
              count: images,
            }),
      );
      setBiosVersion((value) => value + 1);
    });
  }
  async function action(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      await refresh();
    } catch (e) {
      notify(failed(e));
    } finally {
      setBusy(false);
    }
  }
  /** A Switch game with updates or DLC asks which file to run; one file just plays. */
  async function startPlay() {
    if (entry?.item.platformId !== "switch" || !isDesktop || isRemote)
      return void play();
    try {
      const files = await bridge.launchFiles(entry.item.id);
      if (files.length > 1) setChooseFile(true);
      else void play();
    } catch {
      setChooseFile(true);
    }
  }
  const started = useRef(false);
  // The page refreshes the emulators as it opens; starting in the middle of
  // that would cancel the launch.
  const settling = useIsFetching({ queryKey: ["emulators"] }) > 0;
  useEffect(() => {
    if (!autoPlay || !entry || !resolution || settling || started.current)
      return;
    started.current = true;
    onAutoPlay?.();
    void startPlay();
  });
  async function play(slot?: number, session?: NetplaySession, file?: string) {
    if (!entry) return;
    setRunning(true);
    try {
      const latest = await queryClient.fetchQuery({
        queryKey: ["emulators"],
        queryFn: bridge.emulators,
        staleTime: 0,
      });
      const r = await new GameResolver(
        bridge.exists,
        bridge.runtimeBiosStatus,
      ).resolve(game, entry.item, latest);
      setResolution(r);
      if (r.state !== "READY") {
        notify(r.message);
        return;
      }
      const seconds = await bridge.launch(entry.item.id, slot, session, file);
      // On a phone the game runs on the PC; switch to its game screen.
      if (isRemote) return void window.location.assign("/play");
      notify(
        t("Session saved · {minutes} min played", {
          minutes: Math.max(1, Math.round(seconds / 60)),
        }),
      );
    } catch (e) {
      notify(failed(e));
    } finally {
      setRunning(false);
      void queryClient.invalidateQueries({
        queryKey: saveStatesKey(entry.item.id),
      });
      void queryClient.invalidateQueries({
        queryKey: ["game-captures", entry.item.id],
      });
      await refresh();
    }
  }
  const lastPlayed = entry?.item.lastPlayedAt
    ? formatRelative(new Date(entry.item.lastPlayedAt))
    : undefined;
  const playtime = entry?.item.playtime
    ? t("{hours}h {minutes}min", {
        hours: Math.floor(entry.item.playtime / 3600),
        minutes: Math.floor((entry.item.playtime % 3600) / 60),
      })
    : undefined;
  const achievementSet =
    achievements.data?.state === "ready" ? achievements.data : undefined;
  const unlockedCount =
    achievementSet?.achievements.filter((a) => a.unlocked).length ?? 0;
  const facts: [string, string | number | undefined][] = [
    [t("Plataforma"), platform?.name ?? game.platformId],
    [t("Lançamento"), game.year || undefined],
    [t("Gênero"), genreNames(game.genre)],
    [t("Desenvolvedora"), game.developer],
    [t("Publicadora"), game.publisher],
    [t("Franquia"), game.franchise],
    [t("Jogadores"), game.maxPlayers ?? undefined],
    [t("Perspectiva"), game.perspectives?.join(", ")],
    [t("Temas"), game.themes?.join(", ")],
  ];
  return (
    <div className="game-page">
      <header className="gp-hero">
        <div className="gp-backdrop" aria-hidden="true">
          <GameArtwork game={game} hero loading="eager" />
        </div>
        <div className="gp-hero-inner">
          <div
            className="gp-sleeve"
            style={
              { "--box-ratio": boxRatio(game.platformId) } as CSSProperties
            }
          >
            <GameArtwork game={game} loading="eager" />
          </div>
          <div className="gp-heading">
            <p className="gp-platform">{platform?.name ?? game.platformId}</p>
            <h2>{game.title}</h2>
            <p className="gp-byline">
              {[game.year || null, game.developer, genreNames(game.genre)]
                .filter(Boolean)
                .join(", ")}
            </p>
            <div className="detail-badges">
              {entry?.item.activeVariant && (
                <button
                  className="detail-badge accent"
                  title={t("Esta versão é usada ao jogar")}
                  onClick={() => setTab("Mods")}
                >
                  {t("Versão:")} {entry.item.activeVariant.name}
                </button>
              )}
              {game.rating !== undefined && (
                <span
                  className="detail-badge"
                  title={t("{count} avaliações no LaunchBox", {
                    count: game.ratingCount ?? 0,
                  })}
                >
                  <Star size={13} fill="currentColor" /> {game.rating}
                </span>
              )}
              {game.gameModes?.map((mode) => (
                <span className="detail-badge" key={mode}>
                  {multiplayer.test(mode) && <Users size={13} />} {mode}
                </span>
              ))}
            </div>
            <div className="gp-actions">
              <button
                className={`button primary ${entry ? "play-button" : ""}`}
                disabled={running || busy}
                onClick={() =>
                  entry
                    ? void startPlay()
                    : (setDownloadQuery(""),
                      setDownloadSource("all"),
                      setDownloadOptions(true))
                }
              >
                {running ? (
                  <LoaderCircle className="spin" size={18} />
                ) : entry ? (
                  <Play size={18} fill="currentColor" />
                ) : (
                  <Download size={18} />
                )}
                {running
                  ? t("Jogo em execução")
                  : entry
                    ? t("Jogar")
                    : t("Opções de download")}
              </button>
              {entry &&
                resolution?.state === "READY" &&
                resolution.emulator?.id === MANAGED_RUNTIME_ID &&
                NETPLAY_PLATFORMS.includes(game.platformId) && (
                  <button
                    className="button outline"
                    disabled={running || busy}
                    onClick={() => setNetplay(true)}
                  >
                    <Users size={16} /> {t("Jogar online")}
                  </button>
                )}
              {!entry && !isRemote && (
                <button
                  className="button outline"
                  onClick={() => onImport(game)}
                >
                  <FolderOpen size={16} /> {t("Adicionar à biblioteca")}
                </button>
              )}
              <span className="gp-tools">
                {entry && (
                  <button
                    className={`icon-button ${entry.item.favorite ? "favorited" : ""}`}
                    aria-pressed={entry.item.favorite}
                    aria-label={
                      entry.item.favorite
                        ? t("Remover dos favoritos")
                        : t("Favoritar jogo")
                    }
                    title={
                      entry.item.favorite
                        ? t("Remover dos favoritos")
                        : t("Favoritar jogo")
                    }
                    onClick={() =>
                      void action(() =>
                        bridge.favorite(entry.item.id, !entry.item.favorite),
                      )
                    }
                  >
                    <Heart
                      size={17}
                      fill={entry.item.favorite ? "currentColor" : "none"}
                    />
                  </button>
                )}
                {game.trailers?.length ? (
                  <button
                    className="icon-button"
                    aria-label={t("Assistir trailer")}
                    title={t("Assistir trailer")}
                    onClick={() => setTrailer(game.trailers![0].id)}
                  >
                    <Clapperboard size={17} />
                  </button>
                ) : null}
                {entry?.item.platformId === "switch" &&
                  isDesktop &&
                  !isRemote && (
                    <button
                      className="icon-button"
                      disabled={running || busy}
                      title={t("Arquivos do jogo")}
                      aria-label={t("Arquivos do jogo")}
                      onClick={() => setChooseFile(true)}
                    >
                      <FilePlus2 size={17} />
                    </button>
                  )}
                {entry && !isRemote && (
                  <button
                    className="icon-button"
                    aria-label={t("Remover jogo")}
                    title={t("Remover jogo")}
                    disabled={running || busy}
                    onClick={() => setRemove(true)}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </span>
            </div>
          </div>
        </div>
      </header>
      <dl className="gp-record">
        {entry ? (
          <>
            <div>
              <dt>
                <Clock3 size={15} /> {t("Última partida")}
              </dt>
              <dd>{lastPlayed ?? t("Ainda não jogou")}</dd>
            </div>
            <div>
              <dt>
                <Gamepad2 size={15} /> {t("Tempo de jogo")}
              </dt>
              <dd>{playtime ?? t("Nenhum ainda")}</dd>
            </div>
            {achievementSet && (
              <div>
                <dt>
                  <Trophy size={15} /> {t("Conquistas")}
                </dt>
                <dd>
                  <button
                    className="gp-record-link"
                    onClick={() => setTab("Achievements")}
                  >
                    {t("{unlocked} de {total}", {
                      unlocked: unlockedCount,
                      total: achievementSet.achievements.length,
                    })}
                    <span className="ra-bar" aria-hidden="true">
                      <span
                        style={{
                          width: `${(unlockedCount / Math.max(1, achievementSet.achievements.length)) * 100}%`,
                        }}
                      />
                    </span>
                  </button>
                </dd>
              </div>
            )}
          </>
        ) : (
          <div className="gp-record-note">
            <dd>
              {isRemote
                ? t(
                    "Escolha uma versão nas suas fontes para baixar no computador.",
                  )
                : t("Adicione este jogo à sua biblioteca para começar.")}
            </dd>
          </div>
        )}
      </dl>
      <div className="detail-body">
        {entry && resolution && resolution.state !== "READY" && (
          <div className="resolver-notice">
            <div>
              <strong>
                {resolution.state === "MISSING_EMULATOR"
                  ? t("Console ainda não suportado")
                  : resolution.state === "MISSING_GAME"
                    ? t("Game file not found")
                    : needsRuntimeBios
                      ? t("BIOS necessária")
                      : t("Configuration required")}
              </strong>
              <p>
                {!isDesktop
                  ? t(
                      "Launch games in the desktop app. The browser preview cannot access installed emulators or original file paths.",
                    )
                  : resolution.message}
              </p>
            </div>
            {(resolution.state === "MISSING_GAME" || needsRuntimeBios) && (
              <button
                className="button secondary"
                onClick={() =>
                  resolution.state === "MISSING_GAME"
                    ? void action(async () => {
                        const c = await bridge.pickGame();
                        if (c) await bridge.relocate(entry.item.id, c);
                      })
                    : void addRuntimeBios()
                }
              >
                {resolution.state === "MISSING_GAME"
                  ? t("Locate file")
                  : t("Selecionar BIOS")}
              </button>
            )}
          </div>
        )}
        <nav className="tabs" aria-label={t("Seções do jogo")}>
          {[
            "Overview",
            ...(entry && !native ? ["Saves"] : []),
            ...(isRemote || native ? [] : ["Mods"]),
            ...(achievementsAvailable ? ["Achievements"] : []),
            "Screenshots",
            "Details",
          ].map((t) => (
            <button
              className={tab === t ? "selected" : ""}
              aria-pressed={tab === t}
              key={t}
              onClick={() => setTab(t)}
            >
              {tabLabels[t]}
              {t === "Achievements" && achievementsCount && (
                <small className="tab-count">{achievementsCount}</small>
              )}
            </button>
          ))}
        </nav>
        <div className="detail-layout">
          <div className="detail-main">
            {tab === "Overview" ? (
              <div className="overview">
                <section className="gp-about">
                  <h2>{t("Sobre o jogo")}</h2>
                  <p>{game.description}</p>
                  {game.storyline && (
                    <details className="detail-storyline">
                      <summary>{t("História")}</summary>
                      <p>{game.storyline}</p>
                    </details>
                  )}
                  {details.error && (
                    <p className="hint">
                      {t(
                        "Additional metadata is unavailable. Showing the saved catalog information.",
                      )}
                    </p>
                  )}
                  {game.metadataProvider === "launchbox" && game.sourceUrl && (
                    <a
                      className="metadata-source"
                      href={game.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("Ver no LaunchBox")} <ExternalLink size={14} />
                    </a>
                  )}
                </section>
                {achievementsAvailable && (
                  <AchievementsSummary
                    data={achievements.data}
                    pending={achievements.isPending}
                    onOpen={() => setTab("Achievements")}
                  />
                )}
                <GameMedia
                  game={game}
                  images={gallery}
                  onImage={setLightbox}
                  onTrailer={setTrailer}
                />
                {entry && !isRemote && (
                  <InGameMenuHelp
                    entry={entry}
                    emulators={emulators}
                    notify={notify}
                  />
                )}
              </div>
            ) : tab === "Saves" && entry ? (
              <SaveTimeline
                entry={entry}
                running={running || busy}
                onPlay={(slot) => void play(slot)}
                notify={notify}
              />
            ) : tab === "Mods" ? (
              <ModsTab
                game={game}
                entry={entry}
                running={running || busy}
                notify={notify}
                refresh={refresh}
              />
            ) : tab === "Achievements" && entry ? (
              <AchievementsTab id={entry.item.id} native={native} />
            ) : tab === "Screenshots" ? (
              details.isFetching || captures.isLoading ? (
                <div className="catalog-loading">
                  <LoaderCircle className="spin" size={22} />
                  <p>{t("Loading screenshots…")}</p>
                </div>
              ) : gallery.length ? (
                <>
                  {entry && (
                    <div className="captures-heading">
                      <span>
                        <Camera size={16} />{" "}
                        {captures.data?.length
                          ? t("{count} capturas suas", {
                              count: captures.data.length,
                            })
                          : !native &&
                            t("Capture momentos no menu do jogo (F8)")}
                      </span>
                      {isDesktop && (
                        <button
                          className="text-button"
                          onClick={() =>
                            void bridge
                              .openGameScreenshots(entry.item.id)
                              .catch((e) => notify(failed(e)))
                          }
                        >
                          {t("Abrir pasta")}
                        </button>
                      )}
                    </div>
                  )}
                  <div className="screenshot-grid">
                    {gallery.map((image, i) => (
                      <button
                        key={image.src}
                        className={
                          i < (captures.data?.length ?? 0) ? "own-capture" : ""
                        }
                        onClick={() => setLightbox(i)}
                        aria-label={t("Ampliar {caption}", {
                          caption: image.caption,
                        })}
                      >
                        <CatalogScreenshot
                          src={image.src}
                          alt=""
                          referrerPolicy={image.referrer}
                        />
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="empty-inline">
                  <p>
                    {details.error
                      ? t(
                          "Screenshots could not be loaded. Check your connection.",
                        )
                      : t(
                          "No gameplay screenshots are available for this game.",
                        )}
                  </p>
                  <small>
                    {t(
                      "Imagens e metadados fornecidos pelo LaunchBox Games Database.",
                    )}
                  </small>
                </div>
              )
            ) : (
              <div className="form-stack details-info">
                <p>
                  <strong>{t("File")}</strong>
                  <br />
                  {entry?.item.sourcePath ?? t("No local file associated")}
                </p>
                {entry && !isRemote && (
                  <>
                    {!native && (
                      <p>
                        <strong>{t("SHA-256")}</strong>
                        <code className="hash">{entry.item.sha256}</code>
                      </p>
                    )}
                    <div className="hero-actions">
                      {!native && (
                        <button
                          disabled={busy}
                          className="button secondary"
                          onClick={() =>
                            void action(async () => {
                              const valid = await bridge.verify(entry.item.id);
                              notify(
                                valid
                                  ? t(
                                      "Checksum matches. Your game file is unchanged.",
                                    )
                                  : t(
                                      "The checksum changed. Locate the file again if you replaced it intentionally.",
                                    ),
                              );
                            })
                          }
                        >
                          <ShieldCheck size={16} /> {t("Verificar arquivo")}
                        </button>
                      )}
                      <button
                        disabled={busy}
                        className="button secondary"
                        onClick={() =>
                          void action(async () => {
                            const c = await bridge.pickGame();
                            if (c) await bridge.relocate(entry.item.id, c);
                          })
                        }
                      >
                        <FolderOpen size={16} /> {t("Locate file")}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
          <aside className="detail-aside">
            <section className="detail-aside-card gp-facts">
              <h2>{t("Ficha do jogo")}</h2>
              <dl>
                {facts
                  .filter(([, value]) => value !== undefined && value !== "")
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                {game.rating !== undefined && (
                  <div>
                    <dt>{t("Avaliação")}</dt>
                    <dd>
                      <Star size={13} fill="currentColor" /> {game.rating}
                      {game.ratingCount !== undefined && (
                        <small>
                          {t("{count} avaliações", {
                            count: game.ratingCount.toLocaleString(locale()),
                          })}
                        </small>
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </section>
            {!entry && (
              <section className="detail-aside-card source-note">
                <Download size={18} />
                <div>
                  <strong>{t("Downloads nas suas fontes")}</strong>
                  <p>
                    {t(
                      "Lince shows HTTPS links and magnet links from the JSON sources you add.",
                    )}
                  </p>
                </div>
              </section>
            )}
          </aside>
        </div>
        {game.similar?.length ? (
          <section className="similar-games">
            <h2>{t("Se você gosta deste jogo")}</h2>
            <Shelf>
              {game.similar.map((similar) => (
                <GameCard
                  key={similar.id}
                  game={similar}
                  framed={mixesSystems(game.similar ?? [])}
                  onClick={() => onSelect(similar)}
                />
              ))}
            </Shelf>
          </section>
        ) : null}
      </div>
      {trailer && (
        <Modal title={t("Trailer")} wide onClose={() => setTrailer(undefined)}>
          <div className="trailer-frame">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailer}?autoplay=1&rel=0`}
              title={t("Trailer de {title}", { title: game.title })}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <a
            className="metadata-source"
            href={`https://www.youtube.com/watch?v=${trailer}`}
            target="_blank"
            rel="noreferrer"
          >
            {t("Não carregou? Abrir no YouTube")} <ExternalLink size={14} />
          </a>
        </Modal>
      )}
      {lightbox !== undefined && gallery[lightbox] && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={gallery[lightbox].caption}
          tabIndex={-1}
          ref={(node) => node?.focus()}
          onClick={() => setLightbox(undefined)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setLightbox(undefined);
            if (event.key === "ArrowLeft") step(-1);
            if (event.key === "ArrowRight") step(1);
          }}
        >
          <img
            src={gallery[lightbox].src}
            alt={gallery[lightbox].caption}
            referrerPolicy={gallery[lightbox].referrer}
            onClick={(event) => event.stopPropagation()}
          />
          <p>
            {gallery[lightbox].caption} · {lightbox + 1}/{gallery.length}
          </p>
          {gallery.length > 1 && (
            <>
              <button
                className="lightbox-nav previous"
                aria-label={t("Imagem anterior")}
                onClick={(event) => {
                  event.stopPropagation();
                  step(-1);
                }}
              >
                <ChevronLeft size={28} />
              </button>
              <button
                className="lightbox-nav next"
                aria-label={t("Próxima imagem")}
                onClick={(event) => {
                  event.stopPropagation();
                  step(1);
                }}
              >
                <ChevronRight size={28} />
              </button>
            </>
          )}
        </div>
      )}
      {downloadOptions && (
        <Modal
          title={t("Opções de download")}
          onClose={() => {
            if (!busy) setDownloadOptions(false);
          }}
        >
          <div className="download-options-modal">
            <p>
              {t("Escolha uma versão de")} {game.title}
            </p>
            <DownloadFolder>
              <div className="download-option-filters">
                <div className="download-option-search">
                  <Search size={17} />
                  <input
                    autoFocus
                    aria-label={t("Filter download releases")}
                    value={downloadQuery}
                    onChange={(event) => setDownloadQuery(event.target.value)}
                    placeholder={t("Filtrar versões")}
                  />
                </div>
                <select
                  aria-label={t("Filter download source")}
                  value={downloadSource}
                  onChange={(event) => setDownloadSource(event.target.value)}
                >
                  <option value="all">{t("Todas as fontes")}</option>
                  {[
                    ...new Map(
                      (sourceMatches.data ?? []).map((match) => [
                        match.sourceId,
                        match,
                      ]),
                    ).values(),
                  ].map((match) => (
                    <option value={match.sourceId} key={match.sourceId}>
                      {match.sourceName}
                    </option>
                  ))}
                </select>
              </div>
              {native && (
                <label className="checkbox-line">
                  <input
                    type="checkbox"
                    checked={extracts}
                    onChange={(event) =>
                      void chooseExtract(event.target.checked).catch((e) =>
                        notify(failed(e)),
                      )
                    }
                  />
                  {t("Extrair automaticamente quando terminar")}
                </label>
              )}
              {sourceMatches.isFetching ? (
                <p className="muted">{t("Buscando nas suas fontes…")}</p>
              ) : sourceMatches.error ? (
                <p className="error-message">{String(sourceMatches.error)}</p>
              ) : visibleMatches.length ? (
                <div className="download-option-list">
                  {visibleMatches.map((match) => (
                    <button
                      className="download-option"
                      disabled={busy}
                      key={`${match.sourceId}-${match.id}`}
                      onClick={() =>
                        void action(async () => {
                          await bridge.startDownload(
                            match,
                            bestLink(match.uris),
                            game,
                            null,
                            extracts,
                          );
                          void queryClient.invalidateQueries({
                            queryKey: ["download-jobs"],
                          });
                          setDownloadOptions(false);
                          notify(
                            t("Download iniciado. Ele aparecerá em Downloads."),
                          );
                        })
                      }
                    >
                      <span>
                        <strong>{match.title}</strong>
                        <small>
                          {match.confirmed
                            ? platform?.shortName
                            : t("Plataforma não informada")}{" "}
                          · {match.fileSize || t("Tamanho não informado")} ·{" "}
                          {match.sourceName}
                        </small>
                      </span>
                      <Download size={18} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="download-options-empty">
                  {t(
                    "Nenhuma versão deste jogo foi encontrada nas fontes ativas.",
                  )}
                </p>
              )}
            </DownloadFolder>
          </div>
        </Modal>
      )}
      {chooseFile && entry && (
        <LaunchFileDialog
          itemId={entry.item.id}
          title={game.title}
          notify={notify}
          onClose={() => setChooseFile(false)}
          onPlay={(file) => {
            setChooseFile(false);
            void play(undefined, undefined, file);
          }}
        />
      )}
      {netplay && entry && (
        <NetplayDialog
          title={game.title}
          platformId={entry.item.platformId}
          sha256={playedSha256(entry.item)}
          variant={entry.item.activeVariant?.name}
          notify={notify}
          onClose={() => setNetplay(false)}
          onStart={(session) => {
            setNetplay(false);
            void play(undefined, session);
          }}
        />
      )}
      {remove && entry && (
        <RemoveGameDialog
          entry={entry}
          onClose={() => setRemove(false)}
          onRemoved={() => {
            notify(t("{title} foi removido.", { title: game.title }));
            onBack();
          }}
        />
      )}
    </div>
  );
}
