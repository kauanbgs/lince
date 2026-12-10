// With ?owned, the game page fixture behaves as if it ran in the desktop app
// with the game in the library and a RetroAchievements account: a stand-in
// for Tauri answers the few commands the page asks. Fictional data only.
(() => {
  if (!new URLSearchParams(location.search).has("owned")) return;
  const badge = (hue, locked) =>
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(${hue} ${locked ? 0 : 55}% ${locked ? 22 : 38}%)"/><circle cx="32" cy="32" r="16" fill="hsl(${hue} ${locked ? 0 : 70}% ${locked ? 40 : 62}%)"/></svg>`,
    );
  const names = [
    ["Primeira volta", "Termine uma corrida em qualquer copa.", 1],
    ["Pódio garantido", "Fique entre os três primeiros na Copa Cogumelo.", 5],
    ["Casco certeiro", "Acerte três adversários com cascos numa corrida.", 5],
    ["Sem tropeços", "Vença uma corrida sem cair da pista.", 10],
    ["Copa Flor", "Vença a Copa Flor em 100cc.", 10],
    ["Copa Estrela", "Vença a Copa Estrela em 100cc.", 10],
    ["Contra o relógio", "Bata o tempo de referência em qualquer pista.", 10],
    ["Moedas no bolso", "Termine uma corrida com dez moedas.", 5],
    ["Batalha vencida", "Vença uma batalha contra outro jogador.", 5],
    ["Copa Especial", "Vença a Copa Especial em 150cc.", 25],
    ["Ouro em tudo", "Ganhe troféus de ouro em todas as copas em 150cc.", 50],
    ["Mestre das curvas", "Vença uma copa sem usar itens.", 25],
  ];
  const achievements = names.map(([title, description, points], i) => ({
    id: i + 1,
    title,
    description,
    points,
    badgeUrl: badge(20 + i * 27, false),
    lockedBadgeUrl: badge(20 + i * 27, true),
    rarity: Math.max(2, 80 - i * 7),
    rarityHardcore: Math.max(1, 60 - i * 6),
    kind: i === 10 ? "win_condition" : i === 4 ? "progression" : "",
    unlocked: i < 7,
    unlockedHardcore: i < 3,
  }));
  const answers = {
    game_achievements: {
      state: "ready",
      gameId: 1,
      title: "Super Mario Kart",
      iconUrl: badge(0, false),
      hardcore: false,
      achievements,
    },
    achievements_account: {
      username: "Jogador",
      avatarUrl: badge(200, false),
      score: 1250,
      softcoreScore: 320,
    },
    file_exists: true,
    list_save_states: [],
    list_game_screenshots: [],
    emulators: [
      {
        id: "openretro-retroarch",
        name: "Lince Runtime",
        executablePath: "C:/Lince/runtime.exe",
        supportedPlatforms: ["snes"],
        defaultPlatforms: ["snes"],
      },
    ],
    game_captures: [],
    save_states: [],
    launch_files: [],
    runtime_bios_status: { ok: true, missing: [] },
  };
  let callback = 0;
  window.__TAURI_INTERNALS__ = {
    invoke: async (command) =>
      command in answers ? structuredClone(answers[command]) : null,
    transformCallback: () => ++callback,
    unregisterCallback: () => {},
    convertFileSrc: (path) => path,
    metadata: { currentWindow: { label: "main" } },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
})();
