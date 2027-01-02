// Guides about playing: with friends, with a phone, on the TV, on a slow PC,
// on Linux. What they say about Lince comes from the app (docs/PARTY.md,
// src/i18n/en.ts, src-tauri/src/launcher).
import type { Guide } from "./types";

export const playGuides: Guide[] = [
  {
    id: "ps2-online",
    text: {
      en: {
        slug: "play-ps2-games-online-with-friends",
        title: "How to play PS2 games online with friends on PC | Lince",
        description:
          "Play two-player PS2 games with a friend who lives far away. What you need, how to send the invite link, and how to fix lag. Your friend only needs a browser.",
        h1: "How to play PS2 games online with friends",
        lede: "Most PS2 games only have local multiplayer. You can still play them from two different houses.",
        sections: [
          ["How it works", [
            "The game runs on one computer, the host's. Lince sends the picture and sound to your friend and brings their button presses back. To the game, it's as if both controllers were plugged into the same PS2.",
            "That's why it works with games that never had an online mode: fighting games, football, racing, co-op.",
          ]],
          ["What you need", [{ list: [
            "One PC that runs the game well. PS2 emulation is demanding, and the host also sends video.",
            "Your PS2 game as .iso or .chd, and the BIOS copied from your own console.",
            "A free Lince account for the host. Guests with an invite link don't need one.",
            "Good upload speed on the host's side, with a network cable if possible.",
          ] }]],
          ["Step by step", [{ steps: [
            "Install Lince and choose the folder with your PS2 games.",
            "Open the game once by yourself. Lince sets up PCSX2 and asks for the BIOS the first time.",
            "Create a Party and generate an invite link. Each link is good for one seat.",
            "Send the link to your friend. They open it in the browser and connect a controller, or use the keyboard.",
            "In the game, choose the two-player mode. You're player 1 and your friend is player 2.",
          ] }]],
          ["If it lags", [{ list: [
            "Use a network cable on the host's PC. Wi-Fi is the most common cause of stutter.",
            "Close downloads and video calls on both sides.",
            "Lower the Party picture quality. 720p already looks better than the original console did.",
            "If the game is slow for the host too, the problem is the PC, not the internet.",
          ] }]],
        ],
        faq: [
          ["Can four people play a PS2 game?", "A Party has up to four players, but the game has to support them. Many four-player PS2 games expected a multitap accessory, which Lince doesn't turn on by itself."],
          ["Does my friend need the game or the BIOS?", "No. Everything runs on the host's computer."],
          ["Is this the same as PS2's official online?", "No. Some PS2 games had their own online modes through servers. This plays the local multiplayer at a distance."],
        ],
      },
      "pt-BR": {
        slug: "jogar-ps2-online-com-amigos",
        title: "Como jogar PS2 online com amigos no PC | Lince",
        description:
          "Jogue os jogos de PS2 para dois com um amigo que mora longe. Veja o que precisa, como mandar o link de convite e como resolver o lag. O seu amigo só precisa do navegador.",
        h1: "Como jogar PS2 online com amigos",
        lede: "A maioria dos jogos de PS2 só tem multiplayer local. Mesmo assim, dá para jogar cada um na sua casa.",
        sections: [
          ["Como funciona", [
            "O jogo roda em um computador só, o do anfitrião. O Lince manda a imagem e o som para o seu amigo e traz de volta os botões que ele aperta. Para o jogo, é como se os dois controles estivessem ligados no mesmo PS2.",
            "Por isso funciona com jogos que nunca tiveram modo online: luta, futebol, corrida, cooperativo.",
          ]],
          ["O que você precisa", [{ list: [
            "Um PC que rode bem o jogo. Emular PS2 é pesado, e o anfitrião ainda transmite o vídeo.",
            "O seu jogo de PS2 em .iso ou .chd e a BIOS copiada do seu próprio console.",
            "Uma conta grátis do Lince para o anfitrião. Quem entra por link de convite não precisa.",
            "Boa velocidade de upload na casa do anfitrião, de preferência com cabo de rede.",
          ] }]],
          ["Passo a passo", [{ steps: [
            "Instale o Lince e escolha a pasta com os seus jogos de PS2.",
            "Abra o jogo uma vez sozinho. O Lince configura o PCSX2 e pede a BIOS na primeira vez.",
            "Crie uma Party e gere um link de convite. Cada link vale para um lugar.",
            "Mande o link para o seu amigo. Ele abre no navegador e conecta um controle, ou usa o teclado.",
            "No jogo, escolha o modo para dois jogadores. Você é o jogador 1 e o seu amigo, o jogador 2.",
          ] }]],
          ["Se travar", [{ list: [
            "Use cabo de rede no PC do anfitrião. O Wi-Fi é a causa mais comum de travadas.",
            "Feche downloads e chamadas de vídeo nos dois lados.",
            "Baixe a qualidade da imagem da Party. Em 720p, já fica melhor do que no console original.",
            "Se o jogo está lento também para o anfitrião, o problema é o PC, não a internet.",
          ] }]],
        ],
        faq: [
          ["Dá para jogar PS2 em quatro pessoas?", "A Party aceita até quatro jogadores, mas o jogo precisa aceitar também. Muitos jogos de PS2 para quatro pediam o acessório multitap, que o Lince não liga sozinho."],
          ["Meu amigo precisa ter o jogo ou a BIOS?", "Não. Tudo roda no computador do anfitrião."],
          ["É a mesma coisa que o online oficial do PS2?", "Não. Alguns jogos de PS2 tinham modo online próprio, com servidores. Aqui você joga o multiplayer local a distância."],
        ],
      },
      es: {
        slug: "jugar-ps2-online-con-amigos",
        title: "Cómo jugar a PS2 online con amigos en PC | Lince",
        description:
          "Juega a los juegos de PS2 para dos con un amigo que vive lejos. Qué necesitas, cómo enviar el enlace de invitación y cómo arreglar el lag. Tu amigo solo necesita el navegador.",
        h1: "Cómo jugar a PS2 online con amigos",
        lede: "La mayoría de los juegos de PS2 solo tiene multijugador local. Aun así, podéis jugar cada uno desde su casa.",
        sections: [
          ["Cómo funciona", [
            "El juego se ejecuta en un solo ordenador, el del anfitrión. Lince envía la imagen y el sonido a tu amigo y trae de vuelta los botones que pulsa. Para el juego, es como si los dos mandos estuvieran conectados a la misma PS2.",
            "Por eso funciona con juegos que nunca tuvieron modo en línea: lucha, fútbol, carreras, cooperativos.",
          ]],
          ["Qué necesitas", [{ list: [
            "Un PC que ejecute bien el juego. Emular PS2 es exigente, y el anfitrión además transmite vídeo.",
            "Tu juego de PS2 en .iso o .chd y la BIOS copiada de tu propia consola.",
            "Una cuenta gratis de Lince para el anfitrión. Quien entra con un enlace no la necesita.",
            "Buena velocidad de subida en casa del anfitrión, mejor con cable de red.",
          ] }]],
          ["Paso a paso", [{ steps: [
            "Instala Lince y elige la carpeta con tus juegos de PS2.",
            "Abre el juego una vez tú solo. Lince configura PCSX2 y pide la BIOS la primera vez.",
            "Crea una Party y genera un enlace de invitación. Cada enlace vale para un lugar.",
            "Envía el enlace a tu amigo. Lo abre en el navegador y conecta un mando, o usa el teclado.",
            "En el juego, elige el modo para dos jugadores. Tú eres el jugador 1 y tu amigo, el 2.",
          ] }]],
          ["Si va a tirones", [{ list: [
            "Usa cable de red en el PC del anfitrión. El Wi-Fi es la causa más común de los tirones.",
            "Cierra descargas y videollamadas en los dos lados.",
            "Baja la calidad de imagen de la Party. A 720p ya se ve mejor que en la consola original.",
            "Si el juego también va lento para el anfitrión, el problema es el PC, no internet.",
          ] }]],
        ],
        faq: [
          ["¿Se puede jugar a PS2 entre cuatro?", "Una Party admite hasta cuatro jugadores, pero el juego también tiene que admitirlos. Muchos juegos de PS2 para cuatro pedían el accesorio multitap, que Lince no activa por sí solo."],
          ["¿Mi amigo necesita el juego o la BIOS?", "No. Todo se ejecuta en el ordenador del anfitrión."],
          ["¿Es lo mismo que el online oficial de PS2?", "No. Algunos juegos de PS2 tenían su propio modo en línea con servidores. Aquí juegas al multijugador local a distancia."],
        ],
      },
    },
  },
  {
    id: "local-online",
    text: {
      en: {
        slug: "play-local-multiplayer-games-online",
        title: "How to play local multiplayer games online, 3 ways | Lince",
        description:
          "The game only has couch co-op and your friend lives far away? Compare the three ways to play local multiplayer online: streaming, netplay and virtual LAN, and which one to use.",
        h1: "How to play local multiplayer games online",
        lede: "There are three ways to do it. The right one depends on the game and on who's playing with you.",
        sections: [
          ["1. Stream the game", [
            "One person runs the game and the others receive the video and send their controls. It works with almost anything that has local multiplayer, and only the host needs the game.",
            "The cost is a small delay for guests, which grows with distance. Good for co-op, racing, platform and party games. Steam Remote Play Together, Parsec and Lince's Party work this way.",
          ]],
          ["2. Netplay", [
            "Each player runs the same emulator and the same game, and only button presses cross the internet. It can respond better than streaming in old fighting games.",
            "Everyone needs the same version of the emulator and of the game file, and heavier consoles are harder to keep in sync. RetroArch and RetroBat offer it.",
          ]],
          ["3. Virtual LAN", [
            "Some PC games have a local network mode. A virtual LAN program makes distant computers look like they're in the same house.",
            "It only helps games with a LAN option, not those where everyone shares one screen. Each player needs the game.",
          ]],
          ["Which one to choose", [{ list: [
            "Your friend doesn't have the game or can't install anything: stream it.",
            "A 2D fighting game where every frame counts: try netplay first.",
            "An old PC strategy or shooter with LAN mode: virtual LAN.",
            "You don't know which: start with streaming, which takes the least setup.",
          ] }]],
          ["Doing it with Lince", [{ steps: [
            "Add the game to your library and open it.",
            "Create a Party and send each friend an invite link.",
            "They open the link in a browser, pick a name and take their seat, from player 2 to player 4.",
          ] }, "Console games work on Windows and Linux. PC games work in a Party on Windows, if they accept a controller."]],
        ],
        faq: [
          ["Is it free?", "Lince is, including the Party. There's no time limit or paid plan."],
          ["How much delay is normal?", "It depends on the distance and both connections. Friends in the same region usually forget about it. Between continents, prefer slower games."],
          ["Can a guest play on a phone?", "Yes. The invite opens in the phone's browser, with buttons on the screen."],
        ],
      },
      "pt-BR": {
        slug: "jogar-multiplayer-local-online",
        title: "Como jogar multiplayer local online: 3 jeitos | Lince",
        description:
          "O jogo só tem co-op de sofá e o seu amigo mora longe? Compare os três jeitos de jogar multiplayer local pela internet: transmissão, netplay e rede virtual, e saiba qual usar.",
        h1: "Como jogar multiplayer local pela internet",
        lede: "Existem três jeitos. O certo depende do jogo e de quem vai jogar com você.",
        sections: [
          ["1. Transmitir o jogo", [
            "Uma pessoa roda o jogo, e as outras recebem o vídeo e mandam os comandos. Funciona com quase tudo que tem multiplayer local, e só o anfitrião precisa do jogo.",
            "O preço é um pequeno atraso para os convidados, que aumenta com a distância. É bom para cooperativo, corrida, plataforma e jogos de festa. O Steam Remote Play Together, o Parsec e a Party do Lince funcionam assim.",
          ]],
          ["2. Netplay", [
            "Cada jogador roda o mesmo emulador e o mesmo jogo, e só os botões passam pela internet. Em jogos de luta antigos, pode responder melhor do que a transmissão.",
            "Todos precisam da mesma versão do emulador e do arquivo do jogo, e consoles mais pesados são difíceis de manter sincronizados. O RetroArch e o RetroBat têm netplay.",
          ]],
          ["3. Rede virtual", [
            "Alguns jogos de PC têm modo de rede local. Um programa de rede virtual faz computadores distantes parecerem estar na mesma casa.",
            "Só ajuda em jogos com opção de LAN, não nos que dividem a mesma tela. Cada jogador precisa ter o jogo.",
          ]],
          ["Qual escolher", [{ list: [
            "O seu amigo não tem o jogo ou não pode instalar nada: transmissão.",
            "Jogo de luta 2D em que cada quadro conta: tente o netplay primeiro.",
            "Jogo antigo de estratégia ou tiro com modo LAN: rede virtual.",
            "Não sabe qual: comece pela transmissão, que pede menos configuração.",
          ] }]],
          ["Como fazer com o Lince", [{ steps: [
            "Adicione o jogo à biblioteca e abra.",
            "Crie uma Party e mande um link de convite para cada amigo.",
            "Eles abrem o link no navegador, escolhem um nome e ocupam um lugar, do jogador 2 ao 4.",
          ] }, "Jogos de console funcionam no Windows e no Linux. Jogos de PC funcionam na Party pelo Windows, se aceitarem controle."]],
        ],
        faq: [
          ["É grátis?", "O Lince é, incluindo a Party. Não há limite de tempo nem plano pago."],
          ["Quanto atraso é normal?", "Depende da distância e das duas conexões. Amigos na mesma região costumam esquecer que ele existe. Entre continentes, prefira jogos mais lentos."],
          ["O convidado pode jogar pelo celular?", "Sim. O convite abre no navegador do celular, com botões na tela."],
        ],
      },
      es: {
        slug: "jugar-multijugador-local-online",
        title: "Cómo jugar multijugador local online: 3 formas | Lince",
        description:
          "¿El juego solo tiene cooperativo de sofá y tu amigo vive lejos? Compara las tres formas de jugar multijugador local por internet: transmisión, netplay y red virtual, y cuál usar.",
        h1: "Cómo jugar multijugador local por internet",
        lede: "Hay tres formas. La correcta depende del juego y de quién juega contigo.",
        sections: [
          ["1. Transmitir el juego", [
            "Una persona ejecuta el juego y las demás reciben el vídeo y envían sus controles. Funciona con casi todo lo que tiene multijugador local, y solo el anfitrión necesita el juego.",
            "El precio es un pequeño retraso para los invitados, que crece con la distancia. Va bien en cooperativos, carreras, plataformas y juegos de fiesta. Steam Remote Play Together, Parsec y la Party de Lince funcionan así.",
          ]],
          ["2. Netplay", [
            "Cada jugador ejecuta el mismo emulador y el mismo juego, y solo los botones viajan por internet. En juegos de lucha antiguos puede responder mejor que la transmisión.",
            "Todos necesitan la misma versión del emulador y del archivo del juego, y las consolas más pesadas son difíciles de mantener sincronizadas. RetroArch y RetroBat lo ofrecen.",
          ]],
          ["3. Red virtual", [
            "Algunos juegos de PC tienen modo de red local. Un programa de red virtual hace que ordenadores lejanos parezcan estar en la misma casa.",
            "Solo ayuda en juegos con opción de LAN, no en los que comparten una pantalla. Cada jugador necesita el juego.",
          ]],
          ["Cuál elegir", [{ list: [
            "Tu amigo no tiene el juego o no puede instalar nada: transmisión.",
            "Un juego de lucha 2D donde cada fotograma cuenta: prueba primero el netplay.",
            "Un juego antiguo de estrategia o disparos con modo LAN: red virtual.",
            "No sabes cuál: empieza por la transmisión, que pide menos configuración.",
          ] }]],
          ["Cómo hacerlo con Lince", [{ steps: [
            "Añade el juego a tu biblioteca y ábrelo.",
            "Crea una Party y envía un enlace de invitación a cada amigo.",
            "Abren el enlace en el navegador, eligen un nombre y ocupan un lugar, del jugador 2 al 4.",
          ] }, "Los juegos de consola funcionan en Windows y Linux. Los de PC funcionan en una Party en Windows, si aceptan mando."]],
        ],
        faq: [
          ["¿Es gratis?", "Lince sí, incluida la Party. No hay límite de tiempo ni plan de pago."],
          ["¿Cuánto retraso es normal?", "Depende de la distancia y de las dos conexiones. Amigos de la misma región suelen olvidarse de él. Entre continentes, mejor juegos más lentos."],
          ["¿El invitado puede jugar desde el móvil?", "Sí. La invitación se abre en el navegador del móvil, con botones en la pantalla."],
        ],
      },
    },
  },
  {
    id: "phone-controller",
    text: {
      en: {
        slug: "use-phone-as-pc-controller",
        title: "How to use your phone as a PC game controller, no app | Lince",
        description:
          "Short one controller? Turn your phone into a gamepad for emulators and PC games by scanning a QR code. No app to install, up to four players. Includes fixes when it won't connect.",
        h1: "How to use your phone as a game controller on PC",
        lede: "Friends came over and there's only one controller? Their phones will do, without installing anything.",
        sections: [
          ["Before you start", [{ list: [
            "The phone and the PC must be on the same Wi-Fi network.",
            "Prefer the 5 GHz network, which has less interference.",
            "The phone only needs a browser. iPhone and Android both work.",
          ] }]],
          ["Connect the phone", [{ steps: [
            "Open Lince on the PC and choose to play on your phone. A QR code appears.",
            "Point the phone's camera at the code and open the address.",
            "Pick a player. Player 1 stays with the computer's controller or keyboard.",
            "Hold the phone sideways. The buttons of the console show up on the screen.",
          ] }, "Repeat with other phones: up to four people can play on the same PC. The phone also shows the game, so you can play away from the monitor."]],
          ["If the phone won't connect", [{ list: [
            "Windows asks on first use whether Lince can use the network. Allow it on private networks.",
            "Check that your Wi-Fi is marked as Private in Windows. On a Public network, Windows blocks the phone.",
            "Turn off mobile data and any VPN on the phone.",
            "Guest Wi-Fi networks often keep devices apart. Use the main one.",
          ] }]],
          ["When a real controller is better", [
            "A touch screen has no buttons to feel. It's great for turn-based games, party games and as the second controller. For hard platformers and fighting games, give the real controller to whoever needs it most.",
          ]],
        ],
        faq: [
          ["Does it work with PC games or only emulators?", "Both on Windows. For PC games the phone acts as an Xbox 360 controller, so the game must accept one. On Linux it works with console games."],
          ["Does it work away from home?", "Not this way, which needs the same Wi-Fi. For friends somewhere else, use a Party invite link."],
          ["Do I need an account?", "No. Playing with phones on your own Wi-Fi doesn't ask for one."],
        ],
      },
      "pt-BR": {
        slug: "usar-celular-como-controle-no-pc",
        title: "Como usar o celular como controle no PC, sem app | Lince",
        description:
          "Faltou controle? Transforme o celular em controle para emuladores e jogos de PC lendo um QR code. Sem instalar aplicativo, para até quatro jogadores. Veja também o que fazer se não conectar.",
        h1: "Como usar o celular como controle no PC",
        lede: "A galera chegou e só tem um controle? O celular de cada um resolve, sem instalar nada.",
        sections: [
          ["Antes de começar", [{ list: [
            "O celular e o PC precisam estar na mesma rede Wi-Fi.",
            "Prefira a rede de 5 GHz, que sofre menos interferência.",
            "O celular só precisa do navegador. Funciona no iPhone e no Android.",
          ] }]],
          ["Conecte o celular", [{ steps: [
            "Abra o Lince no PC e escolha jogar no celular. Aparece um QR code.",
            "Aponte a câmera do celular para o código e abra o endereço.",
            "Escolha um jogador. O jogador 1 fica com o controle ou o teclado do computador.",
            "Vire o celular de lado. Os botões do console aparecem na tela.",
          ] }, "Repita com outros celulares: até quatro pessoas jogam no mesmo PC. O celular também mostra o jogo, então dá para jogar longe do monitor."]],
          ["Se o celular não conectar", [{ list: [
            "Na primeira vez, o Windows pergunta se o Lince pode usar a rede. Permita em redes privadas.",
            "Veja se o seu Wi-Fi está marcado como rede Privada no Windows. Em rede Pública, o Windows bloqueia o celular.",
            "Desligue os dados móveis e qualquer VPN no celular.",
            "Redes de visitante costumam separar os aparelhos. Use a principal.",
          ] }]],
          ["Quando o controle de verdade é melhor", [
            "Na tela não dá para sentir os botões. O celular é ótimo em jogos de turno, jogos de festa e como segundo controle. Em plataforma difícil e luta, deixe o controle de verdade com quem mais precisa.",
          ]],
        ],
        faq: [
          ["Funciona com jogos de PC ou só com emuladores?", "Com os dois, no Windows. Nos jogos de PC, o celular funciona como um controle de Xbox 360, então o jogo precisa aceitar controle. No Linux, funciona com jogos de console."],
          ["Funciona fora de casa?", "Deste jeito não, porque precisa do mesmo Wi-Fi. Para amigos em outro lugar, use o link de convite da Party."],
          ["Preciso de conta?", "Não. Jogar com celulares no seu Wi-Fi não pede conta."],
        ],
      },
      es: {
        slug: "usar-movil-como-mando-en-pc",
        title: "Cómo usar el móvil como mando en PC, sin app | Lince",
        description:
          "¿Te falta un mando? Convierte el móvil en mando para emuladores y juegos de PC escaneando un código QR. Sin instalar nada, para hasta cuatro jugadores. Con soluciones si no conecta.",
        h1: "Cómo usar el móvil como mando en PC",
        lede: "¿Llegaron tus amigos y solo hay un mando? El móvil de cada uno sirve, sin instalar nada.",
        sections: [
          ["Antes de empezar", [{ list: [
            "El móvil y el PC tienen que estar en la misma red Wi-Fi.",
            "Mejor la red de 5 GHz, que tiene menos interferencias.",
            "El móvil solo necesita el navegador. Funciona en iPhone y Android.",
          ] }]],
          ["Conecta el móvil", [{ steps: [
            "Abre Lince en el PC y elige jugar en el móvil. Aparece un código QR.",
            "Apunta la cámara del móvil al código y abre la dirección.",
            "Elige un jugador. El jugador 1 se queda con el mando o el teclado del ordenador.",
            "Gira el móvil. Los botones de la consola aparecen en la pantalla.",
          ] }, "Repite con otros móviles: hasta cuatro personas juegan en el mismo PC. El móvil también muestra el juego, así que puedes jugar lejos del monitor."]],
          ["Si el móvil no conecta", [{ list: [
            "La primera vez, Windows pregunta si Lince puede usar la red. Permítelo en redes privadas.",
            "Comprueba que tu Wi-Fi esté marcado como red Privada en Windows. En una red Pública, Windows bloquea el móvil.",
            "Desactiva los datos móviles y cualquier VPN en el móvil.",
            "Las redes de invitados suelen aislar los dispositivos. Usa la principal.",
          ] }]],
          ["Cuándo es mejor un mando de verdad", [
            "En la pantalla no se sienten los botones. El móvil va genial en juegos por turnos, juegos de fiesta y como segundo mando. En plataformas difíciles y lucha, deja el mando real a quien más lo necesite.",
          ]],
        ],
        faq: [
          ["¿Funciona con juegos de PC o solo con emuladores?", "Con los dos, en Windows. En los juegos de PC el móvil actúa como un mando de Xbox 360, así que el juego debe aceptarlo. En Linux funciona con juegos de consola."],
          ["¿Funciona fuera de casa?", "De esta forma no, porque necesita el mismo Wi-Fi. Para amigos en otro lugar, usa el enlace de invitación de la Party."],
          ["¿Necesito una cuenta?", "No. Jugar con móviles en tu Wi-Fi no la pide."],
        ],
      },
    },
  },
  {
    id: "low-end",
    text: {
      en: {
        slug: "best-emulators-for-low-end-pc",
        title: "Emulators for a low-end PC: what will run on yours | Lince",
        description:
          "Old laptop or weak PC? See which consoles you can emulate, from NES to PS3, the real requirements for PS2, and six settings that make games faster.",
        h1: "Emulators for a low-end PC: what will run on yours",
        lede: "A weak PC runs more than you'd think. The secret is choosing the right console.",
        sections: [
          ["Runs on almost anything", [
            "NES, Master System, Mega Drive, Game Gear, Game Boy, Game Boy Color, Game Boy Advance and Super Nintendo. A ten-year-old office laptop is enough.",
            "PlayStation 1 comes right after. Lince uses PCSX ReARMed, a light emulator made for modest machines.",
          ]],
          ["Worth trying", [
            "Nintendo 64, Nintendo DS and PSP. They usually run on laptops with integrated graphics, though a few heavy games may slow down. Keep the original resolution.",
          ]],
          ["Needs a better PC: PS2", [
            "The PCSX2 team lists these as the minimum:",
            { list: [
              "Processor with SSE4.1 and two cores, around an Intel Core i7-2760QM or AMD FX-8350.",
              "Graphics at the level of a GeForce GT 720 or Radeon HD 7610M.",
              "8 GB of memory and Windows 10.",
            ] },
            "That's the floor: lighter games will run, and the demanding ones won't. For comfort, they suggest a Core i7-4790 or Ryzen 5 1600 with a GTX 1650.",
          ]],
          ["Forget it for now: PS3 and Switch", [
            "Both need a recent processor with many cores and a dedicated graphics card. On a weak PC, they only bring frustration.",
          ]],
          ["Six ways to gain speed", [{ steps: [
            "Plug in the charger. Many laptops cut speed on battery.",
            "Choose the High performance power mode in Windows.",
            "Close the browser. It's often what uses the most memory.",
            "Lower the internal resolution to the console's original.",
            "Update the graphics driver from the maker's site.",
            "Keep the games on an SSD if you have one. It helps loading, not frame rate.",
          ] }]],
        ],
        faq: [
          ["What's the lightest emulator?", "It depends on the console. Lince picks one for each: Snes9x for Super Nintendo, mGBA for Game Boy Advance and PCSX ReARMed for PS1, all light."],
          ["Can I run PS2 with 4 GB of memory?", "PCSX2 asks for 8 GB. With 4 GB some light games may open, but expect stutter."],
          ["Can I test before installing?", "Yes. Lince has a web version that runs the lighter consoles in the browser. If it's smooth there, the desktop app will be too."],
        ],
      },
      "pt-BR": {
        slug: "emuladores-para-pc-fraco",
        title: "Emuladores para PC fraco: o que roda no seu | Lince",
        description:
          "Notebook antigo ou PC fraco? Veja quais consoles dá para emular, do NES ao PS3, os requisitos reais do PS2 e seis ajustes que deixam os jogos mais rápidos.",
        h1: "Emuladores para PC fraco: o que roda no seu",
        lede: "Um PC fraco roda mais do que parece. O segredo é escolher o console certo.",
        sections: [
          ["Roda em quase tudo", [
            "NES, Master System, Mega Drive, Game Gear, Game Boy, Game Boy Color, Game Boy Advance e Super Nintendo. Um notebook de escritório com dez anos dá conta.",
            "O PlayStation 1 vem logo depois. O Lince usa o PCSX ReARMed, um emulador leve, feito para máquinas modestas.",
          ]],
          ["Vale tentar", [
            "Nintendo 64, Nintendo DS e PSP. Costumam rodar em notebooks com vídeo integrado, mas alguns jogos pesados podem ficar lentos. Mantenha a resolução original.",
          ]],
          ["Pede um PC melhor: PS2", [
            "A equipe do PCSX2 lista este mínimo:",
            { list: [
              "Processador com SSE4.1 e dois núcleos, no nível de um Intel Core i7-2760QM ou AMD FX-8350.",
              "Vídeo no nível de uma GeForce GT 720 ou Radeon HD 7610M.",
              "8 GB de memória e Windows 10.",
            ] },
            "Isso é o piso: os jogos leves rodam, e os pesados não. Para jogar com folga, eles sugerem um Core i7-4790 ou Ryzen 5 1600 com uma GTX 1650.",
          ]],
          ["Esqueça por enquanto: PS3 e Switch", [
            "Os dois pedem processador recente com vários núcleos e placa de vídeo dedicada. Em PC fraco, só trazem frustração.",
          ]],
          ["Seis jeitos de ganhar velocidade", [{ steps: [
            "Ligue o carregador. Muitos notebooks reduzem a velocidade na bateria.",
            "Escolha o modo de energia Alto desempenho no Windows.",
            "Feche o navegador. Muitas vezes é ele que mais usa memória.",
            "Baixe a resolução interna para a original do console.",
            "Atualize o driver de vídeo pelo site do fabricante.",
            "Deixe os jogos em um SSD, se tiver. Ajuda no carregamento, não nos quadros por segundo.",
          ] }]],
        ],
        faq: [
          ["Qual é o emulador mais leve?", "Depende do console. O Lince escolhe um para cada: Snes9x no Super Nintendo, mGBA no Game Boy Advance e PCSX ReARMed no PS1, todos leves."],
          ["Dá para rodar PS2 com 4 GB de memória?", "O PCSX2 pede 8 GB. Com 4 GB, alguns jogos leves podem abrir, mas espere travadas."],
          ["Dá para testar antes de instalar?", "Sim. O Lince tem uma versão web que roda os consoles mais leves no navegador. Se ficar fluido ali, no aplicativo também vai ficar."],
        ],
      },
      es: {
        slug: "emuladores-para-pc-de-bajos-recursos",
        title: "Emuladores para PC de bajos recursos: qué funciona | Lince",
        description:
          "¿Portátil viejo o PC de bajos recursos? Mira qué consolas puedes emular, de NES a PS3, los requisitos reales de PS2 y seis ajustes que aceleran los juegos.",
        h1: "Emuladores para PC de bajos recursos: qué funciona en el tuyo",
        lede: "Un PC modesto puede con más de lo que parece. El secreto es elegir la consola adecuada.",
        sections: [
          ["Funciona en casi todo", [
            "NES, Master System, Mega Drive, Game Gear, Game Boy, Game Boy Color, Game Boy Advance y Super Nintendo. Basta un portátil de oficina con diez años.",
            "La PlayStation 1 viene justo después. Lince usa PCSX ReARMed, un emulador ligero hecho para equipos modestos.",
          ]],
          ["Vale la pena probar", [
            "Nintendo 64, Nintendo DS y PSP. Suelen funcionar en portátiles con gráficos integrados, aunque algunos juegos pesados pueden ir lentos. Mantén la resolución original.",
          ]],
          ["Pide un PC mejor: PS2", [
            "El equipo de PCSX2 indica este mínimo:",
            { list: [
              "Procesador con SSE4.1 y dos núcleos, al nivel de un Intel Core i7-2760QM o AMD FX-8350.",
              "Gráficos al nivel de una GeForce GT 720 o Radeon HD 7610M.",
              "8 GB de memoria y Windows 10.",
            ] },
            "Ese es el suelo: los juegos ligeros funcionan y los pesados no. Para ir con holgura, sugieren un Core i7-4790 o Ryzen 5 1600 con una GTX 1650.",
          ]],
          ["Olvídalo por ahora: PS3 y Switch", [
            "Las dos piden un procesador reciente con varios núcleos y una tarjeta gráfica dedicada. En un PC modesto solo traen frustración.",
          ]],
          ["Seis formas de ganar velocidad", [{ steps: [
            "Conecta el cargador. Muchos portátiles bajan la velocidad con batería.",
            "Elige el modo de energía Alto rendimiento en Windows.",
            "Cierra el navegador. A menudo es lo que más memoria usa.",
            "Baja la resolución interna a la original de la consola.",
            "Actualiza el controlador gráfico desde la web del fabricante.",
            "Guarda los juegos en un SSD si tienes. Ayuda en las cargas, no en los fotogramas.",
          ] }]],
        ],
        faq: [
          ["¿Cuál es el emulador más ligero?", "Depende de la consola. Lince elige uno para cada una: Snes9x en Super Nintendo, mGBA en Game Boy Advance y PCSX ReARMed en PS1, todos ligeros."],
          ["¿Puedo ejecutar PS2 con 4 GB de memoria?", "PCSX2 pide 8 GB. Con 4 GB algunos juegos ligeros pueden abrirse, pero espera tirones."],
          ["¿Puedo probar antes de instalar?", "Sí. Lince tiene una versión web que ejecuta las consolas más ligeras en el navegador. Si ahí va fluido, en la aplicación también irá."],
        ],
      },
    },
  },
  {
    id: "linux",
    text: {
      en: {
        slug: "emulators-on-linux",
        title: "How to play console games on Linux, NES to PS3 | Lince",
        description:
          "Play NES, SNES, PS1, PS2, PSP and PS3 games on Linux without setting up each emulator. AppImage or .deb, controller permissions, Wine for PC games and common fixes.",
        h1: "How to play console games on Linux",
        lede: "Good emulators have run on Linux for years. What takes time is installing and configuring each one.",
        sections: [
          ["Two ways to do it", [
            "You can install each emulator from your distribution or Flathub: PCSX2 for PS2, RPCS3 for PS3, PPSSPP for PSP, RetroArch for older consoles. You get full control, and you configure each one.",
            "Or you can use a launcher that handles them. That's what Lince does, and it's the path below.",
          ]],
          ["AppImage or .deb?", [{ list: [
            "Ubuntu, Debian, Mint and relatives: the .deb installs like any other program.",
            "Fedora, Arch, openSUSE and others: the AppImage runs without installing.",
          ] }, "To open an AppImage, allow it to run first, in the file's properties or in the terminal:", { code: "chmod +x Lince*.AppImage\n./Lince*.AppImage" }]],
          ["First game", [{ steps: [
            "Open Lince and choose the folder with your games.",
            "Press Play. For consoles up to the PS1 era and for PSP, the emulator sets itself up.",
            "For PS2, install PCSX2 from the Emulators page and add your console's BIOS.",
            "For PS3, RPCS3 installs itself and downloads Sony's official firmware.",
          ] }]],
          ["Windows games", [
            "PC games made for Windows open through Wine. Install it from your distribution first. Games from Steam are usually better opened by Steam, which brings Proton.",
          ]],
          ["Common problems", [{ list: [
            "AppImage doesn't open: some distributions need the FUSE 2 library, called libfuse2 on Ubuntu.",
            "Controller not found: disconnect, close other programs that use it, such as Steam, and connect it again.",
            "Slow PS2 or PS3 games: check that your graphics driver supports Vulkan.",
          ] }]],
        ],
        faq: [
          ["Is anything missing from Lince on Linux?", "One thing: playing PC games in a Party or on the phone works only on Windows. Console games work in both."],
          ["Does it work on the Steam Deck?", "The AppImage is a general Linux build, not one made for the Deck. For that device, ES-DE has a dedicated version."],
          ["Is it free?", "Yes, and the code is open under the MIT license."],
        ],
      },
      "pt-BR": {
        slug: "emuladores-no-linux",
        title: "Como jogar jogos de console no Linux: NES ao PS3 | Lince",
        description:
          "Jogue NES, SNES, PS1, PS2, PSP e PS3 no Linux sem configurar cada emulador. AppImage ou .deb, Wine para jogos de PC e solução para os problemas mais comuns.",
        h1: "Como jogar jogos de console no Linux",
        lede: "Bons emuladores rodam no Linux há anos. O que toma tempo é instalar e configurar cada um.",
        sections: [
          ["Dois caminhos", [
            "Você pode instalar cada emulador pela sua distribuição ou pelo Flathub: PCSX2 para PS2, RPCS3 para PS3, PPSSPP para PSP, RetroArch para os mais antigos. Você controla tudo, e configura cada um.",
            "Ou pode usar um launcher que cuida deles. É o que o Lince faz, e é o caminho abaixo.",
          ]],
          ["AppImage ou .deb?", [{ list: [
            "Ubuntu, Debian, Mint e parentes: o .deb se instala como qualquer programa.",
            "Fedora, Arch, openSUSE e outras: o AppImage roda sem instalar.",
          ] }, "Para abrir um AppImage, primeiro permita a execução, nas propriedades do arquivo ou no terminal:", { code: "chmod +x Lince*.AppImage\n./Lince*.AppImage" }]],
          ["O primeiro jogo", [{ steps: [
            "Abra o Lince e escolha a pasta dos seus jogos.",
            "Aperte Jogar. Nos consoles até a época do PS1 e no PSP, o emulador se configura sozinho.",
            "Para PS2, instale o PCSX2 na página Emuladores e adicione a BIOS do seu console.",
            "Para PS3, o RPCS3 se instala e baixa o firmware oficial da Sony.",
          ] }]],
          ["Jogos de Windows", [
            "Jogos de PC feitos para Windows abrem pelo Wine. Instale-o antes, pela sua distribuição. Jogos da Steam costumam funcionar melhor pela própria Steam, que traz o Proton.",
          ]],
          ["Problemas comuns", [{ list: [
            "O AppImage não abre: algumas distribuições precisam da biblioteca FUSE 2, chamada libfuse2 no Ubuntu.",
            "O controle não aparece: desconecte, feche outros programas que usam ele, como a Steam, e conecte de novo.",
            "PS2 ou PS3 lentos: veja se o seu driver de vídeo tem suporte a Vulkan.",
          ] }]],
        ],
        faq: [
          ["Falta alguma coisa no Lince para Linux?", "Uma: jogar jogos de PC na Party ou no celular só funciona no Windows. Os jogos de console funcionam nos dois."],
          ["Funciona no Steam Deck?", "O AppImage é uma versão geral para Linux, não uma feita para o Deck. Para ele, o ES-DE tem uma versão própria."],
          ["É grátis?", "Sim, e o código é aberto sob a licença MIT."],
        ],
      },
      es: {
        slug: "emuladores-en-linux",
        title: "Cómo jugar a juegos de consola en Linux: NES a PS3 | Lince",
        description:
          "Juega a NES, SNES, PS1, PS2, PSP y PS3 en Linux sin configurar cada emulador. AppImage o .deb, Wine para juegos de PC y soluciones a los problemas más comunes.",
        h1: "Cómo jugar a juegos de consola en Linux",
        lede: "Hace años que hay buenos emuladores en Linux. Lo que lleva tiempo es instalar y configurar cada uno.",
        sections: [
          ["Dos caminos", [
            "Puedes instalar cada emulador desde tu distribución o Flathub: PCSX2 para PS2, RPCS3 para PS3, PPSSPP para PSP, RetroArch para las más antiguas. Lo controlas todo, y configuras cada uno.",
            "O puedes usar un launcher que se encargue. Es lo que hace Lince, y es el camino de abajo.",
          ]],
          ["¿AppImage o .deb?", [{ list: [
            "Ubuntu, Debian, Mint y parecidas: el .deb se instala como cualquier programa.",
            "Fedora, Arch, openSUSE y otras: el AppImage funciona sin instalar.",
          ] }, "Para abrir un AppImage, primero permite su ejecución, en las propiedades del archivo o en la terminal:", { code: "chmod +x Lince*.AppImage\n./Lince*.AppImage" }]],
          ["El primer juego", [{ steps: [
            "Abre Lince y elige la carpeta de tus juegos.",
            "Pulsa Jugar. En las consolas hasta la época de PS1 y en PSP, el emulador se configura solo.",
            "Para PS2, instala PCSX2 en la página Emuladores y añade la BIOS de tu consola.",
            "Para PS3, RPCS3 se instala y descarga el firmware oficial de Sony.",
          ] }]],
          ["Juegos de Windows", [
            "Los juegos de PC hechos para Windows se abren con Wine. Instálalo antes desde tu distribución. Los juegos de Steam suelen ir mejor desde la propia Steam, que incluye Proton.",
          ]],
          ["Problemas comunes", [{ list: [
            "El AppImage no se abre: algunas distribuciones necesitan la biblioteca FUSE 2, llamada libfuse2 en Ubuntu.",
            "No aparece el mando: desconéctalo, cierra otros programas que lo usen, como Steam, y vuelve a conectarlo.",
            "PS2 o PS3 van lentos: comprueba que tu controlador gráfico sea compatible con Vulkan.",
          ] }]],
        ],
        faq: [
          ["¿Le falta algo a Lince en Linux?", "Una cosa: jugar a juegos de PC en la Party o en el móvil solo funciona en Windows. Los de consola funcionan en los dos."],
          ["¿Funciona en Steam Deck?", "El AppImage es una versión general para Linux, no una hecha para la Deck. Para ella, ES-DE tiene una versión propia."],
          ["¿Es gratis?", "Sí, y el código es abierto bajo la licencia MIT."],
        ],
      },
    },
  },
  {
    id: "tv-console",
    text: {
      en: {
        slug: "turn-pc-into-retro-console",
        title: "How to turn an old PC into a retro console for the TV | Lince",
        description:
          "Use a spare PC or laptop as a retro console in the living room: cables, controllers, picture settings and a full-screen menu you control from the couch. Free, step by step.",
        h1: "How to turn an old PC into a retro console",
        lede: "That laptop in the drawer can become the living room's favorite console. It takes an HDMI cable and a controller.",
        sections: [
          ["What to gather", [{ list: [
            "A PC or laptop with HDMI output. For consoles up to the PS1, almost any will do.",
            "An HDMI cable long enough to reach the TV.",
            "One or two controllers. Xbox and PlayStation ones work by cable or Bluetooth.",
            "Your games in one folder, on the computer itself or on an external drive.",
          ] }]],
          ["Set it up", [{ steps: [
            "Connect the PC to the TV and turn on the TV's Game mode. It reduces the delay between button and picture.",
            "In Windows, press Win + P and choose to show only on the second screen.",
            "Send the sound to the TV: click the speaker icon and pick the HDMI output.",
            "Install Lince and choose the games folder.",
            "In Settings, turn on starting with the system, so it's ready when the PC turns on.",
            "Open Big Picture. From here on you only need the controller.",
          ] }]],
          ["On a laptop, keep it awake with the lid closed", [
            "In the Control Panel's power options, set closing the lid to do nothing while plugged in. Leave space around the laptop for air, because many breathe through the keyboard.",
          ]],
          ["Make the old picture look right", [
            "Consoles up to the PS2 were mostly made for 4:3 TVs. Keep the black bars on the sides: stretching makes everyone look wide. If the TV cuts off the edges, look for an option called Just Scan, Screen Fit or 1:1.",
          ]],
          ["Short a controller?", [
            "Phones on the same Wi-Fi can be controllers 2, 3 and 4, by scanning a QR code.",
          ]],
        ],
        faq: [
          ["Do I need a Raspberry Pi?", "No. A used PC is often more powerful. The Pi wins in size and power use."],
          ["Can I use only the controller, without a keyboard?", "To browse and play, yes. Keep a keyboard nearby for Windows updates and the first setup."],
          ["Would a system made only for this be better?", "Batocera and similar systems replace Windows and start straight into the games. They're a good choice if the PC won't be used for anything else."],
        ],
      },
      "pt-BR": {
        slug: "transformar-pc-em-console-retro",
        title: "Como transformar um PC velho em console retrô na TV | Lince",
        description:
          "Use um PC ou notebook parado como console retrô na sala: cabos, controles, ajustes de imagem e um menu em tela cheia para usar do sofá. Grátis e passo a passo.",
        h1: "Como transformar um PC velho em console retrô",
        lede: "Aquele notebook na gaveta pode virar o console favorito da sala. Bastam um cabo HDMI e um controle.",
        sections: [
          ["O que separar", [{ list: [
            "Um PC ou notebook com saída HDMI. Para consoles até o PS1, quase qualquer um serve.",
            "Um cabo HDMI que alcance a TV.",
            "Um ou dois controles. Os de Xbox e PlayStation funcionam por cabo ou Bluetooth.",
            "Os seus jogos em uma pasta, no próprio computador ou em um HD externo.",
          ] }]],
          ["Monte tudo", [{ steps: [
            "Ligue o PC na TV e ative o Modo Jogo da TV. Ele reduz o atraso entre o botão e a imagem.",
            "No Windows, aperte Win + P e escolha mostrar só na segunda tela.",
            "Mande o som para a TV: clique no ícone de som e escolha a saída HDMI.",
            "Instale o Lince e escolha a pasta dos jogos.",
            "Em Configurações, ative iniciar com o sistema, para ele estar pronto quando o PC ligar.",
            "Abra o Big Picture. Daqui em diante, só o controle basta.",
          ] }]],
          ["No notebook, mantenha ligado com a tampa fechada", [
            "Nas opções de energia do Painel de Controle, escolha não fazer nada ao fechar a tampa quando estiver na tomada. Deixe espaço em volta do notebook, porque muitos respiram pelo teclado.",
          ]],
          ["Deixe a imagem antiga certa", [
            "Os consoles até o PS2 foram feitos, na maioria, para TVs 4:3. Deixe as barras pretas dos lados: esticar a imagem deixa todo mundo largo. Se a TV corta as bordas, procure uma opção chamada Just Scan, Ajustar à tela ou 1:1.",
          ]],
          ["Faltou controle?", [
            "Celulares no mesmo Wi-Fi podem ser os controles 2, 3 e 4, lendo um QR code.",
          ]],
        ],
        faq: [
          ["Preciso de um Raspberry Pi?", "Não. Um PC usado costuma ser mais potente. O Pi ganha em tamanho e consumo de energia."],
          ["Dá para usar só o controle, sem teclado?", "Para navegar e jogar, sim. Tenha um teclado por perto para atualizações do Windows e a primeira configuração."],
          ["Um sistema feito só para isso seria melhor?", "O Batocera e sistemas parecidos substituem o Windows e já ligam nos jogos. São uma boa escolha se o PC não vai servir para mais nada."],
        ],
      },
      es: {
        slug: "convertir-pc-en-consola-retro",
        title: "Cómo convertir un PC viejo en consola retro para la tele | Lince",
        description:
          "Usa un PC o portátil que no usas como consola retro en el salón: cables, mandos, ajustes de imagen y un menú a pantalla completa desde el sofá. Gratis y paso a paso.",
        h1: "Cómo convertir un PC viejo en consola retro",
        lede: "Ese portátil del cajón puede ser la consola favorita del salón. Basta un cable HDMI y un mando.",
        sections: [
          ["Qué necesitas", [{ list: [
            "Un PC o portátil con salida HDMI. Para consolas hasta la PS1, casi cualquiera sirve.",
            "Un cable HDMI que llegue a la tele.",
            "Uno o dos mandos. Los de Xbox y PlayStation funcionan por cable o Bluetooth.",
            "Tus juegos en una carpeta, en el propio ordenador o en un disco externo.",
          ] }]],
          ["Móntalo", [{ steps: [
            "Conecta el PC a la tele y activa el Modo Juego de la tele. Reduce el retraso entre el botón y la imagen.",
            "En Windows, pulsa Win + P y elige mostrar solo en la segunda pantalla.",
            "Envía el sonido a la tele: haz clic en el icono del altavoz y elige la salida HDMI.",
            "Instala Lince y elige la carpeta de los juegos.",
            "En Configuración, activa iniciar con el sistema, para que esté listo al encender el PC.",
            "Abre Big Picture. A partir de aquí solo necesitas el mando.",
          ] }]],
          ["En un portátil, que siga encendido con la tapa cerrada", [
            "En las opciones de energía del Panel de control, elige no hacer nada al cerrar la tapa cuando está enchufado. Deja espacio alrededor del portátil, porque muchos respiran por el teclado.",
          ]],
          ["Que la imagen antigua se vea bien", [
            "Las consolas hasta la PS2 se hicieron, en su mayoría, para teles 4:3. Deja las barras negras a los lados: estirar la imagen ensancha a todo el mundo. Si la tele corta los bordes, busca una opción llamada Just Scan, Ajuste a pantalla o 1:1.",
          ]],
          ["¿Te falta un mando?", [
            "Los móviles en el mismo Wi-Fi pueden ser los mandos 2, 3 y 4, escaneando un código QR.",
          ]],
        ],
        faq: [
          ["¿Necesito una Raspberry Pi?", "No. Un PC usado suele ser más potente. La Pi gana en tamaño y consumo."],
          ["¿Puedo usar solo el mando, sin teclado?", "Para navegar y jugar, sí. Ten un teclado cerca para las actualizaciones de Windows y la primera configuración."],
          ["¿Sería mejor un sistema hecho solo para esto?", "Batocera y sistemas parecidos sustituyen a Windows y arrancan directamente en los juegos. Son una buena opción si el PC no se va a usar para nada más."],
        ],
      },
    },
  },
];
