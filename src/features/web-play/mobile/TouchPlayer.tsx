// The player on a phone: the controller, the pause menu and the automatic
// save that lets a game continue where it stopped.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FastForward,
  FolderDown,
  LogOut,
  Maximize,
  Menu,
  Play,
  RotateCcw,
  Save,
  Vibrate,
  Volume2,
  VolumeX,
} from "lucide-react";
import { t } from "../../../i18n";
import type { LibraryGame } from "../../../types";
import { formatRelative } from "../../../utils/format";
import { getState, saveState, type StateSlot } from "../romStore";
import { EXPERIMENTAL_PLATFORMS } from "../webSources";
import { useBack } from "./back";
import { useStylus } from "./stylus";
import {
  readPadSettings,
  savePadSettings,
  TouchPad,
  type PadSettings,
} from "./TouchPad";
import "./TouchPlayer.css";

/** The part of EmulatorJS this player uses. */
export interface EmulatorHandle {
  started: boolean;
  volume: number;
  muted: boolean;
  pause: () => void;
  play: () => void;
  setVolume: (volume: number) => void;
  gameManager: {
    simulateInput: (player: number, input: number, value: number) => void;
    getState: () => Uint8Array;
    loadState: (state: Uint8Array) => void;
    screenshot: () => Promise<Uint8Array>;
    restart: () => void;
    toggleFastForward: (active: number) => void;
    saveSaveFiles: () => void;
  };
}

/** The heavier consoles stop for a moment while they save. */
const autosaveEvery = (platformId: string) =>
  EXPERIMENTAL_PLATFORMS.includes(platformId) ? 60_000 : 20_000;

