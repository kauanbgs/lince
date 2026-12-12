import type { Language } from "../../../shared/languages";

/** How a console's games start on Lince, beyond adding the files. */
export type Setup =
  /** The built-in emulator needs nothing else. */
  | "none"
  /** The player adds the BIOS from their own console once (PS2). */
  | "bios"
  /** RPCS3 installs itself and fetches Sony's official firmware (PS3). */
  | "firmware"
  /** The player's own emulator, found next to their games (Switch). */
  | "own-emulator";

export interface Console {
  /** The page's folder: /<slug>/, /pt/<slug>/, /es/<slug>/. */
  slug: string;
  /** The name people search for, as written in each language. */
  name: Record<Language, string>;
  /** The short name used in titles, such as PS2. */
  short: string;
  maker: string;
  year: number;
  /** The emulator Lince runs it with; the facts come from the app's launcher. */
  emulator: string;
  formats: string[];
  setup: Setup;
  /** RetroAchievements work in its games through the built-in emulator. */
  achievements: boolean;
  /** Needs a strong PC rather than any PC. */
  demanding: boolean;
  /** A few well-known games, to say what people come to play. */
  games: string[];
  /** One paragraph only this console's page has. */
  intro: Record<Language, string>;
}

const same = (name: string): Record<Language, string> => ({
  en: name,
  "pt-BR": name,
  es: name,
});

