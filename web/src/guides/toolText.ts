// What the tools say. Passed to tools/*.js as JSON by ToolBox.tsx.
import type { Language } from "../../../shared/languages";
import { consolePath } from "../consoles/ConsolePage";
import { guidePath, guides } from "./index";
import type { Guide } from "./types";

type Tool = NonNullable<Guide["tool"]>;
export interface ToolLabels {
  choose: string;
  drop: string;
  download: string;
  vibrate: string;
  picker: string;
  noScript: string;
}
export const labels: Record<Language, Record<Tool, ToolLabels>> = {
  en: {
    cue: { choose: "Choose .bin files", drop: "or drop them here", download: "Download .cue", vibrate: "", picker: "", noScript: "This tool needs JavaScript." },
    rom: { choose: "Choose a file", drop: "or drop it here", download: "", vibrate: "", picker: "", noScript: "This tool needs JavaScript." },
    gamepad: { choose: "", drop: "", download: "", vibrate: "Test vibration", picker: "Controller", noScript: "This tool needs JavaScript." },
  },
  "pt-BR": {
    cue: { choose: "Escolher arquivos .bin", drop: "ou solte aqui", download: "Baixar .cue", vibrate: "", picker: "", noScript: "Esta ferramenta precisa de JavaScript." },
    rom: { choose: "Escolher arquivo", drop: "ou solte aqui", download: "", vibrate: "", picker: "", noScript: "Esta ferramenta precisa de JavaScript." },
    gamepad: { choose: "", drop: "", download: "", vibrate: "Testar vibração", picker: "Controle", noScript: "Esta ferramenta precisa de JavaScript." },
  },
  es: {
    cue: { choose: "Elegir archivos .bin", drop: "o suéltalos aquí", download: "Descargar .cue", vibrate: "", picker: "", noScript: "Esta herramienta necesita JavaScript." },
    rom: { choose: "Elegir archivo", drop: "o suéltalo aquí", download: "", vibrate: "", picker: "", noScript: "Esta herramienta necesita JavaScript." },
    gamepad: { choose: "", drop: "", download: "", vibrate: "Probar vibración", picker: "Mando", noScript: "Esta herramienta necesita JavaScript." },
  },
};

const cue = {
  en: {
    ready: "Found {count} tracks. Check the order and download.",
    one: "Found 1 track. Your .cue is ready.",
    notDisc: "{file} doesn't look like a CD copy in .bin. If it's an .iso, emulators open it without a .cue.",
    noData: "The first file is music, and a game disc starts with data. Did you choose every .bin?",
    tooMany: "A CD has up to 99 tracks. Choose the files of one disc only.",
    unreadable: "Couldn't read the file. Try choosing it again.",
  },
  "pt-BR": {
    ready: "Encontrei {count} faixas. Confira a ordem e baixe.",
    one: "Encontrei 1 faixa. O seu .cue está pronto.",
    notDisc: "{file} não parece uma cópia de CD em .bin. Se for um .iso, os emuladores abrem sem .cue.",
    noData: "O primeiro arquivo é música, e um disco de jogo começa com dados. Você escolheu todos os .bin?",
    tooMany: "Um CD tem até 99 faixas. Escolha os arquivos de um disco só.",
    unreadable: "Não consegui ler o arquivo. Tente escolher de novo.",
  },
  es: {
    ready: "Encontré {count} pistas. Revisa el orden y descarga.",
    one: "Encontré 1 pista. Tu .cue está listo.",
    notDisc: "{file} no parece una copia de CD en .bin. Si es un .iso, los emuladores lo abren sin .cue.",
    noData: "El primer archivo es música, y un disco de juego empieza con datos. ¿Elegiste todos los .bin?",
    tooMany: "Un CD tiene hasta 99 pistas. Elige los archivos de un solo disco.",
    unreadable: "No pude leer el archivo. Prueba a elegirlo otra vez.",
  },
} satisfies Record<Language, object>;