export function TouchPlayer({
  entry,
  emulator,
  fresh,
  onLeave,
}: {
  entry: LibraryGame;
  /** Undefined until the game is running. */
  emulator?: EmulatorHandle;
  fresh: boolean;
  onLeave: () => void;
}) {
  const id = entry.item.id;
  const { platformId } = entry.game;
  const [menu, setMenu] = useState(false);
  const [note, setNote] = useState("");
  const [fast, setFast] = useState(false);
  const [silent, setSilent] = useState(false);
  const [manual, setManual] = useState<string>();
  const [settings, setSettings] = useState(readPadSettings);
  /** The game is where the player left it: only then may it be saved over. */
  const [ready, setReady] = useState(false);
  const shot = useRef<Uint8Array>(undefined);

  const store = useCallback(
    async (slot: StateSlot) => {
      if (!emulator) return;
      const state = emulator.gameManager.getState();
      await saveState(id, slot, state, shot.current);
    },
    [emulator, id],
  );
  /** A picture of the game for "Continuar". It needs the game running. */
  const takeShot = useCallback(async () => {
    const taken = await Promise.race([
      emulator?.gameManager.screenshot().catch(() => undefined),
      new Promise<undefined>((resolve) => setTimeout(resolve, 600)),
    ]);
    if (taken) shot.current = taken;
  }, [emulator]);

  useStylus(ready && platformId === "nds");

  // Back to where the game stopped.
  useEffect(() => {
    if (!emulator) return;
    setSilent(emulator.muted);
    let gone = false;
    void (async () => {
      const [auto, kept] = await Promise.all([
        fresh ? undefined : getState(id, "auto").catch(() => undefined),
        getState(id, "manual").catch(() => undefined),
      ]);
      if (gone) return;
      setManual(kept?.savedAt);
      if (auto) {
        // The core takes a few frames before it accepts a state.
        await new Promise((resolve) => setTimeout(resolve, 400));
        if (gone) return;
        shot.current = auto.shot;
        emulator.gameManager.loadState(auto.state);
        setNote(t("Continuando de onde você parou"));
      }
      setReady(true);
    })();
    return () => {
      gone = true;
    };
  }, [emulator, fresh, id]);

  useEffect(() => {
    if (!ready) return;
    const save = () => void store("auto").catch(() => undefined);
    const timer = setInterval(
      () => !document.hidden && save(),
      autosaveEvery(platformId),
    );
    // iOS may close a hidden tab without telling the page again.
    const hide = () => document.hidden && save();
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [platformId, ready, store]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(""), 2600);
    return () => clearTimeout(timer);
  }, [note]);

  const openMenu = useCallback(async () => {
    setMenu(true);
    if (!ready || !emulator) return;
    await takeShot();
    emulator.pause();
    await store("auto").catch(() => undefined);
  }, [emulator, ready, store, takeShot]);
  const closeMenu = useCallback(() => {
    setMenu(false);
    emulator?.play();
  }, [emulator]);
  // "Back" pauses; leaving is a choice in the menu.
  useBack(true, () => {
    void openMenu();
    return true;
  });
  useBack(menu, closeMenu);

  const change = (next: Partial<PadSettings>) =>
    setSettings((now) => {
      const settings = { ...now, ...next };
      savePadSettings(settings);
      return settings;
    });
  const saveNow = async () => {
    try {
      await store("manual");
      setManual(new Date().toISOString());
      closeMenu();
      setNote(t("Jogo salvo"));
    } catch {
      setNote(t("Não deu para salvar. O celular pode estar sem espaço."));
    }
  };
  const loadSaved = async () => {
    const saved = await getState(id, "manual").catch(() => undefined);
    if (!saved || !emulator) return;
    closeMenu();
    emulator.gameManager.loadState(saved.state);
    setNote(t("Jogo carregado"));
  };
  const leave = async () => {
    if (ready) await store("auto").catch(() => undefined);
    emulator?.gameManager.saveSaveFiles();
    onLeave();
  };
  const fullscreen = document.fullscreenEnabled;

  return (
    <div className="touch-player">
      <button
        className="touch-menu-button"
        aria-label={t("Pausar e abrir o menu")}
        onClick={() => void openMenu()}
      >
        <Menu size={20} />
      </button>
      {note && (
        <p className="touch-note" role="status">
          {note}
        </p>
      )}
      <TouchPad
        platformId={platformId}
        settings={settings}
        onInput={(input, value) =>
          emulator?.gameManager.simulateInput(0, input, value)
        }
      />
      {menu && (
        <div className="touch-menu-layer" onClick={closeMenu}>
          <div
            className="touch-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t("Jogo pausado")}
            onClick={(event) => event.stopPropagation()}
          >
            <h2>{entry.game.title}</h2>
            <button className="touch-resume" onClick={closeMenu}>
              <Play size={18} fill="currentColor" /> {t("Voltar ao jogo")}
            </button>
            <div className="touch-menu-pair">
              <button disabled={!ready} onClick={() => void saveNow()}>
                <Save size={18} /> {t("Salvar")}
                <small>{t("Guarda este ponto")}</small>
              </button>
              <button
                disabled={!ready || !manual}
                onClick={() => void loadSaved()}
              >
                <FolderDown size={18} /> {t("Carregar")}
                <small>
                  {manual
                    ? formatRelative(new Date(manual))
                    : t("Nada salvo ainda")}
                </small>
              </button>
            </div>
            <div className="touch-menu-row">
              <button
                aria-pressed={!silent}
                disabled={!emulator}
                onClick={() => {
                  emulator?.setVolume(silent ? emulator.volume || 0.5 : 0);
                  setSilent(!silent);
                }}
              >
                {silent ? <VolumeX size={18} /> : <Volume2 size={18} />}
                {t("Som")}
              </button>
              <button
                aria-pressed={fast}
                disabled={!emulator}
                onClick={() => {
                  emulator?.gameManager.toggleFastForward(fast ? 0 : 1);
                  setFast(!fast);
                }}
              >
                <FastForward size={18} /> {t("Acelerar")}
              </button>
              {"vibrate" in navigator && (
                <button
                  aria-pressed={settings.vibrate}
                  onClick={() => change({ vibrate: !settings.vibrate })}
                >
                  <Vibrate size={18} /> {t("Vibrar")}
                </button>
              )}
              {fullscreen && (
                <button
                  onClick={() => {
                    void (
                      document.fullscreenElement
                        ? document.exitFullscreen()
                        : document.documentElement.requestFullscreen()
                    ).catch(() => undefined);
                  }}
                >
                  <Maximize size={18} /> {t("Tela cheia")}
                </button>
              )}
            </div>
            <label className="touch-menu-slider">
              {t("Tamanho dos botões")}
              <input
                type="range"
                min={0.8}
                max={1.2}
                step={0.05}
                value={settings.size}
                onChange={(e) => change({ size: Number(e.target.value) })}
              />
            </label>
            <label className="touch-menu-slider landscape-only">
              {t("Opacidade dos botões")}
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={settings.opacity}
                onChange={(e) => change({ opacity: Number(e.target.value) })}
              />
            </label>
            <div className="touch-menu-pair end">
              <button
                disabled={!ready}
                onClick={() => {
                  closeMenu();
                  emulator?.gameManager.restart();
                }}
              >
                <RotateCcw size={18} /> {t("Reiniciar jogo")}
              </button>
              <button onClick={() => void leave()}>
                <LogOut size={18} /> {t("Sair do jogo")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
