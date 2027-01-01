// Lince on a phone's browser: find a game, download it, play it. Wider
// screens keep the desktop layout (App.tsx); this replaces it on phones.
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ChevronRight,
  FileUp,
  Gamepad2,
  Globe,
  Home,
  Library,
  Link2,
  Play,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { BrandMark } from "../../../components/Brand";
import { platformById } from "../../../db/platforms";
import { adoptLanguage, language, languages, t } from "../../../i18n";
import { bridge } from "../../../services/bridge";
import type { GameMetadata, LibraryGame } from "../../../types";
import { formatBytes, formatRelative } from "../../../utils/format";
import { failed } from "../../../utils/notice";
import { isOnDevice } from "../library";
import { forgetGame } from "../magnets";
import { getState, listSources } from "../romStore";
import { SHOWCASE } from "../showcaseGames";
import { MOBILE_PLATFORMS, type SourceGame } from "../webSources";
import { useBack } from "./back";
import {
  entryTile,
  inPhoneLibrary,
  ownedEntry,
  phoneGames,
  searchTiles,
  sourceTiles,
  type Tile,
} from "./catalog";
import { Cover } from "./Cover";
import {
  addOwnFiles,
  addSourceFile,
  downloadListGame,
  downloadSourceGame,
  pickFiles,
} from "./files";
import { GameSheet } from "./GameSheet";
import { Sources } from "./Sources";
import { useTransfers, type Transfer } from "./useTransfers";
import "./MobilePlay.css";

type Tab = "home" | "games" | "library" | "me";
const TABS = [
  { id: "home" as Tab, icon: Home, label: t("Início") },
  { id: "games" as Tab, icon: Gamepad2, label: t("Jogos") },
  { id: "library" as Tab, icon: Library, label: t("Biblioteca") },
  { id: "me" as Tab, icon: UserRound, label: t("Perfil") },
];
/** Tiles added each time the end of the list comes near. */
const PAGE = 60;