export const consoles: Console[] = [
  {
    slug: "ps2",
    name: same("PlayStation 2"),
    short: "PS2",
    maker: "Sony",
    year: 2000,
    emulator: "PCSX2",
    formats: ["iso", "chd"],
    setup: "bios",
    achievements: true,
    demanding: true,
    games: ["God of War II", "Shadow of the Colossus", "Gran Turismo 4", "Pro Evolution Soccer"],
    intro: {
      en: "The PlayStation 2 is the best-selling console ever made, and most of its library still holds up. Lince plays PS2 games with PCSX2, the most complete PS2 emulator, already tuned to render sharper than the original console.",
      "pt-BR": "O PlayStation 2 é o console mais vendido da história, e a maior parte da biblioteca dele continua ótima. O Lince roda jogos de PS2 com o PCSX2, o emulador de PS2 mais completo, já ajustado para uma imagem mais nítida que a do console original.",
      es: "La PlayStation 2 es la consola más vendida de la historia, y casi todo su catálogo sigue estando a la altura. Lince ejecuta los juegos de PS2 con PCSX2, el emulador de PS2 más completo, ya ajustado para verse más nítido que en la consola original.",
    },
  },
  {
    slug: "ps3",
    name: same("PlayStation 3"),
    short: "PS3",
    maker: "Sony",
    year: 2006,
    emulator: "RPCS3",
    formats: ["EBOOT.BIN", "iso"],
    setup: "firmware",
    achievements: false,
    demanding: true,
    games: ["The Last of Us", "Demon's Souls", "Red Dead Redemption", "Metal Gear Solid 4"],
    intro: {
      en: "PS3 emulation used to mean an afternoon of setup. On Lince, RPCS3 installs itself the first time you press Play and downloads the official PS3 firmware from Sony, so a game folder or disc image is all you bring.",
      "pt-BR": "Emular PS3 costumava custar uma tarde de configuração. No Lince, o RPCS3 se instala sozinho na primeira vez que você aperta Jogar e baixa o firmware oficial do PS3 direto da Sony. Você só traz a pasta ou a imagem do jogo.",
      es: "Emular PS3 solía costar una tarde de configuración. En Lince, RPCS3 se instala solo la primera vez que pulsas Jugar y descarga el firmware oficial de PS3 desde Sony. Solo tienes que aportar la carpeta o la imagen del juego.",
    },
  },
  {
    slug: "ps1",
    name: { en: "PlayStation (PS1)", "pt-BR": "PlayStation (PS1)", es: "PlayStation (PS1)" },
    short: "PS1",
    maker: "Sony",
    year: 1994,
    emulator: "PCSX ReARMed",
    formats: ["cue", "chd", "pbp", "bin"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Crash Bandicoot", "Final Fantasy VII", "Tekken 3", "Resident Evil 2"],
    intro: {
      en: "The first PlayStation brought 3D to the living room. Lince runs PS1 games with PCSX ReARMed, which boots them without a BIOS file and keeps up even on modest laptops.",
      "pt-BR": "O primeiro PlayStation levou o 3D para a sala de estar. O Lince roda jogos de PS1 com o PCSX ReARMed, que inicia os jogos sem arquivo de BIOS e funciona bem até em notebooks simples.",
      es: "La primera PlayStation llevó el 3D al salón. Lince ejecuta los juegos de PS1 con PCSX ReARMed, que los arranca sin archivo de BIOS y va fluido incluso en portátiles modestos.",
    },
  },
  {
    slug: "psp",
    name: same("PSP"),
    short: "PSP",
    maker: "Sony",
    year: 2004,
    emulator: "PPSSPP",
    formats: ["iso", "cso", "pbp"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["God of War: Chains of Olympus", "Monster Hunter Freedom Unite", "Daxter", "Tekken: Dark Resurrection"],
    intro: {
      en: "The PSP put console games in a pocket, and on a PC they look better than they ever did on its small screen. Lince plays them with PPSSPP, the emulator most PSP players already trust.",
      "pt-BR": "O PSP colocou jogos de console no bolso, e no PC eles ficam mais bonitos do que jamais ficaram na telinha dele. O Lince roda esses jogos com o PPSSPP, o emulador em que a maioria dos fãs de PSP já confia.",
      es: "La PSP metió juegos de consola en el bolsillo, y en un PC se ven mejor que nunca en su pequeña pantalla. Lince los ejecuta con PPSSPP, el emulador en el que ya confía la mayoría de los jugadores de PSP.",
    },
  },
  {
    slug: "snes",
    name: same("Super Nintendo"),
    short: "SNES",
    maker: "Nintendo",
    year: 1990,
    emulator: "Snes9x",
    formats: ["sfc", "smc"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Super Mario World", "Chrono Trigger", "Donkey Kong Country", "Super Metroid"],
    intro: {
      en: "The Super Nintendo is home to some of the best 2D games ever made. Lince plays them with Snes9x, accurate and light enough for any PC.",
      "pt-BR": "O Super Nintendo tem alguns dos melhores jogos 2D já feitos. O Lince roda esses jogos com o Snes9x, preciso e leve o bastante para qualquer PC.",
      es: "La Super Nintendo tiene algunos de los mejores juegos 2D de la historia. Lince los ejecuta con Snes9x, preciso y lo bastante ligero para cualquier PC.",
    },
  },
  {
    slug: "nes",
    name: { en: "NES", "pt-BR": "NES (Nintendinho)", es: "NES" },
    short: "NES",
    maker: "Nintendo",
    year: 1983,
    emulator: "Mesen",
    formats: ["nes"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Super Mario Bros. 3", "The Legend of Zelda", "Mega Man 2", "Castlevania"],
    intro: {
      en: "Where it all started for a generation of players. Lince plays NES games with Mesen, one of the most accurate NES emulators, down to the quirks of the original hardware.",
      "pt-BR": "Foi onde tudo começou para uma geração de jogadores. O Lince roda jogos de NES com o Mesen, um dos emuladores de NES mais fiéis, até nas manias do hardware original.",
      es: "Donde todo empezó para una generación de jugadores. Lince ejecuta los juegos de NES con Mesen, uno de los emuladores de NES más fieles, hasta en las manías del hardware original.",
    },
  },
  {
    slug: "n64",
    name: same("Nintendo 64"),
    short: "N64",
    maker: "Nintendo",
    year: 1996,
    emulator: "Mupen64Plus-Next",
    formats: ["z64", "n64", "v64"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Super Mario 64", "The Legend of Zelda: Ocarina of Time", "Mario Kart 64", "GoldenEye 007"],
    intro: {
      en: "The Nintendo 64 is a hard console to emulate well. Lince uses Mupen64Plus-Next and accepts every common N64 file format, so a game plays whether its file ends in .z64, .n64 or .v64.",
      "pt-BR": "O Nintendo 64 é um console difícil de emular bem. O Lince usa o Mupen64Plus-Next e aceita todos os formatos comuns de arquivo de N64, então o jogo roda seja o arquivo .z64, .n64 ou .v64.",
      es: "La Nintendo 64 es una consola difícil de emular bien. Lince usa Mupen64Plus-Next y acepta todos los formatos de archivo habituales de N64, así que el juego funciona tanto si el archivo es .z64 como .n64 o .v64.",
    },
  },
  {
    slug: "game-boy",
    name: same("Game Boy and Game Boy Color"),
    short: "Game Boy",
    maker: "Nintendo",
    year: 1989,
    emulator: "SameBoy",
    formats: ["gb", "gbc"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Pokémon Red and Blue", "Pokémon Gold and Silver", "Tetris", "The Legend of Zelda: Link's Awakening"],
    intro: {
      en: "Game Boy and Game Boy Color games share one emulator on Lince: SameBoy, known for getting the original hardware right, sound included.",
      "pt-BR": "Os jogos de Game Boy e Game Boy Color usam o mesmo emulador no Lince: o SameBoy, conhecido por reproduzir o hardware original com fidelidade, som incluído.",
      es: "Los juegos de Game Boy y Game Boy Color comparten emulador en Lince: SameBoy, conocido por reproducir fielmente el hardware original, sonido incluido.",
    },
  },
  {
    slug: "gba",
    name: same("Game Boy Advance"),
    short: "GBA",
    maker: "Nintendo",
    year: 2001,
    emulator: "mGBA",
    formats: ["gba"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Pokémon Emerald", "Metroid Fusion", "Golden Sun", "Fire Emblem"],
    intro: {
      en: "The Game Boy Advance has one of the deepest handheld libraries. Lince plays it with mGBA, fast and accurate, and you can open a Party to play with friends online.",
      "pt-BR": "O Game Boy Advance tem uma das bibliotecas mais ricas entre os portáteis. O Lince roda os jogos com o mGBA, rápido e preciso, e dá para abrir uma Party para jogar com os amigos online.",
      es: "La Game Boy Advance tiene uno de los catálogos más ricos entre las portátiles. Lince la ejecuta con mGBA, rápido y preciso, y puedes abrir una Party para jugar con tus amigos en línea.",
    },
  },
  {
    slug: "nds",
    name: same("Nintendo DS"),
    short: "DS",
    maker: "Nintendo",
    year: 2004,
    emulator: "melonDS",
    formats: ["nds"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["New Super Mario Bros.", "Pokémon HeartGold and SoulSilver", "Mario Kart DS", "Professor Layton"],
    intro: {
      en: "Two screens and a touch screen made the DS unlike anything before it. Lince plays it with melonDS, with both screens on your monitor, and your phone can be the controller, no app needed.",
      "pt-BR": "Duas telas e uma tela de toque fizeram do DS algo diferente de tudo que veio antes. O Lince roda os jogos com o melonDS, com as duas telas no monitor, e o seu celular pode virar o controle, sem instalar aplicativo.",
      es: "Dos pantallas y una pantalla táctil hicieron de la DS algo distinto a todo lo anterior. Lince la ejecuta con melonDS, con las dos pantallas en el monitor, y tu móvil puede ser el mando, sin instalar ninguna aplicación.",
    },
  },
  {
    slug: "switch",
    name: same("Nintendo Switch"),
    short: "Switch",
    maker: "Nintendo",
    year: 2017,
    emulator: "Ryujinx, Eden, Citron",
    formats: ["nsp", "xci", "nsz", "xcz"],
    setup: "own-emulator",
    achievements: false,
    demanding: true,
    games: ["The Legend of Zelda: Breath of the Wild", "Mario Kart 8 Deluxe", "Super Smash Bros. Ultimate", "Pokémon Scarlet and Violet"],
    intro: {
      en: "Lince keeps your Switch games in the same library as everything else and starts them with the Switch emulator you already use, such as Ryujinx, Eden or Citron. The game plays inside Lince's window, so Parties and the phone controller work with it too.",
      "pt-BR": "O Lince guarda os seus jogos de Switch na mesma biblioteca que o resto e abre cada um com o emulador de Switch que você já usa, como Ryujinx, Eden ou Citron. O jogo roda dentro da janela do Lince, então a Party e o controle pelo celular também funcionam.",
      es: "Lince guarda tus juegos de Switch en la misma biblioteca que todo lo demás y los abre con el emulador de Switch que ya usas, como Ryujinx, Eden o Citron. El juego se ejecuta dentro de la ventana de Lince, así que la Party y el mando con el móvil también funcionan.",
    },
  },
  {
    slug: "mega-drive",
    name: { en: "Sega Genesis (Mega Drive)", "pt-BR": "Mega Drive", es: "Mega Drive" },
    short: "Mega Drive",
    maker: "Sega",
    year: 1988,
    emulator: "Genesis Plus GX",
    formats: ["md", "gen", "bin"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Sonic the Hedgehog 2", "Streets of Rage 2", "Mortal Kombat II", "Gunstar Heroes"],
    intro: {
      en: "Sega's 16-bit console, sold as the Genesis in North America and the Mega Drive elsewhere. Lince plays its games with Genesis Plus GX, the reference emulator for Sega's 8- and 16-bit consoles.",
      "pt-BR": "O console de 16 bits da Sega, que marcou época no Brasil. O Lince roda os jogos de Mega Drive com o Genesis Plus GX, o emulador de referência para os consoles de 8 e 16 bits da Sega.",
      es: "La consola de 16 bits de Sega, conocida como Genesis en Norteamérica. Lince ejecuta sus juegos con Genesis Plus GX, el emulador de referencia para las consolas de 8 y 16 bits de Sega.",
    },
  },
  {
    slug: "master-system",
    name: same("Master System"),
    short: "Master System",
    maker: "Sega",
    year: 1985,
    emulator: "Genesis Plus GX",
    formats: ["sms"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Alex Kidd in Miracle World", "Sonic the Hedgehog", "Wonder Boy III", "Phantasy Star"],
    intro: {
      en: "Sega's 8-bit console had a long life, especially in Brazil and Europe. Lince plays Master System games with Genesis Plus GX, with save states and controller support ready.",
      "pt-BR": "O console de 8 bits da Sega teve vida longa, principalmente no Brasil. O Lince roda os jogos de Master System com o Genesis Plus GX, com estados salvos e suporte a controle já prontos.",
      es: "La consola de 8 bits de Sega tuvo una vida larga, sobre todo en Brasil y Europa. Lince ejecuta los juegos de Master System con Genesis Plus GX, con estados guardados y mando listos.",
    },
  },
  {
    slug: "game-gear",
    name: same("Game Gear"),
    short: "Game Gear",
    maker: "Sega",
    year: 1990,
    emulator: "Genesis Plus GX",
    formats: ["gg"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Sonic Triple Trouble", "Shinobi", "Columns", "Defenders of Oasis"],
    intro: {
      en: "Sega's color handheld, a full Master System you could carry. Lince plays Game Gear games with Genesis Plus GX, on a screen far bigger than the original's.",
      "pt-BR": "O portátil colorido da Sega, um Master System inteiro que cabia na mão. O Lince roda os jogos de Game Gear com o Genesis Plus GX, numa tela muito maior que a original.",
      es: "La portátil a color de Sega, una Master System entera en la mano. Lince ejecuta los juegos de Game Gear con Genesis Plus GX, en una pantalla mucho más grande que la original.",
    },
  },
  {
    slug: "arcade",
    name: { en: "Arcade", "pt-BR": "Fliperama (Arcade)", es: "Arcade (recreativas)" },
    short: "Arcade",
    maker: "Arcade",
    year: 1978,
    emulator: "FinalBurn Neo",
    formats: ["zip"],
    setup: "none",
    achievements: true,
    demanding: false,
    games: ["Metal Slug", "The King of Fighters '98", "Street Fighter II", "Cadillacs and Dinosaurs"],
    intro: {
      en: "Fighting games, shooters and beat 'em ups from the arcades. Lince plays them with FinalBurn Neo, and a Party puts your friends on the other controllers, like at the arcade.",
      "pt-BR": "Jogos de luta, de tiro e de porradaria dos fliperamas. O Lince roda esses jogos com o FinalBurn Neo, e uma Party coloca os seus amigos nos outros controles, como no fliperama.",
      es: "Juegos de lucha, de disparos y beat 'em ups de las recreativas. Lince los ejecuta con FinalBurn Neo, y una Party pone a tus amigos en los otros mandos, como en el salón recreativo.",
    },
  },
  {
    slug: "dos",
    name: same("MS-DOS"),
    short: "DOS",
    maker: "PC",
    year: 1981,
    emulator: "DOSBox Pure",
    formats: ["exe", "com", "conf"],
    setup: "none",
    achievements: false,
    demanding: false,
    games: ["DOOM", "Prince of Persia", "Commander Keen", "The Secret of Monkey Island"],
    intro: {
      en: "Modern Windows cannot run DOS games on its own. Lince plays them with DOSBox Pure, so the classics of PC gaming open with a click and a controller works in them.",
      "pt-BR": "O Windows atual não roda jogos de DOS sozinho. O Lince roda esses jogos com o DOSBox Pure, então os clássicos do PC abrem com um clique e funcionam com controle.",
      es: "El Windows actual no puede ejecutar juegos de DOS por sí solo. Lince los ejecuta con DOSBox Pure, así que los clásicos del PC se abren con un clic y funcionan con mando.",
    },
  },
];
