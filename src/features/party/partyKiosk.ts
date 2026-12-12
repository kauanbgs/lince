// Kiosk mode: the PC serves one of the host's games to anyone on the Lince
// Arcade, one visitor at a time. The host picks the game; the room's server
// keeps the line and each turn's time; the app opens the game when a turn
// starts and closes it when the turn ends.

export interface KioskGame {
  /** The library item's id, which `bridge.launch` opens. */
  id: string;
  title: string;
  /** The game's box art and backdrop, shown on the arcade. */
  cover?: string;
  background?: string;
}
export interface KioskSetup {
  name: string;
  minutes: number;
  games: KioskGame[];
}
export const KIOSK_MINUTES = [10, 15, 20, 30, 45, 60];
/** A kiosk serves one game, the one its host picked. */
export const KIOSK_GAMES_MAX = 1;
/** Artwork the arcade shows: only the catalogs' image hosts (worker.mjs). */
export const KIOSK_ART =
  /^https:\/\/images\.(?:launchbox-app\.com|igdb\.com)\/[A-Za-z0-9_./-]{1,200}$/;
/** A turn with no button pressed for this long is handed to the next in line. */
export const KIOSK_IDLE_MS = 3 * 60 * 1000;
/** The room server accepts only these ids. */
export const KIOSK_GAME_ID = /^[A-Za-z0-9_.:-]{1,80}$/;
const STORAGE_KEY = "lince-kiosk-setup";

/** Why the setup cannot open a kiosk, or null when it can. */
export function kioskSetupError(setup: KioskSetup): string | null {
  const name = setup.name.trim();
  if (!name) return "Dê um nome ao quiosque.";
  if ([...name].length > 40) return "Use um nome de até 40 caracteres.";
  if (!KIOSK_MINUTES.includes(setup.minutes))
    return "Escolha a duração de cada vez.";
  if (!setup.games.length) return "Escolha o jogo do quiosque.";
  if (setup.games.length > KIOSK_GAMES_MAX)
    return "Um quiosque serve um jogo só.";
  if (setup.games.some((game) => !KIOSK_GAME_ID.test(game.id)))
    return "Um dos jogos não pode ser servido pelo quiosque.";
  return null;
}

/** The setup as the room server expects it. */
export function kioskMessage(setup: KioskSetup) {
  return {
    name: setup.name.trim(),
    minutes: setup.minutes,
    games: setup.games.map((game) => ({
      id: game.id,
      title: game.title.trim().slice(0, 80) || game.id,
      ...(game.cover && KIOSK_ART.test(game.cover)
        ? { cover: game.cover }
        : {}),
      ...(game.background && KIOSK_ART.test(game.background)
        ? { background: game.background }
        : {}),
    })),
  };
}

export function loadKioskSetup(): KioskSetup | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (
      !saved ||
      typeof saved.name !== "string" ||
      !Number.isInteger(saved.minutes) ||
      !Array.isArray(saved.games)
    )
      return null;
    return {
      name: saved.name,
      minutes: saved.minutes,
      // Kiosks once served several games; the first one stays.
      games: saved.games
        .filter(
          (game: unknown): game is KioskGame =>
            !!game &&
            typeof (game as KioskGame).id === "string" &&
            typeof (game as KioskGame).title === "string",
        )
        .slice(0, KIOSK_GAMES_MAX),
    };
  } catch {
    return null;
  }
}
export function saveKioskSetup(setup: KioskSetup) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setup));
  } catch {
    /* The setup is only a convenience for next time. */
  }
}

export interface KioskRuntime {
  /** The running game's id, or null. */
  running(): Promise<string | null>;
  /** Asks the running game to close. */
  quit(): Promise<unknown>;
  /** Starts the game. Lince settles this only when the game closes again. */
  launch(id: string): Promise<unknown>;
  sleep?(ms: number): Promise<void>;
}
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Closes whatever game is running and waits until it has closed. */
export async function closeKioskGame(
  runtime: KioskRuntime,
  timeoutMs = 15000,
): Promise<void> {
  if (!(await runtime.running())) return;
  await runtime.quit();
  const sleep = runtime.sleep ?? wait;
  for (let waited = 0; waited < timeoutMs; waited += 250) {
    if (!(await runtime.running())) return;
    await sleep(250);
  }
  throw new Error("O jogo anterior não fechou. Tente de novo em instantes.");
}

/** Opens `id`, closing first any other game; the same game keeps running.
 * Resolves once the game runs, not when it ends. */
export async function switchKioskGame(
  runtime: KioskRuntime,
  id: string,
  timeoutMs = 60000,
): Promise<"opened" | "already"> {
  if ((await runtime.running()) === id) return "already";
  await closeKioskGame(runtime);
  const sleep = runtime.sleep ?? wait;
  let settled = false,
    failure: unknown;
  // Launching settles only when the game closes, so it is watched, not awaited.
  void runtime.launch(id).then(
    () => {
      settled = true;
    },
    (cause) => {
      settled = true;
      failure = cause;
    },
  );
  for (let waited = 0; waited < timeoutMs; waited += 250) {
    if ((await runtime.running()) === id) return "opened";
    if (settled)
      throw failure instanceof Error
        ? failure
        : new Error(
            failure ? String(failure) : "O jogo fechou logo depois de abrir.",
          );
    await sleep(250);
  }
  throw new Error("O jogo demorou demais para abrir.");
}
