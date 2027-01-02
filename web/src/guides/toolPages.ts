// The three free tools: the text around each one. The tools themselves are
// toolText.ts (labels), ToolBox.tsx (markup) and tools/*.js (behavior).
import type { Guide } from "./types";

export const toolPages: Guide[] = [
  {
    id: "cue",
    tool: "cue",
    text: {
      en: {
        slug: "cue-file-generator",
        title: "CUE file generator for PS1 BIN files, free and online | Lince",
        description:
          "Missing the .cue for a PS1 game? Choose your .bin files and download a correct .cue in seconds. Works with multiple tracks. Nothing is uploaded: it all runs in your browser.",
        h1: "CUE file generator for PS1 games",
        lede: "Choose the game's .bin files and get the missing .cue. Your files never leave your computer.",
        sections: [
          ["What is a .cue file?", [
            "A small text file that describes the disc: which .bin files belong to it, and whether each one holds game data or music. Without it, many emulators don't open the game, or open it with no music.",
          ]],
          ["How to use it", [{ steps: [
            "Choose all the .bin files of one disc at once.",
            "Check the order of the tracks and download the .cue.",
            "Put it in the same folder as the .bin files, and don't rename them afterward.",
            "Open the .cue in the emulator, not the .bin.",
          ] }]],
          ["How it finds the track type", [
            "The tool reads only the start of each file. Game data on a CD has a signature at the beginning of each sector, which also tells its mode. A file without it, and with the size of CD audio, is treated as music.",
            "For music tracks that start with two seconds of silence, it marks that gap the way disc copies usually do.",
          ]],
        ],
        faq: [
          ["I have one .bin, but the game has CD music. Will it play?", "Maybe not. If all tracks were joined into a single file, there's no way to know where each song starts. The game opens, but may be silent. Copying the disc again with separate tracks fixes it."],
          ["Does it work for Sega CD and Saturn?", "The .cue format is the same, so it usually does. Lince itself uses .cue for PlayStation 1."],
          ["My file is an .iso. Do I need a .cue?", "Normally not. An .iso holds only the data, and emulators open it directly."],
        ],
      },
      "pt-BR": {
        slug: "gerador-de-arquivo-cue",
        title: "Gerador de arquivo CUE para BIN de PS1, grátis e online | Lince",
        description:
          "Falta o .cue do jogo de PS1? Escolha os arquivos .bin e baixe um .cue correto em segundos. Aceita várias faixas. Nada é enviado: tudo roda no seu navegador.",
        h1: "Gerador de arquivo CUE para jogos de PS1",
        lede: "Escolha os arquivos .bin do jogo e receba o .cue que falta. Os seus arquivos não saem do computador.",
        sections: [
          ["O que é um arquivo .cue?", [
            "É um pequeno arquivo de texto que descreve o disco: quais .bin fazem parte dele e se cada um guarda dados do jogo ou música. Sem ele, muitos emuladores não abrem o jogo, ou abrem sem música.",
          ]],
          ["Como usar", [{ steps: [
            "Escolha de uma vez todos os arquivos .bin de um disco.",
            "Confira a ordem das faixas e baixe o .cue.",
            "Coloque o .cue na mesma pasta dos .bin e não mude mais o nome deles.",
            "Abra o .cue no emulador, não o .bin.",
          ] }]],
          ["Como ele descobre o tipo da faixa", [
            "A ferramenta lê só o começo de cada arquivo. Os dados de jogo em CD têm uma assinatura no início de cada setor, que também diz o modo. Um arquivo sem ela e com tamanho de áudio de CD é tratado como música.",
            "Nas faixas de música que começam com dois segundos de silêncio, ela marca esse intervalo do jeito que as cópias de disco costumam fazer.",
          ]],
        ],
        faq: [
          ["Tenho um .bin só, mas o jogo tem música de CD. Vai tocar?", "Talvez não. Se todas as faixas foram juntadas em um arquivo, não há como saber onde cada música começa. O jogo abre, mas pode ficar mudo. Copiar o disco de novo, com faixas separadas, resolve."],
          ["Serve para Sega CD e Saturn?", "O formato .cue é o mesmo, então geralmente sim. O Lince usa o .cue no PlayStation 1."],
          ["Meu arquivo é .iso. Preciso de .cue?", "Normalmente não. O .iso guarda só os dados, e os emuladores abrem direto."],
        ],
      },
      es: {
        slug: "generador-de-archivo-cue",
        title: "Generador de archivos CUE para BIN de PS1, gratis | Lince",
        description:
          "¿Te falta el .cue de un juego de PS1? Elige tus archivos .bin y descarga un .cue correcto en segundos. Admite varias pistas. No se sube nada: todo ocurre en tu navegador.",
        h1: "Generador de archivos CUE para juegos de PS1",
        lede: "Elige los archivos .bin del juego y obtén el .cue que falta. Tus archivos no salen del ordenador.",
        sections: [
          ["¿Qué es un archivo .cue?", [
            "Es un pequeño archivo de texto que describe el disco: qué .bin lo forman y si cada uno guarda datos del juego o música. Sin él, muchos emuladores no abren el juego, o lo abren sin música.",
          ]],
          ["Cómo usarlo", [{ steps: [
            "Elige a la vez todos los archivos .bin de un disco.",
            "Revisa el orden de las pistas y descarga el .cue.",
            "Ponlo en la misma carpeta que los .bin y no les cambies el nombre después.",
            "Abre el .cue en el emulador, no el .bin.",
          ] }]],
          ["Cómo detecta el tipo de pista", [
            "La herramienta lee solo el principio de cada archivo. Los datos de juego en CD tienen una firma al inicio de cada sector, que también indica el modo. Un archivo sin ella y con tamaño de audio de CD se trata como música.",
            "En las pistas de música que empiezan con dos segundos de silencio, marca ese intervalo como suelen hacerlo las copias de disco.",
          ]],
        ],
        faq: [
          ["Tengo un solo .bin, pero el juego tiene música de CD. ¿Sonará?", "Quizá no. Si todas las pistas se unieron en un archivo, no hay forma de saber dónde empieza cada canción. El juego se abre, pero puede quedar mudo. Copiar el disco otra vez con pistas separadas lo arregla."],
          ["¿Sirve para Sega CD y Saturn?", "El formato .cue es el mismo, así que normalmente sí. Lince usa el .cue en PlayStation 1."],
          ["Mi archivo es .iso. ¿Necesito un .cue?", "Normalmente no. El .iso guarda solo los datos, y los emuladores lo abren directamente."],
        ],
      },
    },
  },
  {
    id: "gamepad",
    tool: "gamepad",
    text: {
      en: {
        slug: "controller-test",
        title: "Controller test online: buttons, drift and vibration | Lince",
        description:
          "Test your Xbox, PlayStation or generic controller in the browser. See every button, measure stick drift and try the vibration. Free, with nothing to install.",
        h1: "Controller test",
        lede: "Connect your controller and press any button. Check the buttons, the sticks and the vibration.",
        sections: [
          ["How to test for stick drift", [{ steps: [
            "Let go of both sticks and wait a moment.",
            "Look at the number under each one. Up to about 0.05 is normal.",
            "Between 0.05 and 0.15, a larger dead zone in the game usually hides it.",
            "Above that, the character may walk alone. Try cleaning the stick or replacing it.",
          ] }]],
          ["If the controller doesn't show up", [{ list: [
            "Press a button. Browsers only reveal a controller after the first press.",
            "Try another USB cable. Many cables only charge.",
            "On Bluetooth, remove the controller from the system's list and pair it again.",
            "Close Steam and other programs that may be using it.",
          ] }]],
          ["Understand the result", [
            "A button that lights up by itself, or doesn't light up every time, is worn or dirty. Triggers should go smoothly from 0 to 1. If a button lights up with another one's name, the controller uses a different layout, and remapping in the game solves it.",
          ]],
        ],
        faq: [
          ["Which controllers work?", "Almost all: Xbox, DualShock 4, DualSense, 8BitDo and generic USB ones. The browser decides which features each one offers."],
          ["Why doesn't vibration work?", "Chrome and Edge support it for most controllers. Other browsers may not, and neither do some generic controllers."],
          ["Is my data sent anywhere?", "No. The page reads the controller directly in your browser."],
        ],
      },
      "pt-BR": {
        slug: "testar-controle",
        title: "Testar controle online: botões, drift e vibração | Lince",
        description:
          "Teste o seu controle de Xbox, PlayStation ou genérico no navegador. Veja cada botão, meça o drift do analógico e experimente a vibração. Grátis e sem instalar nada.",
        h1: "Testar controle",
        lede: "Conecte o controle e aperte qualquer botão. Confira os botões, os analógicos e a vibração.",
        sections: [
          ["Como saber se o analógico tem drift", [{ steps: [
            "Solte os dois analógicos e espere um instante.",
            "Olhe o número embaixo de cada um. Até cerca de 0,05 é normal.",
            "Entre 0,05 e 0,15, aumentar a zona morta no jogo costuma esconder o problema.",
            "Acima disso, o personagem pode andar sozinho. Tente limpar o analógico ou trocar a peça.",
          ] }]],
          ["Se o controle não aparecer", [{ list: [
            "Aperte um botão. O navegador só mostra o controle depois do primeiro toque.",
            "Troque o cabo USB. Muitos cabos só carregam.",
            "No Bluetooth, remova o controle da lista do sistema e pareie de novo.",
            "Feche a Steam e outros programas que possam estar usando ele.",
          ] }]],
          ["Entenda o resultado", [
            "Um botão que acende sozinho, ou que nem sempre acende, está gasto ou sujo. Os gatilhos devem ir de 0 a 1 sem saltos. Se um botão acende com o nome de outro, o controle usa outra ordem, e trocar os botões no jogo resolve.",
          ]],
        ],
        faq: [
          ["Quais controles funcionam?", "Quase todos: Xbox, DualShock 4, DualSense, 8BitDo e genéricos USB. É o navegador que define o que cada um oferece."],
          ["Por que a vibração não funciona?", "O Chrome e o Edge aceitam vibração na maioria dos controles. Outros navegadores podem não aceitar, e alguns controles genéricos também não."],
          ["Algum dado é enviado?", "Não. A página lê o controle direto no seu navegador."],
        ],
      },
      es: {
        slug: "probar-mando",
        title: "Probar mando online: botones, drift y vibración | Lince",
        description:
          "Prueba tu mando de Xbox, PlayStation o genérico en el navegador. Mira cada botón, mide el drift de los sticks y prueba la vibración. Gratis y sin instalar nada.",
        h1: "Probar mando",
        lede: "Conecta el mando y pulsa cualquier botón. Comprueba los botones, los sticks y la vibración.",
        sections: [
          ["Cómo saber si un stick tiene drift", [{ steps: [
            "Suelta los dos sticks y espera un momento.",
            "Mira el número debajo de cada uno. Hasta 0,05 más o menos es normal.",
            "Entre 0,05 y 0,15, aumentar la zona muerta en el juego suele disimularlo.",
            "Por encima, el personaje puede andar solo. Prueba a limpiar el stick o a cambiarlo.",
          ] }]],
          ["Si el mando no aparece", [{ list: [
            "Pulsa un botón. El navegador solo muestra el mando después de la primera pulsación.",
            "Prueba otro cable USB. Muchos cables solo cargan.",
            "En Bluetooth, quita el mando de la lista del sistema y vuelve a emparejarlo.",
            "Cierra Steam y otros programas que puedan estar usándolo.",
          ] }]],
          ["Entiende el resultado", [
            "Un botón que se enciende solo, o que no siempre se enciende, está gastado o sucio. Los gatillos deben ir de 0 a 1 sin saltos. Si un botón se enciende con el nombre de otro, el mando usa otro orden, y cambiar los botones en el juego lo resuelve.",
          ]],
        ],
        faq: [
          ["¿Qué mandos funcionan?", "Casi todos: Xbox, DualShock 4, DualSense, 8BitDo y genéricos USB. El navegador decide qué ofrece cada uno."],
          ["¿Por qué no funciona la vibración?", "Chrome y Edge la admiten en la mayoría de los mandos. Otros navegadores pueden no hacerlo, y algunos mandos genéricos tampoco."],
          ["¿Se envía algún dato?", "No. La página lee el mando directamente en tu navegador."],
        ],
      },
    },
  },
  {
    id: "rom",
    tool: "rom",
    text: {
      en: {
        slug: "what-console-is-this-rom",
        title: "What console is this ROM from? Free file identifier | Lince",
        description:
          "Found a .bin, .iso or .rom and don't know which console it's for? Drop the file here and find out in a second, by its content. Nothing is uploaded.",
        h1: "What console is this file from?",
        lede: "Choose a game file and find out which console it belongs to. It's read in your browser and never uploaded.",
        sections: [
          ["Why the file ending isn't enough", [
            "Several consoles share the same ending. A .bin can be from Mega Drive, PlayStation 1 or even Atari. An .iso can be from PS2, PSP, PS3, GameCube or Wii. This tool looks inside the file, where each console leaves its own mark.",
          ]],
          ["What it recognizes", [{ list: [
            "Cartridges: NES, Super Nintendo, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Master System, Game Gear, Mega Drive and 32X.",
            "Discs: PlayStation 1, 2 and 3, PSP, GameCube and Wii.",
            "Others: Switch, compressed discs (CHD and CSO), patches (IPS, BPS, UPS and xdelta) and zipped files.",
          ] }]],
          ["When it can't tell", [
            "Atari 2600 games and some old cartridges have no mark at all, and damaged files lose theirs. If yours came in a .zip, .7z or .rar, extract it first and choose the file inside.",
          ]],
        ],
        faq: [
          ["Is my game sent to a server?", "No. The page reads a few pieces of the file on your own computer, and works even for games of many gigabytes."],
          ["It says PS1, but the emulator won't open it. Why?", "A PS1 .bin usually needs its .cue file. Create one with our CUE generator."],
          ["Does it tell me whether the copy is good?", "No, only which console it's from. To check a copy, compare its checksum with a database such as Redump or No-Intro."],
        ],
      },
      "pt-BR": {
        slug: "identificar-rom",
        title: "De qual console é esta ROM? Identificador grátis | Lince",
        description:
          "Achou um .bin, .iso ou .rom e não sabe de qual console é? Solte o arquivo aqui e descubra em um segundo, pelo conteúdo. Nada é enviado.",
        h1: "De qual console é este arquivo?",
        lede: "Escolha um arquivo de jogo e descubra de qual console ele é. A leitura acontece no navegador, e nada é enviado.",
        sections: [
          ["Por que o final do nome não basta", [
            "Vários consoles usam o mesmo final. Um .bin pode ser de Mega Drive, PlayStation 1 ou até Atari. Um .iso pode ser de PS2, PSP, PS3, GameCube ou Wii. Esta ferramenta olha dentro do arquivo, onde cada console deixa a própria marca.",
          ]],
          ["O que ela reconhece", [{ list: [
            "Cartuchos: NES, Super Nintendo, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Master System, Game Gear, Mega Drive e 32X.",
            "Discos: PlayStation 1, 2 e 3, PSP, GameCube e Wii.",
            "Outros: Switch, discos compactados (CHD e CSO), patches (IPS, BPS, UPS e xdelta) e arquivos zipados.",
          ] }]],
          ["Quando ela não consegue", [
            "Jogos de Atari 2600 e alguns cartuchos antigos não têm marca nenhuma, e arquivos danificados perdem a deles. Se o seu veio em .zip, .7z ou .rar, extraia antes e escolha o arquivo de dentro.",
          ]],
        ],
        faq: [
          ["O meu jogo é enviado para um servidor?", "Não. A página lê alguns pedaços do arquivo no seu próprio computador, e funciona até com jogos de muitos gigabytes."],
          ["Apareceu PS1, mas o emulador não abre. Por quê?", "Um .bin de PS1 costuma precisar do arquivo .cue. Crie um no nosso gerador de CUE."],
          ["Ela diz se a cópia está boa?", "Não, só de qual console é. Para conferir uma cópia, compare o código de verificação com um banco como o Redump ou o No-Intro."],
        ],
      },
      es: {
        slug: "identificar-rom",
        title: "¿De qué consola es esta ROM? Identificador gratis | Lince",
        description:
          "¿Encontraste un .bin, .iso o .rom y no sabes de qué consola es? Suelta el archivo aquí y averígualo en un segundo, por su contenido. No se sube nada.",
        h1: "¿De qué consola es este archivo?",
        lede: "Elige un archivo de juego y averigua de qué consola es. Se lee en tu navegador y no se sube nada.",
        sections: [
          ["Por qué no basta el final del nombre", [
            "Varias consolas usan el mismo final. Un .bin puede ser de Mega Drive, PlayStation 1 o incluso Atari. Un .iso puede ser de PS2, PSP, PS3, GameCube o Wii. Esta herramienta mira dentro del archivo, donde cada consola deja su propia marca.",
          ]],
          ["Qué reconoce", [{ list: [
            "Cartuchos: NES, Super Nintendo, Nintendo 64, Game Boy, Game Boy Color, Game Boy Advance, Nintendo DS, Master System, Game Gear, Mega Drive y 32X.",
            "Discos: PlayStation 1, 2 y 3, PSP, GameCube y Wii.",
            "Otros: Switch, discos comprimidos (CHD y CSO), parches (IPS, BPS, UPS y xdelta) y archivos comprimidos.",
          ] }]],
          ["Cuándo no lo consigue", [
            "Los juegos de Atari 2600 y algunos cartuchos antiguos no tienen ninguna marca, y los archivos dañados pierden la suya. Si el tuyo venía en .zip, .7z o .rar, extráelo antes y elige el archivo de dentro.",
          ]],
        ],
        faq: [
          ["¿Mi juego se envía a un servidor?", "No. La página lee unas partes del archivo en tu propio ordenador, y funciona incluso con juegos de muchos gigabytes."],
          ["Dice PS1, pero el emulador no lo abre. ¿Por qué?", "Un .bin de PS1 suele necesitar su archivo .cue. Crea uno con nuestro generador de CUE."],
          ["¿Me dice si la copia está bien?", "No, solo de qué consola es. Para comprobar una copia, compara su código de verificación con una base como Redump o No-Intro."],
        ],
      },
    },
  },
];
