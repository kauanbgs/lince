// The comparisons with RetroArch, ES-DE, RetroBat and Parsec; same rules as
// data.ts. Facts read in January 2027 from:
// - retroarch.com and docs.libretro.com (netplay)
// - es-de.org
// - retrobat.org
// - parsec.app and parsec.app/pricing
import type { Language } from "../../../shared/languages";
import type { AlternativeText } from "./data";

export const moreAlternatives: Record<
  "retroarch" | "es-de" | "retrobat" | "parsec",
  Record<Language, AlternativeText>
> = {
  retroarch: {
    en: {
      title: "RetroArch alternative that's simpler to use | Lince",
      description:
        "Want RetroArch without the menus? Lince uses RetroArch cores underneath, picks and sets them up for you, and adds covers, PC games and online Parties. Free and open source.",
      h1: "A simpler RetroArch alternative",
      lede: "Pick a folder, press Play. Lince chooses the core, sets it up and shows your games with covers.",
      intro:
        "Lince isn't a rival to RetroArch's technology: it ships with RetroArch and uses its cores for most consoles. What changes is everything around it. RetroArch gives you every setting there is. Lince makes those choices for you.",
      rows: [
        ["Price", "Free", "Free"],
        ["Source code", "Open source (MIT); RetroArch inside keeps its GPL license", "Open source"],
        ["Runs on", "Windows and Linux", "Windows, macOS, Linux, Android, iOS and several consoles"],
        ["Choosing the emulator", "Automatic for each console", "You install and pick the cores"],
        ["PC games in the library", "Yes", "Focused on cores: emulators, game engines and media players"],
        ["PS3", "Yes, with RPCS3 installed for you", "Not listed among its features"],
        ["Playing online", "The host streams the game; guests need only a browser", "Netplay: each player runs the same core and game"],
        ["Fine tuning", "The essentials: picture, controls, save states", "Shaders, run-ahead, rewind, recording and hundreds of options"],
      ],
      chooseLince: [
        "You got lost in RetroArch's menus and only want to play.",
        "You want PC and console games in the same library.",
        "You want to play online with someone who has neither the emulator nor the game.",
      ],
      chooseOther: [
        "You enjoy tuning shaders, latency and each core's options.",
        "You play on a Mac, a phone or a modified console.",
        "You want netplay where each player's own machine runs the game.",
      ],
      steps: [
        ["Install Lince", "It brings its own copy of RetroArch, so your current setup isn't touched."],
        ["Pick your ROM folder", "Games are recognized by their files and get covers and descriptions."],
        ["Press Play", "The right core downloads the first time. F1 opens the menu during the game."],
      ],
      faq: [
        ["Does Lince use RetroArch?", "Yes, for most consoles up to the PS2 generation. PS3 games use RPCS3, and Switch games use the emulator you already have."],
        ["Do I have to pick a core?", "No. Lince uses a default core for each console, such as Snes9x for Super Nintendo and mGBA for Game Boy Advance."],
        ["How is Party different from netplay?", "In netplay every player runs the game. In Party it runs only on the host's PC, and the guests receive picture and sound. Party is easier to join, but depends on the host's upload speed."],
      ],
    },
    "pt-BR": {
      title: "Alternativa ao RetroArch mais simples de usar | Lince",
      description:
        "Quer o RetroArch sem os menus? O Lince usa os cores do RetroArch por baixo, escolhe e configura cada um para você, e soma capas, jogos de PC e Party online. Grátis e de código aberto.",
      h1: "Uma alternativa mais simples ao RetroArch",
      lede: "Escolha uma pasta e aperte Jogar. O Lince escolhe o core, configura e mostra os seus jogos com capa.",
      intro:
        "O Lince não compete com a tecnologia do RetroArch: ele já vem com o RetroArch e usa os cores dele na maioria dos consoles. O que muda é tudo em volta. O RetroArch entrega todas as opções que existem. O Lince faz essas escolhas por você.",
      rows: [
        ["Preço", "Grátis", "Grátis"],
        ["Código", "Aberto (MIT); o RetroArch incluído mantém a licença GPL", "Aberto"],
        ["Funciona em", "Windows e Linux", "Windows, macOS, Linux, Android, iOS e vários consoles"],
        ["Escolha do emulador", "Automática para cada console", "Você instala e escolhe os cores"],
        ["Jogos de PC na biblioteca", "Sim", "O foco são os cores: emuladores, motores de jogo e players"],
        ["PS3", "Sim, com o RPCS3 instalado para você", "Não aparece entre os recursos"],
        ["Jogar online", "O anfitrião transmite o jogo; o convidado só precisa do navegador", "Netplay: cada jogador roda o mesmo core e o mesmo jogo"],
        ["Ajuste fino", "O essencial: imagem, controles e estados salvos", "Shaders, run-ahead, rebobinar, gravação e centenas de opções"],
      ],
      chooseLince: [
        "Você se perdeu nos menus do RetroArch e só quer jogar.",
        "Você quer jogos de PC e de console na mesma biblioteca.",
        "Você quer jogar online com alguém que não tem nem o emulador nem o jogo.",
      ],
      chooseOther: [
        "Você gosta de ajustar shaders, latência e as opções de cada core.",
        "Você joga no Mac, no celular ou em um console desbloqueado.",
        "Você quer netplay, com o jogo rodando na máquina de cada jogador.",
      ],
      steps: [
        ["Instale o Lince", "Ele traz a própria cópia do RetroArch, então a sua configuração atual não muda."],
        ["Escolha a pasta das ROMs", "Os jogos são reconhecidos pelos arquivos e ganham capa e descrição."],
        ["Aperte Jogar", "O core certo é baixado na primeira vez. F1 abre o menu durante o jogo."],
      ],
      faq: [
        ["O Lince usa o RetroArch?", "Sim, na maioria dos consoles até a geração do PS2. Jogos de PS3 usam o RPCS3, e os de Switch usam o emulador que você já tem."],
        ["Preciso escolher um core?", "Não. O Lince tem um core padrão para cada console, como o Snes9x no Super Nintendo e o mGBA no Game Boy Advance."],
        ["Qual a diferença entre a Party e o netplay?", "No netplay, todos rodam o jogo. Na Party, ele roda só no PC do anfitrião, e os convidados recebem imagem e som. É mais fácil de entrar, mas depende da velocidade de upload do anfitrião."],
      ],
    },
    es: {
      title: "Alternativa a RetroArch más fácil de usar | Lince",
      description:
        "¿Quieres RetroArch sin sus menús? Lince usa los cores de RetroArch por debajo, los elige y configura por ti, y suma portadas, juegos de PC y Party en línea. Gratis y de código abierto.",
      h1: "Una alternativa más sencilla a RetroArch",
      lede: "Elige una carpeta y pulsa Jugar. Lince escoge el core, lo configura y muestra tus juegos con portada.",
      intro:
        "Lince no compite con la tecnología de RetroArch: lo trae incluido y usa sus cores en la mayoría de las consolas. Lo que cambia es todo lo demás. RetroArch te da todas las opciones que existen. Lince decide por ti.",
      rows: [
        ["Precio", "Gratis", "Gratis"],
        ["Código", "Abierto (MIT); el RetroArch incluido conserva su licencia GPL", "Abierto"],
        ["Funciona en", "Windows y Linux", "Windows, macOS, Linux, Android, iOS y varias consolas"],
        ["Elección del emulador", "Automática para cada consola", "Tú instalas y eliges los cores"],
        ["Juegos de PC en la biblioteca", "Sí", "Se centra en los cores: emuladores, motores de juego y reproductores"],
        ["PS3", "Sí, con RPCS3 instalado por ti", "No aparece entre sus funciones"],
        ["Jugar en línea", "El anfitrión transmite el juego; el invitado solo necesita el navegador", "Netplay: cada jugador ejecuta el mismo core y el mismo juego"],
        ["Ajustes finos", "Lo esencial: imagen, controles y estados guardados", "Shaders, run-ahead, rebobinado, grabación y cientos de opciones"],
      ],
      chooseLince: [
        "Te perdiste en los menús de RetroArch y solo quieres jugar.",
        "Quieres juegos de PC y de consola en la misma biblioteca.",
        "Quieres jugar en línea con alguien que no tiene ni el emulador ni el juego.",
      ],
      chooseOther: [
        "Te gusta ajustar shaders, latencia y las opciones de cada core.",
        "Juegas en Mac, en el móvil o en una consola modificada.",
        "Quieres netplay, con el juego ejecutándose en el equipo de cada jugador.",
      ],
      steps: [
        ["Instala Lince", "Trae su propia copia de RetroArch, así que tu configuración actual no cambia."],
        ["Elige la carpeta de tus ROM", "Los juegos se reconocen por sus archivos y reciben portada y descripción."],
        ["Pulsa Jugar", "El core adecuado se descarga la primera vez. F1 abre el menú durante el juego."],
      ],
      faq: [
        ["¿Lince usa RetroArch?", "Sí, en la mayoría de las consolas hasta la generación de PS2. Los juegos de PS3 usan RPCS3 y los de Switch, el emulador que ya tienes."],
        ["¿Tengo que elegir un core?", "No. Lince tiene un core predeterminado para cada consola, como Snes9x en Super Nintendo y mGBA en Game Boy Advance."],
        ["¿En qué se diferencia la Party del netplay?", "En el netplay todos ejecutan el juego. En la Party solo se ejecuta en el PC del anfitrión, y los invitados reciben imagen y sonido. Es más fácil entrar, pero depende de la velocidad de subida del anfitrión."],
      ],
    },
  },

  "es-de": {
    en: {
      title: "ES-DE alternative with emulators included | Lince",
      description:
        "Comparing ES-DE and Lince: ES-DE covers over 150 systems and looks amazing with themes. Lince installs the emulators for you, adds PC games and lets friends join from a browser.",
      h1: "An ES-DE alternative that brings the emulators",
      lede: "ES-DE is a beautiful shop window for emulators you already have. Lince brings the emulators too.",
      intro:
        "If you have a tidy collection and emulators installed, ES-DE is hard to beat on a TV. Lince suits people who are starting from a folder of games and nothing else, or who want to play together online.",
      rows: [
        ["Price", "Free", "Free on Windows, macOS and Linux; paid on Android"],
        ["Source code", "Open source (MIT)", "Open source on desktop; the Android version is partly closed"],
        ["Runs on", "Windows and Linux", "Windows, macOS, Linux, Steam Deck and Android"],
        ["Emulators", "Download and configure themselves (Switch: bring your own)", "Preconfigured to launch the emulators on your computer"],
        ["Systems", "16 consoles, plus PC games", "More than 150"],
        ["Look", "Desktop window and a TV mode", "Controller-first interface with many downloadable themes"],
        ["Play online with friends", "Party: up to 4 players, guests can join from a browser", "Not listed among its features"],
        ["Phone as a controller", "Yes, by QR code, no app", "Not listed among its features"],
      ],
      chooseLince: [
        "You don't have the emulators yet and don't want to hunt for them.",
        "You use mouse and keyboard as often as a controller.",
        "You want online play with friends built in.",
      ],
      chooseOther: [
        "You collect for many systems, including rare ones.",
        "Themes and videos in the game list matter to you.",
        "You want the same interface on an Android handheld or a Mac.",
      ],
      steps: [
        ["Install Lince", "ES-DE can stay. The two don't share settings."],
        ["Choose the folder with your games", "You can pick the same ROM folder ES-DE uses. Lince reads the file types of the 16 consoles it plays."],
        ["Open Big Picture", "It's the closest thing to ES-DE inside Lince: your library on the TV, moved with the controller."],
      ],
      faq: [
        ["Does ES-DE include emulators?", "ES-DE describes itself as a frontend that comes preconfigured for many emulators. You install the emulators separately. Lince downloads them on first use."],
        ["Can Lince use ES-DE themes?", "No. Lince has its own themes and backgrounds, and far fewer of them."],
        ["Which is better for the Steam Deck?", "ES-DE has a build made for it. Lince's AppImage is a general Linux build, so ES-DE is the safer choice there."],
      ],
    },
    "pt-BR": {
      title: "Alternativa ao ES-DE com emuladores incluídos | Lince",
      description:
        "ES-DE e Lince comparados: o ES-DE cobre mais de 150 sistemas e fica lindo com temas. O Lince instala os emuladores para você, junta jogos de PC e deixa os amigos entrarem pelo navegador.",
      h1: "Uma alternativa ao ES-DE que já traz os emuladores",
      lede: "O ES-DE é uma bela vitrine para os emuladores que você já tem. O Lince traz os emuladores também.",
      intro:
        "Se você tem a coleção organizada e os emuladores instalados, é difícil ganhar do ES-DE na TV. O Lince combina com quem está começando só com uma pasta de jogos, ou com quem quer jogar junto online.",
      rows: [
        ["Preço", "Grátis", "Grátis no Windows, macOS e Linux; pago no Android"],
        ["Código", "Aberto (MIT)", "Aberto no computador; a versão Android é parcialmente fechada"],
        ["Funciona em", "Windows e Linux", "Windows, macOS, Linux, Steam Deck e Android"],
        ["Emuladores", "São baixados e configurados sozinhos (no Switch, você traz o seu)", "Já configurado para abrir os emuladores do seu computador"],
        ["Sistemas", "16 consoles, além de jogos de PC", "Mais de 150"],
        ["Visual", "Janela de desktop e um modo TV", "Interface feita para controle, com muitos temas para baixar"],
        ["Jogar online com amigos", "Party: até 4 jogadores, e o convidado pode entrar pelo navegador", "Não aparece entre os recursos"],
        ["Celular como controle", "Sim, por QR code e sem aplicativo", "Não aparece entre os recursos"],
      ],
      chooseLince: [
        "Você ainda não tem os emuladores e não quer sair procurando.",
        "Você usa mouse e teclado tanto quanto o controle.",
        "Você quer jogar online com amigos sem programa extra.",
      ],
      chooseOther: [
        "Você coleciona jogos de muitos sistemas, inclusive raros.",
        "Temas e vídeos na lista de jogos fazem diferença para você.",
        "Você quer a mesma interface em um portátil Android ou em um Mac.",
      ],
      steps: [
        ["Instale o Lince", "O ES-DE pode ficar. Os dois não dividem configurações."],
        ["Escolha a pasta dos jogos", "Pode ser a mesma pasta de ROMs do ES-DE. O Lince lê os tipos de arquivo dos 16 consoles que roda."],
        ["Abra o Big Picture", "É o que o Lince tem de mais parecido com o ES-DE: a biblioteca na TV, controlada pelo controle."],
      ],
      faq: [
        ["O ES-DE vem com emuladores?", "O ES-DE se descreve como um frontend já configurado para muitos emuladores. Os emuladores você instala à parte. O Lince baixa cada um no primeiro uso."],
        ["O Lince usa temas do ES-DE?", "Não. O Lince tem os próprios temas e fundos, em número bem menor."],
        ["Qual é melhor no Steam Deck?", "O ES-DE tem uma versão feita para ele. O AppImage do Lince é uma versão geral para Linux, então ali o ES-DE é a escolha mais segura."],
      ],
    },
    es: {
      title: "Alternativa a ES-DE con emuladores incluidos | Lince",
      description:
        "ES-DE y Lince comparados: ES-DE cubre más de 150 sistemas y luce genial con temas. Lince instala los emuladores por ti, suma juegos de PC y tus amigos entran desde el navegador.",
      h1: "Una alternativa a ES-DE que ya trae los emuladores",
      lede: "ES-DE es un bonito escaparate para los emuladores que ya tienes. Lince trae también los emuladores.",
      intro:
        "Si tienes tu colección ordenada y los emuladores instalados, es difícil superar a ES-DE en la tele. Lince encaja con quien empieza solo con una carpeta de juegos, o con quien quiere jugar en línea con otros.",
      rows: [
        ["Precio", "Gratis", "Gratis en Windows, macOS y Linux; de pago en Android"],
        ["Código", "Abierto (MIT)", "Abierto en ordenador; la versión de Android es parcialmente cerrada"],
        ["Funciona en", "Windows y Linux", "Windows, macOS, Linux, Steam Deck y Android"],
        ["Emuladores", "Se descargan y configuran solos (en Switch, usas el tuyo)", "Ya configurado para abrir los emuladores de tu ordenador"],
        ["Sistemas", "16 consolas, además de juegos de PC", "Más de 150"],
        ["Aspecto", "Ventana de escritorio y un modo TV", "Interfaz pensada para el mando, con muchos temas para descargar"],
        ["Jugar en línea con amigos", "Party: hasta 4 jugadores, y el invitado puede entrar desde el navegador", "No aparece entre sus funciones"],
        ["El móvil como mando", "Sí, con código QR y sin aplicación", "No aparece entre sus funciones"],
      ],
      chooseLince: [
        "Aún no tienes los emuladores y no quieres ir a buscarlos.",
        "Usas el ratón y el teclado tanto como el mando.",
        "Quieres jugar en línea con amigos sin otro programa.",
      ],
      chooseOther: [
        "Coleccionas juegos de muchos sistemas, incluso raros.",
        "Te importan los temas y los vídeos en la lista de juegos.",
        "Quieres la misma interfaz en una portátil Android o en un Mac.",
      ],
      steps: [
        ["Instala Lince", "ES-DE puede quedarse. No comparten configuración."],
        ["Elige la carpeta de tus juegos", "Puede ser la misma carpeta de ROM de ES-DE. Lince lee los tipos de archivo de las 16 consolas que ejecuta."],
        ["Abre Big Picture", "Es lo más parecido a ES-DE dentro de Lince: tu biblioteca en la tele, manejada con el mando."],
      ],
      faq: [
        ["¿ES-DE incluye emuladores?", "ES-DE se describe como un frontend ya configurado para muchos emuladores. Los emuladores se instalan aparte. Lince descarga cada uno la primera vez."],
        ["¿Lince usa temas de ES-DE?", "No. Lince tiene sus propios temas y fondos, aunque muchos menos."],
        ["¿Cuál es mejor en Steam Deck?", "ES-DE tiene una versión hecha para ella. El AppImage de Lince es una versión general para Linux, así que ahí ES-DE es la opción más segura."],
      ],
    },
  },

  retrobat: {
    en: {
      title: "RetroBat alternative with online Parties | Lince",
      description:
        "RetroBat or Lince? RetroBat turns a Windows PC or USB drive into a retro console with hundreds of systems. Lince is a lighter library that also runs on Linux and plays online by link.",
      h1: "A RetroBat alternative for PC, Linux and playing online",
      lede: "Both are free and get you from ROMs to playing fast. They differ in what surrounds the game.",
      intro:
        "RetroBat is a complete retro console for Windows: portable, themed and with a huge list of systems. Lince is an everyday launcher, where your PC games live next to the classics and a friend can join by opening a link.",
      rows: [
        ["Price", "Free", "Free"],
        ["Runs on", "Windows and Linux", "Windows 10 and 11, 64-bit"],
        ["Systems", "16 consoles, plus PC games", "More than 230 consoles and computers"],
        ["Adding games", "Pick any folder; files are recognized", "Put the files in each system's folder"],
        ["Runs from a USB drive", "Not designed for it", "Yes, it's portable"],
        ["Look", "Desktop window and a TV mode", "EmulationStation, with themes and bezels"],
        ["Play online", "Party: the guest needs only a browser", "Netplay, from the game menu"],
        ["Phone as a controller", "Yes, by QR code, no app", "Not listed among its features"],
      ],
      chooseLince: [
        "You want PC and console games in an ordinary desktop window.",
        "You use Linux.",
        "Your friends won't install an emulator to play with you.",
      ],
      chooseOther: [
        "You want a retro console on a USB drive to take anywhere.",
        "You play Dreamcast, Saturn, GameCube, Wii or other systems Lince doesn't have.",
        "You like bezels, shaders and themes around old games.",
      ],
      steps: [
        ["Install Lince", "RetroBat lives in its own folder, so they don't get in each other's way."],
        ["Point it at RetroBat's roms folder", "Lince picks out the games from the consoles it knows."],
        ["Press Play", "Saves from RetroBat aren't imported, so finish games in progress there."],
      ],
      faq: [
        ["Does RetroBat run on Linux?", "RetroBat's own requirements list Windows 10 and 11, 64-bit. Lince has an AppImage and a .deb."],
        ["Is Lince portable?", "No. It installs on the computer. For a collection on a USB drive, RetroBat is the better fit."],
        ["Do both work with the same ROMs?", "For the consoles they share, mostly yes. Check each console's page to see the file types Lince opens."],
      ],
    },
    "pt-BR": {
      title: "Alternativa ao RetroBat com Party online | Lince",
      description:
        "RetroBat ou Lince? O RetroBat transforma um PC com Windows ou um pendrive em console retrô com centenas de sistemas. O Lince é uma biblioteca mais leve, roda no Linux e joga online por link.",
      h1: "Uma alternativa ao RetroBat para PC, Linux e jogar online",
      lede: "Os dois são grátis e levam você das ROMs ao jogo rapidamente. A diferença está no que existe em volta do jogo.",
      intro:
        "O RetroBat é um console retrô completo para Windows: portátil, com temas e uma lista enorme de sistemas. O Lince é um launcher para o dia a dia, em que os jogos de PC ficam ao lado dos clássicos e um amigo entra abrindo um link.",
      rows: [
        ["Preço", "Grátis", "Grátis"],
        ["Funciona em", "Windows e Linux", "Windows 10 e 11, 64 bits"],
        ["Sistemas", "16 consoles, além de jogos de PC", "Mais de 230 consoles e computadores"],
        ["Adicionar jogos", "Escolha qualquer pasta; os arquivos são reconhecidos", "Coloque os arquivos na pasta de cada sistema"],
        ["Roda de um pendrive", "Não foi feito para isso", "Sim, é portátil"],
        ["Visual", "Janela de desktop e um modo TV", "EmulationStation, com temas e molduras"],
        ["Jogar online", "Party: o convidado só precisa do navegador", "Netplay, pelo menu do jogo"],
        ["Celular como controle", "Sim, por QR code e sem aplicativo", "Não aparece entre os recursos"],
      ],
      chooseLince: [
        "Você quer jogos de PC e de console em uma janela comum do computador.",
        "Você usa Linux.",
        "Os seus amigos não vão instalar um emulador para jogar com você.",
      ],
      chooseOther: [
        "Você quer um console retrô no pendrive, para levar para qualquer lugar.",
        "Você joga Dreamcast, Saturn, GameCube, Wii ou outros sistemas que o Lince não tem.",
        "Você gosta de molduras, shaders e temas em volta dos jogos antigos.",
      ],
      steps: [
        ["Instale o Lince", "O RetroBat fica na própria pasta, então um não atrapalha o outro."],
        ["Aponte para a pasta roms do RetroBat", "O Lince separa os jogos dos consoles que conhece."],
        ["Aperte Jogar", "Os saves do RetroBat não são importados, então termine lá os jogos que já começou."],
      ],
      faq: [
        ["O RetroBat roda no Linux?", "Os requisitos do RetroBat listam Windows 10 e 11, de 64 bits. O Lince tem AppImage e pacote .deb."],
        ["O Lince é portátil?", "Não. Ele é instalado no computador. Para uma coleção no pendrive, o RetroBat combina mais."],
        ["Os dois usam as mesmas ROMs?", "Nos consoles que têm em comum, quase sempre. Veja a página de cada console para saber quais arquivos o Lince abre."],
      ],
    },
    es: {
      title: "Alternativa a RetroBat con Party en línea | Lince",
      description:
        "¿RetroBat o Lince? RetroBat convierte un PC con Windows o un USB en una consola retro con cientos de sistemas. Lince es una biblioteca más ligera, funciona en Linux y juega en línea por enlace.",
      h1: "Una alternativa a RetroBat para PC, Linux y jugar en línea",
      lede: "Los dos son gratis y te llevan rápido de las ROM al juego. Cambia lo que hay alrededor.",
      intro:
        "RetroBat es una consola retro completa para Windows: portátil, con temas y una lista enorme de sistemas. Lince es un launcher para el día a día, donde tus juegos de PC están junto a los clásicos y un amigo entra abriendo un enlace.",
      rows: [
        ["Precio", "Gratis", "Gratis"],
        ["Funciona en", "Windows y Linux", "Windows 10 y 11, 64 bits"],
        ["Sistemas", "16 consolas, además de juegos de PC", "Más de 230 consolas y ordenadores"],
        ["Añadir juegos", "Elige cualquier carpeta; los archivos se reconocen", "Pon los archivos en la carpeta de cada sistema"],
        ["Funciona desde un USB", "No está pensado para eso", "Sí, es portátil"],
        ["Aspecto", "Ventana de escritorio y un modo TV", "EmulationStation, con temas y marcos"],
        ["Jugar en línea", "Party: el invitado solo necesita el navegador", "Netplay, desde el menú del juego"],
        ["El móvil como mando", "Sí, con código QR y sin aplicación", "No aparece entre sus funciones"],
      ],
      chooseLince: [
        "Quieres juegos de PC y de consola en una ventana normal del ordenador.",
        "Usas Linux.",
        "Tus amigos no van a instalar un emulador para jugar contigo.",
      ],
      chooseOther: [
        "Quieres una consola retro en un USB para llevarla a cualquier parte.",
        "Juegas a Dreamcast, Saturn, GameCube, Wii u otros sistemas que Lince no tiene.",
        "Te gustan los marcos, shaders y temas alrededor de los juegos antiguos.",
      ],
      steps: [
        ["Instala Lince", "RetroBat vive en su propia carpeta, así que no se estorban."],
        ["Apunta a la carpeta roms de RetroBat", "Lince separa los juegos de las consolas que conoce."],
        ["Pulsa Jugar", "Las partidas de RetroBat no se importan, así que termina allí los juegos que ya empezaste."],
      ],
      faq: [
        ["¿RetroBat funciona en Linux?", "Los requisitos de RetroBat indican Windows 10 y 11, de 64 bits. Lince tiene AppImage y paquete .deb."],
        ["¿Lince es portátil?", "No. Se instala en el ordenador. Para una colección en un USB, RetroBat encaja mejor."],
        ["¿Los dos usan las mismas ROM?", "En las consolas que comparten, casi siempre. Mira la página de cada consola para saber qué archivos abre Lince."],
      ],
    },
  },

  parsec: {
    en: {
      title: "Parsec alternative for retro games with friends | Lince",
      description:
        "Using Parsec just to play couch co-op online? Lince opens the game, invites friends by link and gives each one a controller, without sharing your whole desktop. Free comparison.",
      h1: "A Parsec alternative for playing games with friends",
      lede: "Parsec shares your computer. Lince shares only the game, and already has the emulators and your library.",
      intro:
        "Parsec is an excellent remote desktop, made for work and games at high resolution. If all you want is to play a two-player classic with someone far away, Lince takes fewer steps.",
      rows: [
        ["What it's for", "A game library with online play built in", "Remote access to a whole computer"],
        ["Price", "Free, every feature", "Free for personal use; paid plans for extra features and work"],
        ["What guests see", "Only the game", "The shared desktop"],
        ["How guests join", "An invite link in the browser, no account", "A share link, through Parsec"],
        ["Hosting on", "Windows and Linux (PC games: Windows only)", "Windows 10+ and macOS 10.15+"],
        ["Picture", "Up to 1080p", "Up to 4K, and up to 240 FPS at lower resolutions"],
        ["Players", "Up to 4", "Depends on the game and your computer"],
        ["Emulators and game library", "Included", "Not part of it"],
      ],
      chooseLince: [
        "You mostly play console classics or couch co-op games.",
        "Your friend is on a borrowed computer and can't install anything.",
        "You'd rather not show your desktop.",
      ],
      chooseOther: [
        "You want to control your PC from another place, for work or games.",
        "You need 4K, several monitors or very high frame rates.",
        "You host from a Mac.",
      ],
      steps: [
        ["Install Lince on the PC that has the game", "Only the host needs it."],
        ["Open a Party", "Sign in, start the Party and create an invite link for each friend."],
        ["Play", "Friends use a gamepad, the keyboard or the touch screen. You stay as player 1."],
      ],
      faq: [
        ["Do both players need the game?", "No. It runs on the host's computer, and the guest receives picture and sound."],
        ["Does it work with any PC game?", "No. On Windows it works with games that accept a controller, best in borderless window mode. Games with anti-cheat may refuse it. For full desktop control, use Parsec."],
        ["What internet speed do I need?", "The host's upload matters most, because it sends the video to every guest. Use a network cable if you can. Lince lowers the quality by itself when the connection drops."],
      ],
    },
    "pt-BR": {
      title: "Alternativa ao Parsec para jogar retrô com amigos | Lince",
      description:
        "Usa o Parsec só para jogar co-op de sofá online? O Lince abre o jogo, convida os amigos por link e dá um controle a cada um, sem mostrar a sua área de trabalho. Veja a comparação.",
      h1: "Uma alternativa ao Parsec para jogar com amigos",
      lede: "O Parsec compartilha o computador. O Lince compartilha só o jogo, e já tem os emuladores e a sua biblioteca.",
      intro:
        "O Parsec é um ótimo acesso remoto, feito para trabalho e para jogos em alta resolução. Se você só quer jogar um clássico de dois jogadores com alguém de longe, o Lince pede menos passos.",
      rows: [
        ["Para que serve", "Biblioteca de jogos com partida online incluída", "Acesso remoto ao computador inteiro"],
        ["Preço", "Grátis, com todos os recursos", "Grátis para uso pessoal; planos pagos para extras e trabalho"],
        ["O que o convidado vê", "Só o jogo", "A área de trabalho compartilhada"],
        ["Como o convidado entra", "Por um link no navegador, sem conta", "Por um link, usando o Parsec"],
        ["Anfitrião em", "Windows e Linux (jogos de PC: só Windows)", "Windows 10+ e macOS 10.15+"],
        ["Imagem", "Até 1080p", "Até 4K, e até 240 FPS em resoluções menores"],
        ["Jogadores", "Até 4", "Depende do jogo e do computador"],
        ["Emuladores e biblioteca", "Incluídos", "Não fazem parte"],
      ],
      chooseLince: [
        "Você joga principalmente clássicos de console ou co-op de sofá.",
        "O seu amigo está em um computador emprestado e não pode instalar nada.",
        "Você prefere não mostrar a sua área de trabalho.",
      ],
      chooseOther: [
        "Você quer controlar o seu PC de outro lugar, para trabalhar ou jogar.",
        "Você precisa de 4K, vários monitores ou muitos quadros por segundo.",
        "O anfitrião usa Mac.",
      ],
      steps: [
        ["Instale o Lince no PC que tem o jogo", "Só o anfitrião precisa dele."],
        ["Abra uma Party", "Entre na sua conta, crie a Party e gere um link de convite para cada amigo."],
        ["Joguem", "Os amigos usam controle, teclado ou a tela do celular. Você continua como jogador 1."],
      ],
      faq: [
        ["Os dois precisam ter o jogo?", "Não. Ele roda no computador do anfitrião, e o convidado recebe imagem e som."],
        ["Funciona com qualquer jogo de PC?", "Não. No Windows, funciona com jogos que aceitam controle, de preferência em janela sem borda. Jogos com anti-cheat podem recusar. Para controlar a área de trabalho inteira, use o Parsec."],
        ["Que internet eu preciso?", "O que mais conta é o upload do anfitrião, que manda o vídeo para cada convidado. Use cabo de rede, se puder. O Lince reduz a qualidade sozinho quando a conexão cai."],
      ],
    },
    es: {
      title: "Alternativa a Parsec para jugar retro con amigos | Lince",
      description:
        "¿Usas Parsec solo para jugar cooperativo de sofá en línea? Lince abre el juego, invita a tus amigos por enlace y da un mando a cada uno, sin mostrar tu escritorio. Mira la comparación.",
      h1: "Una alternativa a Parsec para jugar con amigos",
      lede: "Parsec comparte tu ordenador. Lince comparte solo el juego, y ya tiene los emuladores y tu biblioteca.",
      intro:
        "Parsec es un excelente escritorio remoto, hecho para trabajar y jugar en alta resolución. Si solo quieres jugar a un clásico de dos jugadores con alguien que está lejos, Lince pide menos pasos.",
      rows: [
        ["Para qué sirve", "Biblioteca de juegos con juego en línea incluido", "Acceso remoto al ordenador completo"],
        ["Precio", "Gratis, con todas las funciones", "Gratis para uso personal; planes de pago para extras y trabajo"],
        ["Qué ve el invitado", "Solo el juego", "El escritorio compartido"],
        ["Cómo entra el invitado", "Con un enlace en el navegador, sin cuenta", "Con un enlace, a través de Parsec"],
        ["Anfitrión en", "Windows y Linux (juegos de PC: solo Windows)", "Windows 10+ y macOS 10.15+"],
        ["Imagen", "Hasta 1080p", "Hasta 4K, y hasta 240 FPS en resoluciones menores"],
        ["Jugadores", "Hasta 4", "Depende del juego y del ordenador"],
        ["Emuladores y biblioteca", "Incluidos", "No forman parte"],
      ],
      chooseLince: [
        "Juegas sobre todo a clásicos de consola o cooperativos de sofá.",
        "Tu amigo está en un ordenador prestado y no puede instalar nada.",
        "Prefieres no mostrar tu escritorio.",
      ],
      chooseOther: [
        "Quieres controlar tu PC desde otro lugar, para trabajar o jugar.",
        "Necesitas 4K, varios monitores o muchos fotogramas por segundo.",
        "El anfitrión usa Mac.",
      ],
      steps: [
        ["Instala Lince en el PC que tiene el juego", "Solo lo necesita el anfitrión."],
        ["Abre una Party", "Inicia sesión, crea la Party y genera un enlace de invitación para cada amigo."],
        ["A jugar", "Tus amigos usan mando, teclado o la pantalla táctil. Tú sigues siendo el jugador 1."],
      ],
      faq: [
        ["¿Los dos necesitan tener el juego?", "No. Se ejecuta en el ordenador del anfitrión, y el invitado recibe imagen y sonido."],
        ["¿Funciona con cualquier juego de PC?", "No. En Windows funciona con juegos que aceptan mando, mejor en ventana sin bordes. Los juegos con anti-cheat pueden rechazarlo. Para controlar todo el escritorio, usa Parsec."],
        ["¿Qué internet necesito?", "Lo que más cuenta es la subida del anfitrión, que envía el vídeo a cada invitado. Usa cable de red si puedes. Lince baja la calidad solo cuando la conexión empeora."],
      ],
    },
  },
};
