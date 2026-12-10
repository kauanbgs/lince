// Shows the unlock notice over a stand-in game, with mocked Tauri events.
const listeners = new Map<string, (event: { payload: unknown }) => void>();
let callback = 0;
const callbacks = new Map<number, (event: unknown) => void>();
(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {
  transformCallback: (fn: (event: unknown) => void) => {
    callbacks.set(++callback, fn);
    return callback;
  },
  unregisterCallback: () => {},
  invoke: async (command: string, args: Record<string, unknown>) => {
    if (command === "plugin:event|listen") {
      const handler = callbacks.get(args.handler as number)!;
      listeners.set(args.event as string, (event) => handler(event));
      return args.handler;
    }
    if (command === "game_achievements")
      return {
        state: "ready",
        gameId: 1,
        title: "Jogo",
        iconUrl: "",
        hardcore: false,
        achievements: [
          {
            id: 7,
            title: "Guardião da Ilha do Destino",
            description: "Derrote o Darkside na Ilha do Destino sem usar itens de cura.",
            points: 10,
            badgeUrl: "https://media.retroachievements.org/Badge/250336.png",
            lockedBadgeUrl: "",
            rarity: 40,
            rarityHardcore: 20,
            kind: "progression",
            unlocked: true,
            unlockedHardcore: false,
          },
        ],
      };
    return null;
  },
};
(window as unknown as Record<string, unknown>).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
  unregisterListener: () => {},
};
(window as unknown as Record<string, unknown>).__LINCE_ACHIEVEMENT_NOTICE__ = true;
(window as unknown as Record<string, unknown>).fire = (id = 7, points = 10) =>
  listeners.get("achievement-notice")?.({
    payload: { libraryItemId: "game", achievementId: id, points, hardcore: false },
  });
await import("../../src/main");