export function MobilePlay({
  library,
  isPending,
  selected,
  onSelect,
  onPlay,
  account,
  accountIcon,
  unread,
  onAccount,
  onTab,
  refresh,
  notify,
  children,
}: {
  library: LibraryGame[];
  isPending: boolean;
  selected?: GameMetadata;
  onSelect: (game?: GameMetadata) => void;
  onPlay: (entry: LibraryGame, fresh: boolean) => void;
  account: { displayName: string | null } | null;
  accountIcon: ReactNode;
  unread: ReactNode;
  onAccount: () => void;
  /** A tab was chosen: whatever covers these pages closes. */
  onTab: () => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
  /** Another page over this one, such as a friend's profile. */
  children?: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("home");
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [showSources, setShowSources] = useState(false);
  /** A source's game, which has no library entry until it is downloaded. */
  const [offered, setOffered] = useState<Tile>();
  const { transfers, start, cancel, clear } = useTransfers();
  const sources = useQuery({
    queryKey: ["web-sources"],
    queryFn: listSources,
    staleTime: Infinity,
  });

  const games = useMemo(() => phoneGames(library), [library]);
  const mine = useMemo(
    () =>
      games
        .filter(inPhoneLibrary)
        .sort((a, b) =>
          (b.item.lastPlayedAt ?? b.item.addedAt).localeCompare(
            a.item.lastPlayedAt ?? a.item.addedAt,
          ),
        ),
    [games],
  );
  const free = useMemo(
    () => games.filter((x) => x.item.id.startsWith("web:")).map(entryTile),
    [games],
  );
  const offers = useMemo(() => sourceTiles(sources.data ?? []), [sources.data]);
  const all = useMemo(() => [...free, ...offers], [free, offers]);

  const owned = (tile: Tile) => ownedEntry(tile, games);
  const open = (tile: Tile) => {
    const entry = tile.entry ?? owned(tile);
    if (entry) onSelect(entry.game);
    else setOffered(tile);
  };
  const activeEntry = selected && games.find((x) => x.game.id === selected.id);
  // A game that came in by torrent while its page was open.
  const came = offered && owned(offered);
  const current: Tile | undefined = activeEntry
    ? entryTile(activeEntry)
    : came
      ? entryTile(came)
      : offered;
  const closeGame = () => {
    onSelect(undefined);
    setOffered(undefined);
  };
  useBack(Boolean(current), closeGame);
  useBack(showSources, () => setShowSources(false));

  // Uses the whole screen, under the notch too; the CSS keeps clear of it.
  useEffect(() => {
    const viewport = document.querySelector<HTMLMetaElement>(
      'meta[name="viewport"]',
    );
    const before = viewport?.content;
    if (viewport) viewport.content = `${before}, viewport-fit=cover`;
    document.documentElement.classList.add("mobile-play");
    return () => {
      if (viewport && before) viewport.content = before;
      document.documentElement.classList.remove("mobile-play");
    };
  }, []);
  const page = current?.key ?? (showSources ? "sources" : tab);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  const arrived = async (id: string, title: string) => {
    await refresh();
    const entry = (await bridge.library()).find((x) => x.item.id === id);
    // The page that offered the game turns into its page and says it all.
    if (latestOffer.current?.title !== title && !selected)
      notify(t("{title} está na sua biblioteca.", { title }));
    return entry;
  };
  const download = async (tile: Tile, version?: SourceGame) => {
    const { entry } = tile;
    const ok = await start(tile.key, tile.title, (onProgress, signal) =>
      entry
        ? downloadListGame(entry, onProgress, signal)
        : downloadSourceGame(version!, onProgress, signal),
    );
    if (!ok) return;
    const found = await arrived(
      entry ? entry.item.id : `local:${version!.id}`,
      tile.title,
    );
    showArrival(tile, found);
  };
  /** Turns the page that offered the download into the game's own. */
  const latestOffer = useRef(offered);
  latestOffer.current = offered;
  const showArrival = (tile: Tile, entry?: LibraryGame) => {
    if (!entry || latestOffer.current?.key !== tile.key) return;
    onSelect(entry.game);
    setOffered(undefined);
  };
  const useFile = async (tile: Tile, version: SourceGame) => {
    const [file] = await pickFiles();
    if (!file) return;
    try {
      await addSourceFile(version, file, file.name);
      clear(tile.key);
      void forgetGame(version.id);
      showArrival(tile, await arrived(`local:${version.id}`, tile.title));
    } catch (e) {
      notify(failed(e));
    }
  };
  const openOwn = async () => {
    const files = await pickFiles(true);
    if (!files.length) return;
    try {
      const ids = await addOwnFiles(files);
      if (ids.length > 1) {
        await refresh();
        setTab("library");
        notify(t("{count} jogos na sua biblioteca.", { count: ids.length }));
        return;
      }
      await refresh();
      const entry = (await bridge.library()).find((x) => x.item.id === ids[0]);
      if (entry) onSelect(entry.game);
    } catch (e) {
      // Files before the one that failed are already in.
      await refresh();
      notify(failed(e));
    }
  };

  const go = (next: Tab) => {
    onTab();
    closeGame();
    setShowSources(false);
    setTab(next);
    window.scrollTo(0, 0);
  };
  const title = current
    ? ""
    : showSources
      ? t("Fontes")
      : TABS.find((x) => x.id === tab)!.label;
  const downloads = Object.entries(transfers);

  return (
    <div className="m-app">
      {children ?? (
        <>
          <header className="m-header">
            {current || showSources ? (
              <button
                className="m-icon"
                aria-label={t("Voltar")}
                onClick={() => (current ? closeGame() : setShowSources(false))}
              >
                <ArrowLeft size={22} />
              </button>
            ) : (
              tab === "home" && <BrandMark />
            )}
            <h1>
              {!current && !showSources && tab === "home" ? "Lince" : title}
            </h1>
            {!current && !showSources && tab === "home" && (
              <button
                className="m-icon"
                aria-label={t("Buscar jogos")}
                onClick={() => go("games")}
              >
                <Search size={21} />
              </button>
            )}
          </header>
          <main className="m-main">
            {current ? (
              <GameSheet
                key={current.key}
                tile={current}
                transfer={transfers[current.key]}
                onPlay={onPlay}
                onDownload={(version) => void download(current, version)}
                onCancel={() => cancel(current.key)}
                onFile={(version) => void useFile(current, version)}
                onFavorite={(entry) =>
                  void bridge
                    .favorite(entry.item.id, !entry.item.favorite)
                    .then(refresh)
                    .catch((e) => notify(failed(e)))
                }
                notify={notify}
                onRemove={(entry) =>
                  void bridge
                    .removeGame(entry.item.id)
                    .then(refresh)
                    .then(closeGame)
                    .catch((e) => notify(failed(e)))
                }
              />
            ) : showSources ? (
              <Sources
                sources={sources.data ?? []}
                onChange={() => sources.refetch()}
                notify={notify}
              />
            ) : tab === "home" ? (
              <HomeTab
                free={free}
                mine={mine}
                isPending={isPending}
                hasSources={offers.length > 0}
                onOpen={open}
                onPlay={onPlay}
                onOwn={() => void openOwn()}
                onSources={() => setShowSources(true)}
                onAll={(id) => {
                  setPlatform(id);
                  setQuery("");
                  go("games");
                }}
              />
            ) : tab === "games" ? (
              <GamesTab
                tiles={all}
                query={query}
                onQuery={setQuery}
                platform={platform}
                onPlatform={setPlatform}
                here={(tile) => {
                  const entry = tile.entry ?? owned(tile);
                  return Boolean(entry && isOnDevice(entry));
                }}
                onOpen={open}
                onSources={() => setShowSources(true)}
              />
            ) : tab === "library" ? (
              <LibraryTab
                mine={mine}
                downloads={downloads}
                onOpen={open}
                onOwn={() => void openOwn()}
                onGames={() => go("games")}
              />
            ) : (
              <MeTab
                account={account}
                accountIcon={accountIcon}
                unread={unread}
                sources={sources.data?.length ?? 0}
                onAccount={onAccount}
                onSources={() => setShowSources(true)}
                onOwn={() => void openOwn()}
                notify={notify}
              />
            )}
          </main>
        </>
      )}
      <nav className="m-tabs" aria-label={t("Navegação")}>
        {TABS.map((x) => (
          <button
            key={x.id}
            aria-current={tab === x.id ? "page" : undefined}
            onClick={() => go(x.id)}
          >
            <x.icon size={22} strokeWidth={tab === x.id ? 2.2 : 1.8} />
            {x.label}
            {x.id === "library" &&
              downloads.some(([, x]) => x.state === "downloading") && (
                <i aria-label={t("Baixando…")} />
              )}
            {x.id === "me" && unread}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Tiles({
  tiles,
  onOpen,
  here,
}: {
  tiles: Tile[];
  onOpen: (tile: Tile) => void;
  here?: (tile: Tile) => boolean;
}) {
  return (
    <>
      {tiles.map((tile) => (
        <button key={tile.key} className="m-tile" onClick={() => onOpen(tile)}>
          <Cover tile={tile} />
          <strong>{tile.title}</strong>
          <small>
            {platformById(tile.platformId)?.shortName}
            {here?.(tile) && `, ${t("baixado")}`}
          </small>
        </button>
      ))}
    </>
  );
}

function HomeTab({
  free,
  mine,
  isPending,
  hasSources,
  onOpen,
  onPlay,
  onOwn,
  onSources,
  onAll,
}: {
  free: Tile[];
  mine: LibraryGame[];
  isPending: boolean;
  hasSources: boolean;
  onOpen: (tile: Tile) => void;
  onPlay: (entry: LibraryGame, fresh: boolean) => void;
  onOwn: () => void;
  onSources: () => void;
  onAll: (platform: string) => void;
}) {
  const last = mine.find((x) => x.item.lastPlayedAt);
  const rows = MOBILE_PLATFORMS.map((id) => ({
    id,
    tiles: free.filter((x) => x.platformId === id),
  }))
    .filter((row) => row.tiles.length > 2)
    .sort((a, b) => b.tiles.length - a.tiles.length);
  const puzzles = free.filter((x) => /puzzle/i.test(x.entry?.game.genre ?? ""));
  return (
    <div className="m-page m-home">
      {last ? (
        <Continue entry={last} onPlay={onPlay} />
      ) : (
        <Featured free={free} onPlay={onPlay} isPending={isPending} />
      )}
      <div className="m-doors">
        <button onClick={onOwn}>
          <FileUp size={21} />
          <span>
            <strong>{t("Abrir jogo do celular")}</strong>
            <small>{t("Um arquivo que você já tem")}</small>
          </span>
          <ChevronRight size={18} />
        </button>
        <button onClick={hasSources ? () => onAll("all") : onSources}>
          <Link2 size={21} />
          <span>
            <strong>
              {hasSources ? t("Jogos das suas fontes") : t("Adicionar fonte")}
            </strong>
            <small>
              {hasSources
                ? t("Baixe para a biblioteca")
                : t("Baixe jogos direto para a biblioteca")}
            </small>
          </span>
          <ChevronRight size={18} />
        </button>
      </div>
      {mine.length > 1 && (
        <Row title={t("Sua biblioteca")}>
          <Tiles tiles={mine.slice(0, 12).map(entryTile)} onOpen={onOpen} />
        </Row>
      )}
      {puzzles.length > 2 && (
        <Row title={t("Quebra-cabeças")}>
          <Tiles tiles={puzzles.slice(0, 12)} onOpen={onOpen} />
        </Row>
      )}
      {rows.map((row) => (
        <Row
          key={row.id}
          title={platformById(row.id)?.name ?? row.id}
          onAll={() => onAll(row.id)}
        >
          <Tiles tiles={row.tiles.slice(0, 12)} onOpen={onOpen} />
        </Row>
      ))}
    </div>
  );
}

function Row({
  title,
  onAll,
  children,
}: {
  title: string;
  onAll?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="m-row">
      <h2>
        {title}
        {onAll && (
          <button onClick={onAll} aria-label={`${t("Ver tudo")}: ${title}`}>
            {t("Ver tudo")}
          </button>
        )}
      </h2>
      <div className="m-row-scroll">{children}</div>
    </section>
  );
}

/** Where the last game stopped, with the picture of that moment. */
function Continue({
  entry,
  onPlay,
}: {
  entry: LibraryGame;
  onPlay: (entry: LibraryGame, fresh: boolean) => void;
}) {
  const { data: stopped } = useQuery({
    queryKey: ["web-state", entry.item.id],
    queryFn: async () => (await getState(entry.item.id, "auto")) ?? null,
    staleTime: 0,
  });
  const [shot, setShot] = useState<string>();
  useEffect(() => {
    if (!stopped?.shot) return setShot(undefined);
    const url = URL.createObjectURL(
      new Blob([stopped.shot as BlobPart], { type: "image/png" }),
    );
    setShot(url);
    return () => URL.revokeObjectURL(url);
  }, [stopped]);
  return (
    <button className="m-hero" onClick={() => onPlay(entry, false)}>
      {shot ? (
        <img src={shot} alt="" />
      ) : (
        <Cover tile={entryTile(entry)} eager />
      )}
      <span className="m-hero-text">
        <strong>{entry.game.title}</strong>
        <small>
          {stopped
            ? t("Você parou {when}", {
                when: formatRelative(new Date(stopped.savedAt)),
              })
            : platformById(entry.game.platformId)?.name}
        </small>
      </span>
      <span className="m-button primary">
        <Play size={18} fill="currentColor" />{" "}
        {stopped ? t("Continuar") : t("Jogar")}
      </span>
    </button>
  );
}

/** The first visit: a real game moving, and one tap to be in it. */
function Featured({
  free,
  onPlay,
  isPending,
}: {
  free: Tile[];
  onPlay: (entry: LibraryGame, fresh: boolean) => void;
  isPending: boolean;
}) {
  const clips = useMemo(
    () =>
      SHOWCASE.map((id) => free.find((x) => x.key === `web:${id}`)).filter(
        (x): x is Tile => Boolean(x),
      ),
    [free],
  );
  const [index, setIndex] = useState(0);
  const [still] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const tile = clips[index % Math.max(clips.length, 1)] ?? free[0];
  if (!tile?.entry)
    return (
      <div className="m-hero empty">{isPending && t("Carregando jogos…")}</div>
    );
  const clip = `${import.meta.env.BASE_URL}play/showcase/${tile.key.replace(/^web:/, "")}`;
  return (
    <button className="m-hero" onClick={() => onPlay(tile.entry!, false)}>
      {!clips.length ? (
        <Cover tile={tile} eager />
      ) : still ? (
        <img src={`${clip}.webp`} alt="" />
      ) : (
        <video
          key={tile.key}
          src={`${clip}.mp4`}
          poster={`${clip}.webp`}
          autoPlay
          muted
          playsInline
          disablePictureInPicture
          aria-hidden="true"
          onEnded={() => setIndex((i) => (i + 1) % clips.length)}
        />
      )}
      <span className="m-hero-text">
        <strong>{tile.title}</strong>
        <small>{t("Grátis, sem conta e sem baixar nada")}</small>
      </span>
      <span className="m-button primary">
        <Play size={18} fill="currentColor" /> {t("Jogar agora")}
      </span>
    </button>
  );
}

function GamesTab({
  tiles,
  query,
  onQuery,
  platform,
  onPlatform,
  here,
  onOpen,
  onSources,
}: {
  tiles: Tile[];
  query: string;
  onQuery: (query: string) => void;
  platform: string;
  onPlatform: (platform: string) => void;
  here: (tile: Tile) => boolean;
  onOpen: (tile: Tile) => void;
  onSources: () => void;
}) {
  const typed = useDeferredValue(query);
  const consoles = useMemo(() => {
    const found = new Set(tiles.map((x) => x.platformId));
    return MOBILE_PLATFORMS.filter((id) => found.has(id));
  }, [tiles]);
  const chosen = consoles.includes(platform) ? platform : "all";
  const results = useMemo(
    () =>
      searchTiles(
        chosen === "all" ? tiles : tiles.filter((x) => x.platformId === chosen),
        typed,
      ),
    [tiles, typed, chosen],
  );
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    setShown(PAGE);
  }, [results]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!end.current || shown >= results.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setShown((n) => n + PAGE),
      { rootMargin: "800px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [shown, results.length]);
  return (
    <div className="m-page">
      <div className="m-search">
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          enterKeyHint="search"
          autoCorrect="off"
          aria-label={t("Buscar jogos")}
          placeholder={t("Buscar jogos")}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        {query && (
          <button
            className="m-icon"
            aria-label={t("Limpar busca")}
            onClick={() => onQuery("")}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <div className="m-chips" role="group" aria-label={t("Consoles")}>
        {["all", ...consoles].map((id) => (
          <button
            key={id}
            aria-pressed={chosen === id}
            onClick={() => onPlatform(id)}
          >
            {id === "all" ? t("Todos") : platformById(id)?.shortName}
          </button>
        ))}
      </div>
      <div className="m-grid">
        <Tiles tiles={results.slice(0, shown)} onOpen={onOpen} here={here} />
      </div>
      <div ref={end} />
      {!results.length && (
        <div className="m-empty">
          <h2>{t("Nada com esse nome")}</h2>
          <p>
            {t(
              "Só aparecem jogos que rodam no navegador. Uma fonte traz mais.",
            )}
          </p>
          <button className="m-button" onClick={onSources}>
            {t("Ver fontes")}
          </button>
        </div>
      )}
    </div>
  );
}

function LibraryTab({
  mine,
  downloads,
  onOpen,
  onOwn,
  onGames,
}: {
  mine: LibraryGame[];
  downloads: [string, Transfer][];
  onOpen: (tile: Tile) => void;
  onOwn: () => void;
  onGames: () => void;
}) {
  const [favorites, setFavorites] = useState(false);
  const shown = favorites ? mine.filter((x) => x.item.favorite) : mine;
  return (
    <div className="m-page">
      {downloads.map(([key, transfer]) => (
        <div className="m-transfer" key={key}>
          <span>
            {transfer.state === "downloading"
              ? t("Baixando {title}", { title: transfer.title })
              : t("{title} não terminou de baixar", { title: transfer.title })}
          </span>
          {transfer.state === "downloading" && (
            <progress value={transfer.progress} max={1} />
          )}
        </div>
      ))}
      {mine.length > 0 ? (
        <>
          <div className="m-chips">
            <button
              aria-pressed={!favorites}
              onClick={() => setFavorites(false)}
            >
              {t("Todos")}
            </button>
            <button aria-pressed={favorites} onClick={() => setFavorites(true)}>
              {t("Favoritos")}
            </button>
            <button className="end" onClick={onOwn}>
              <FileUp size={16} /> {t("Abrir arquivo")}
            </button>
          </div>
          <div className="m-grid">
            <Tiles tiles={shown.map(entryTile)} onOpen={onOpen} />
          </div>
          {!shown.length && (
            <p className="m-quiet">
              {t("Toque no coração de um jogo para ele aparecer aqui.")}
            </p>
          )}
        </>
      ) : (
        <div className="m-empty">
          <h2>{t("Sua biblioteca começa aqui")}</h2>
          <p>{t("Os jogos que você jogar ou baixar ficam nesta tela.")}</p>
          <button className="m-button primary" onClick={onGames}>
            {t("Ver jogos")}
          </button>
          <button className="m-button" onClick={onOwn}>
            <FileUp size={18} /> {t("Abrir jogo do celular")}
          </button>
        </div>
      )}
    </div>
  );
}

function MeTab({
  account,
  accountIcon,
  unread,
  sources,
  onAccount,
  onSources,
  onOwn,
  notify,
}: {
  account: { displayName: string | null } | null;
  accountIcon: ReactNode;
  unread: ReactNode;
  sources: number;
  onAccount: () => void;
  onSources: () => void;
  onOwn: () => void;
  notify: (message: string) => void;
}) {
  const [used, setUsed] = useState<number>();
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then((x) => setUsed(x.usage))
      .catch(() => undefined);
  }, []);
  const setLanguage = async (next: string) => {
    try {
      const interfaceLanguage = next as typeof language;
      await bridge.saveSettings({
        ...(await bridge.settings()),
        interfaceLanguage,
      });
      adoptLanguage(interfaceLanguage);
    } catch (e) {
      notify(failed(e));
    }
  };
  return (
    <div className="m-page">
      <button className="m-account" onClick={onAccount}>
        {accountIcon}
        <span>
          <strong>{account?.displayName ?? t("Entrar ou criar conta")}</strong>
          <small>
            {account
              ? t("Amigos, mensagens e perfil")
              : t("Para ter amigos e mensagens. Jogar não precisa de conta.")}
          </small>
        </span>
        {unread}
        <ChevronRight size={18} />
      </button>
      <div className="m-doors">
        <button onClick={onSources}>
          <Link2 size={21} />
          <span>
            <strong>{t("Fontes")}</strong>
            <small>
              {sources
                ? t("{count} adicionadas", { count: sources })
                : t("Nenhuma ainda")}
            </small>
          </span>
          <ChevronRight size={18} />
        </button>
        <button onClick={onOwn}>
          <FileUp size={21} />
          <span>
            <strong>{t("Abrir jogo do celular")}</strong>
            <small>{t("NES, SNES, GBA, PlayStation, DS, N64 e mais")}</small>
          </span>
          <ChevronRight size={18} />
        </button>
        <label>
          <Globe size={21} />
          <span>
            <strong>{t("Idioma")}</strong>
          </span>
          <select
            aria-label={t("Idioma da interface")}
            value={language}
            onChange={(e) => void setLanguage(e.target.value)}
          >
            {languages.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="m-quiet">
        {t(
          "Jogos e progresso ficam só neste navegador. Limpar os dados do site apaga tudo, e o Safari pode fazer isso se você passar uns dias sem abrir o Lince.",
        )}
        {used ? ` ${t("Em uso: {size}.", { size: formatBytes(used) })}` : ""}
      </p>
    </div>
  );
}