const gamepad = {
  en: { waiting: "No controller yet. Connect it and press a button.", button: "Button", stick: "Stick", left: "Left stick", right: "Right stick", noVibration: "This browser or controller doesn't support vibration.", back: ["Back / Share", "Start / Options"], pad: ["Up", "Down", "Left", "Right"] },
  "pt-BR": { waiting: "Nenhum controle ainda. Conecte e aperte um botão.", button: "Botão", stick: "Analógico", left: "Analógico esquerdo", right: "Analógico direito", noVibration: "Este navegador ou controle não aceita vibração.", back: ["Select / Share", "Start / Options"], pad: ["Cima", "Baixo", "Esquerda", "Direita"] },
  es: { waiting: "Aún no hay mando. Conéctalo y pulsa un botón.", button: "Botón", stick: "Stick", left: "Stick izquierdo", right: "Stick derecho", noVibration: "Este navegador o mando no admite vibración.", back: ["Select / Share", "Start / Options"], pad: ["Arriba", "Abajo", "Izquierda", "Derecha"] },
} satisfies Record<Language, object>;

const rom = {
  en: {
    unreadable: "Couldn't read the file. Try choosing it again.",
    plays: "Lince plays it: add the folder to your library and press Play.",
    no: "Lince doesn't play this console. Look for an emulator made for it.",
    how: (name: string) => `How to play ${name} on PC`,
    chd: ["Compressed disc (CHD)", "It can be from PS1, PS2 or another disc console. In Lince, put it in your PS1 or PS2 games folder."],
    cso: ["Compressed PSP disc (CSO)", "CSO is mostly used for PSP. Lince opens it as it is."],
    pbp: ["PBP package (PSP or PS1)", "Sony's format for PSP games and for PS1 games converted to PSP. Lince opens both."],
    patch: ["Translation or hack patch", "This isn't a game: it's a set of changes to apply to one. Read our guide to ROM patches."],
    archive: ["Compressed file", "Extract it and choose the file inside. If it's an arcade game, leave it zipped: those are used as .zip."],
    playstation: ["PlayStation 1 or 2", "It's a PlayStation disc, but the part that tells which one wasn't at the start. Files over 700 MB are usually PS2."],
    disc: ["A disc without a console's mark", "It may be a PC disc, or from a console that doesn't identify itself this way."],
    program: ["Windows or DOS program", "It's an .exe. Only open it if you trust where it came from."],
    unknown: ["Not recognized", "No console's mark was found. The file may be damaged, or from a console that leaves none, such as Atari 2600."],
  },
  "pt-BR": {
    unreadable: "Não consegui ler o arquivo. Tente escolher de novo.",
    plays: "O Lince roda: adicione a pasta à biblioteca e aperte Jogar.",
    no: "O Lince não roda este console. Procure um emulador feito para ele.",
    how: (name: string) => `Como jogar ${name} no PC`,
    chd: ["Disco compactado (CHD)", "Pode ser de PS1, PS2 ou outro console de disco. No Lince, coloque na pasta dos seus jogos de PS1 ou PS2."],
    cso: ["Disco de PSP compactado (CSO)", "O CSO é usado principalmente no PSP. O Lince abre direto."],
    pbp: ["Pacote PBP (PSP ou PS1)", "Formato da Sony para jogos de PSP e de PS1 convertidos para PSP. O Lince abre os dois."],
    patch: ["Patch de tradução ou hack", "Isto não é um jogo: são mudanças para aplicar em um. Veja o nosso guia de patches."],
    archive: ["Arquivo compactado", "Extraia e escolha o arquivo de dentro. Se for jogo de arcade, deixe zipado: eles são usados em .zip."],
    playstation: ["PlayStation 1 ou 2", "É um disco de PlayStation, mas a parte que diz qual deles não estava no começo. Arquivos com mais de 700 MB costumam ser de PS2."],
    disc: ["Disco sem marca de console", "Pode ser um disco de PC ou de um console que não se identifica deste jeito."],
    program: ["Programa de Windows ou DOS", "É um .exe. Só abra se confiar em quem mandou."],
    unknown: ["Não reconhecido", "Nenhuma marca de console foi encontrada. O arquivo pode estar danificado ou ser de um console que não deixa marca, como o Atari 2600."],
  },
  es: {
    unreadable: "No pude leer el archivo. Prueba a elegirlo otra vez.",
    plays: "Lince lo ejecuta: añade la carpeta a tu biblioteca y pulsa Jugar.",
    no: "Lince no ejecuta esta consola. Busca un emulador hecho para ella.",
    how: (name: string) => `Cómo jugar a ${name} en PC`,
    chd: ["Disco comprimido (CHD)", "Puede ser de PS1, PS2 u otra consola de discos. En Lince, ponlo en la carpeta de tus juegos de PS1 o PS2."],
    cso: ["Disco de PSP comprimido (CSO)", "El CSO se usa sobre todo en PSP. Lince lo abre tal cual."],
    pbp: ["Paquete PBP (PSP o PS1)", "Formato de Sony para juegos de PSP y de PS1 convertidos a PSP. Lince abre los dos."],
    patch: ["Parche de traducción o hack", "Esto no es un juego: son cambios para aplicar a uno. Mira nuestra guía de parches."],
    archive: ["Archivo comprimido", "Extráelo y elige el archivo de dentro. Si es un juego de arcade, déjalo en .zip: se usan así."],
    playstation: ["PlayStation 1 o 2", "Es un disco de PlayStation, pero la parte que dice cuál no estaba al principio. Los archivos de más de 700 MB suelen ser de PS2."],
    disc: ["Disco sin marca de consola", "Puede ser un disco de PC o de una consola que no se identifica así."],
    program: ["Programa de Windows o DOS", "Es un .exe. Ábrelo solo si confías en su origen."],
    unknown: ["No reconocido", "No se encontró la marca de ninguna consola. El archivo puede estar dañado o ser de una consola que no deja marca, como la Atari 2600."],
  },
} as const;

/** id: [name, the console page's slug when Lince plays it] */
const played: Record<string, [string, string]> = {
  nes: ["NES", "nes"],
  snes: ["Super Nintendo", "snes"],
  n64: ["Nintendo 64", "n64"],
  gb: ["Game Boy", "game-boy"],
  gbc: ["Game Boy Color", "game-boy"],
  gba: ["Game Boy Advance", "gba"],
  nds: ["Nintendo DS", "nds"],
  sms: ["Master System", "master-system"],
  gg: ["Game Gear", "game-gear"],
  genesis: ["Mega Drive / Genesis", "mega-drive"],
  ps1: ["PlayStation 1", "ps1"],
  ps2: ["PlayStation 2", "ps2"],
  ps3: ["PlayStation 3", "ps3"],
  psp: ["PSP", "psp"],
  switch: ["Nintendo Switch", "switch"],
};
const others = { "32x": "Sega 32X", gamecube: "GameCube", wii: "Wii" };

/** The data a tool's script reads, as plain JSON. */
export function toolData(tool: Tool, language: Language, root: string) {
  if (tool === "cue") return cue[language];
  if (tool === "gamepad") {
    const { back, pad, ...rest } = gamepad[language];
    // The browsers' standard order: face, shoulders, triggers, middle, sticks, pad.
    const buttons = ["A / ✕", "B / ○", "X / □", "Y / △", "LB / L1", "RB / R1", "LT / L2", "RT / R2", ...back, "L3", "R3", ...pad, "Home / PS"];
    return { ...rest, buttons };
  }
  const { plays, no, how, unreadable, ...rest } = rom[language];
  const results: Record<string, unknown> = { ...rest };
  for (const [id, [name, slug]] of Object.entries(played))
    results[id] = [name, plays, [root + consolePath(language, slug), how(name)]];
  for (const [id, name] of Object.entries(others)) results[id] = [name, no];
  // A patch leads to the guide that explains how to apply it.
  const patches = guides.find((guide) => guide.id === "rom-patch")!;
  results.patch = [...rest.patch, [root + guidePath(language, patches), patches.text[language].h1]];
  return { unreadable, results };
}
