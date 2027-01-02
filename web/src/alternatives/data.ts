// What each comparison page says. The facts about the other launchers come
// from their own sites and READMEs, read in January 2027; check them again
// (and change `checked` in AlternativePage.tsx) when editing:
// - launchbox-app.com, /premium and /linux
// - playnite.link and github.com/JosefNemec/Playnite
// - hydralauncher.gg and github.com/hydralauncher/hydra
// Where a feature is only missing from those pages, say "not listed".
import type { Language } from "../../../shared/languages";
import type { AlternativeId } from "./links";
import { moreAlternatives } from "./more";

export interface AlternativeText {
  title: string;
  description: string;
  h1: string;
  lede: string;
  /** The short, honest answer to "which one should I use?". */
  intro: string;
  /** [what is compared, Lince, the other launcher] */
  rows: [string, string, string][];
  chooseLince: string[];
  chooseOther: string[];
  steps: [string, string][];
  faq: [string, string][];
}

export const alternatives: Record<AlternativeId, Record<Language, AlternativeText>> = {
  ...moreAlternatives,
  launchbox: {
    en: {
      title: "Free LaunchBox alternative for Windows and Linux | Lince",
      description:
        "Looking for a LaunchBox alternative? Lince is free and open source, has a TV mode at no cost, runs on Linux and lets friends join your games from a browser. See how they compare.",
      h1: "A free, open-source LaunchBox alternative",
      lede: "Lince keeps PC and console games in one library, with the TV mode included and no paid plan.",
      intro:
        "Both launchers organize your games and set emulators up for you. LaunchBox goes much deeper: more platforms, more media, more ways to customize. Lince is the simpler one, costs nothing and is built for playing with friends.",
      rows: [
        ["Price", "Free, every feature", "Free version; Big Box and other extras need a paid Premium license"],
        ["Source code", "Open source (MIT)", "Not open source"],
        ["Runs on", "Windows and Linux", "Windows and Android; Linux announced for early 2027"],
        ["TV mode", "Big Picture, included", "Big Box, in Premium (free 30-minute trial)"],
        ["Emulators", "Download and configure themselves (Switch: bring your own)", "Download and configure themselves"],
        ["Consoles", "16 systems, from NES to PS3", "More than 150 platforms"],
        ["Steam, Epic and GOG import", "No; PC games are added from their folder", "Yes"],
        ["Play online with friends", "Party: up to 4 players, guests can join from a browser", "Not listed among its features"],
        ["Phone as a controller", "Yes, by QR code, no app", "Not listed among its features"],
      ],
      chooseLince: [
        "You want a TV mode without paying for a license.",
        "You use Linux today.",
        "You want to play old local multiplayer games with friends who are far away.",
        "You prefer a launcher that is ready after you pick a folder.",
      ],
      chooseOther: [
        "You collect for platforms Lince doesn't play, such as GameCube, Wii or home computers.",
        "You want your Steam, Epic and GOG libraries imported automatically.",
        "You're building an arcade cabinet, or love themes, videos and custom fields.",
      ],
      steps: [
        ["Install Lince", "You can keep LaunchBox installed while you try it."],
        ["Pick your games folder", "Lince recognizes the games and fills in covers, years and descriptions. Much of that data comes from the LaunchBox Games Database, which both use."],
        ["Press Play", "The emulator sets itself up the first time. Playlists, custom fields and play time don't carry over from LaunchBox."],
      ],
      faq: [
        ["Is Lince really free?", "Yes. There's no paid plan, subscription or ads. Big Picture, Party and everything else are included."],
        ["Is there a LaunchBox for Linux?", "As of January 2027, LaunchBox for Linux is announced for the first quarter of 2027. Lince already runs on Linux, as an AppImage or a .deb package."],
        ["Does Lince have something like Big Box?", "Yes, Big Picture: a full-screen library you control with a gamepad. It has far fewer themes than Big Box, but it's free."],
        ["Can I import my LaunchBox library?", "There's no direct import. Point Lince at the same games folder and it builds its own library."],
      ],
    },
    "pt-BR": {
      title: "Alternativa grátis ao LaunchBox para Windows e Linux | Lince",
      description:
        "Procurando uma alternativa ao LaunchBox? O Lince é grátis e de código aberto, tem modo TV sem custo, roda no Linux e deixa os amigos jogarem pelo navegador. Veja a comparação.",
      h1: "Uma alternativa grátis ao LaunchBox",
      lede: "O Lince junta jogos de PC e de console em uma biblioteca só, com modo TV incluído e sem plano pago.",
      intro:
        "Os dois organizam os seus jogos e configuram os emuladores para você. O LaunchBox vai bem mais fundo: mais plataformas, mais mídia e mais personalização. O Lince é o mais simples, não custa nada e foi feito para jogar com os amigos.",
      rows: [
        ["Preço", "Grátis, com todos os recursos", "Versão grátis; o Big Box e outros extras exigem a licença Premium, paga"],
        ["Código", "Aberto (MIT)", "Fechado"],
        ["Funciona em", "Windows e Linux", "Windows e Android; Linux anunciado para o começo de 2027"],
        ["Modo TV", "Big Picture, incluído", "Big Box, no Premium (teste grátis de 30 minutos)"],
        ["Emuladores", "São baixados e configurados sozinhos (no Switch, você traz o seu)", "São baixados e configurados sozinhos"],
        ["Consoles", "16 sistemas, do NES ao PS3", "Mais de 150 plataformas"],
        ["Importa Steam, Epic e GOG", "Não; jogos de PC entram pela pasta deles", "Sim"],
        ["Jogar online com amigos", "Party: até 4 jogadores, e o convidado pode entrar pelo navegador", "Não aparece entre os recursos"],
        ["Celular como controle", "Sim, por QR code e sem aplicativo", "Não aparece entre os recursos"],
      ],
      chooseLince: [
        "Você quer um modo TV sem pagar licença.",
        "Você usa Linux hoje.",
        "Você quer jogar aqueles multiplayers de sofá com amigos que moram longe.",
        "Você prefere um launcher que fica pronto depois de escolher uma pasta.",
      ],
      chooseOther: [
        "Você coleciona jogos de plataformas que o Lince não roda, como GameCube, Wii ou computadores antigos.",
        "Você quer importar sozinho as bibliotecas da Steam, da Epic e da GOG.",
        "Você está montando um fliperama ou adora temas, vídeos e campos personalizados.",
      ],
      steps: [
        ["Instale o Lince", "Dá para manter o LaunchBox instalado enquanto você testa."],
        ["Escolha a pasta dos jogos", "O Lince reconhece os jogos e preenche capas, anos e descrições. Boa parte desses dados vem do LaunchBox Games Database, que os dois usam."],
        ["Aperte Jogar", "O emulador se configura sozinho na primeira vez. Playlists, campos personalizados e tempo de jogo não vêm do LaunchBox."],
      ],
      faq: [
        ["O Lince é mesmo grátis?", "Sim. Não tem plano pago, assinatura nem anúncios. O Big Picture, a Party e todo o resto estão incluídos."],
        ["Existe LaunchBox para Linux?", "Em janeiro de 2027, o LaunchBox para Linux está anunciado para o primeiro trimestre de 2027. O Lince já roda no Linux, em AppImage ou pacote .deb."],
        ["O Lince tem algo como o Big Box?", "Sim, o Big Picture: a biblioteca em tela cheia, controlada pelo controle. Ele tem bem menos temas que o Big Box, mas é grátis."],
        ["Dá para importar minha biblioteca do LaunchBox?", "Não direto. Aponte o Lince para a mesma pasta de jogos e ele monta a própria biblioteca."],
      ],
    },
    es: {
      title: "Alternativa gratis a LaunchBox para Windows y Linux | Lince",
      description:
        "¿Buscas una alternativa a LaunchBox? Lince es gratis y de código abierto, incluye modo TV, funciona en Linux y tus amigos pueden jugar desde el navegador. Mira la comparación.",
      h1: "Una alternativa gratis a LaunchBox",
      lede: "Lince reúne juegos de PC y de consola en una sola biblioteca, con modo TV incluido y sin plan de pago.",
      intro:
        "Los dos organizan tus juegos y configuran los emuladores por ti. LaunchBox llega mucho más lejos: más plataformas, más contenido multimedia y más personalización. Lince es el más sencillo, no cuesta nada y está hecho para jugar con amigos.",
      rows: [
        ["Precio", "Gratis, con todas las funciones", "Versión gratis; Big Box y otros extras requieren la licencia Premium, de pago"],
        ["Código", "Abierto (MIT)", "Cerrado"],
        ["Funciona en", "Windows y Linux", "Windows y Android; Linux anunciado para principios de 2027"],
        ["Modo TV", "Big Picture, incluido", "Big Box, en Premium (prueba gratis de 30 minutos)"],
        ["Emuladores", "Se descargan y configuran solos (en Switch, usas el tuyo)", "Se descargan y configuran solos"],
        ["Consolas", "16 sistemas, de NES a PS3", "Más de 150 plataformas"],
        ["Importa Steam, Epic y GOG", "No; los juegos de PC se añaden desde su carpeta", "Sí"],
        ["Jugar en línea con amigos", "Party: hasta 4 jugadores, y el invitado puede entrar desde el navegador", "No aparece entre sus funciones"],
        ["El móvil como mando", "Sí, con código QR y sin aplicación", "No aparece entre sus funciones"],
      ],
      chooseLince: [
        "Quieres un modo TV sin pagar una licencia.",
        "Usas Linux hoy.",
        "Quieres jugar a los multijugador de sofá con amigos que viven lejos.",
        "Prefieres un launcher que esté listo después de elegir una carpeta.",
      ],
      chooseOther: [
        "Coleccionas juegos de plataformas que Lince no ejecuta, como GameCube, Wii u ordenadores antiguos.",
        "Quieres importar automáticamente tus bibliotecas de Steam, Epic y GOG.",
        "Estás montando una máquina arcade o te encantan los temas, los vídeos y los campos personalizados.",
      ],
      steps: [
        ["Instala Lince", "Puedes mantener LaunchBox instalado mientras lo pruebas."],
        ["Elige la carpeta de tus juegos", "Lince reconoce los juegos y completa portadas, años y descripciones. Buena parte de esos datos viene de LaunchBox Games Database, que usan los dos."],
        ["Pulsa Jugar", "El emulador se configura solo la primera vez. Las listas, los campos personalizados y el tiempo de juego no se traen de LaunchBox."],
      ],
      faq: [
        ["¿Lince es gratis de verdad?", "Sí. No hay plan de pago, suscripción ni anuncios. Big Picture, Party y todo lo demás están incluidos."],
        ["¿Existe LaunchBox para Linux?", "En enero de 2027, LaunchBox para Linux está anunciado para el primer trimestre de 2027. Lince ya funciona en Linux, como AppImage o paquete .deb."],
        ["¿Lince tiene algo como Big Box?", "Sí, Big Picture: la biblioteca a pantalla completa, manejada con el mando. Tiene muchos menos temas que Big Box, pero es gratis."],
        ["¿Puedo importar mi biblioteca de LaunchBox?", "No directamente. Elige en Lince la misma carpeta de juegos y creará su propia biblioteca."],
      ],
    },
  },

  playnite: {
    en: {
      title: "Playnite alternative with emulators already set up | Lince",
      description:
        "Lince is a free, open-source Playnite alternative for Windows and Linux. Emulators set themselves up and friends can play with you from a browser. See where each one is better.",
      h1: "A Playnite alternative with emulators already set up",
      lede: "Free and open source like Playnite, but made for console games and for playing together. It runs on Linux too.",
      intro:
        "Playnite is the better choice for gathering Steam, Epic, GOG and other stores in one list. Lince is for people who mostly want to play: it brings the emulators, the online Party and the phone controller with it.",
      rows: [
        ["Price", "Free", "Free"],
        ["Source code", "Open source (MIT)", "Open source (MIT)"],
        ["Runs on", "Windows and Linux", "Windows 10 and 11"],
        ["Store libraries", "No; PC games are added from their folder", "Steam, Epic, GOG, EA App, Battle.net, Ubisoft Connect and more"],
        ["Emulators", "Download and configure themselves (Switch: bring your own)", "Works with a wide variety of emulators that you install"],
        ["TV mode", "Big Picture, included", "Fullscreen mode, included"],
        ["Play online with friends", "Party: up to 4 players, guests can join from a browser", "Not listed among its features"],
        ["Phone as a controller", "Yes, by QR code, no app", "Not listed among its features"],
        ["Extensions", "No plugin system", "Plugins, scripts and full themes"],
        ["Account", "Optional; needed for friends and for opening a Party", "None; your library stays on your PC"],
      ],
      chooseLince: [
        "You play more console games than store games.",
        "You don't want to install and configure each emulator.",
        "You want to play online with friends, even if they don't have the launcher.",
        "You use Linux.",
      ],
      chooseOther: [
        "Your games are spread over several stores and you want them all in one list, installed or not.",
        "You like shaping the launcher with plugins, scripts and themes.",
        "You want a portable version that runs from an external drive.",
      ],
      steps: [
        ["Install Lince", "It doesn't change Playnite, so you can use both."],
        ["Pick your games folder", "Console games and PC games in that folder show up with covers, years and descriptions."],
        ["Press Play", "Lince downloads the right emulator and sets it up. There are no emulator profiles to fill in."],
      ],
      faq: [
        ["Does Playnite work on Linux?", "Playnite's stated requirement is Windows 10 or 11. Lince has an AppImage and a .deb package for Linux. PC games made for Windows open there with Wine."],
        ["Can Lince import my Steam library?", "No. You can add a PC game from its folder, but Lince doesn't read store accounts. If that's what you need, Playnite is better."],
        ["Can I use both?", "Yes. You can keep Playnite for store games and use Lince for console games and Parties."],
        ["Do I need an account?", "Not to play. An account is only for friends, messages and opening a Party. A guest with an invite link doesn't need one."],
      ],
    },
    "pt-BR": {
      title: "Alternativa ao Playnite com emuladores já configurados | Lince",
      description:
        "O Lince é uma alternativa ao Playnite grátis e de código aberto, para Windows e Linux. Os emuladores se configuram sozinhos e os amigos jogam pelo navegador. Veja onde cada um é melhor.",
      h1: "Uma alternativa ao Playnite com emuladores já configurados",
      lede: "Grátis e de código aberto como o Playnite, mas feito para jogos de console e para jogar junto. E também roda no Linux.",
      intro:
        "O Playnite é a melhor escolha para juntar Steam, Epic, GOG e outras lojas em uma lista só. O Lince é para quem quer principalmente jogar: os emuladores, a Party online e o controle pelo celular já vêm com ele.",
      rows: [
        ["Preço", "Grátis", "Grátis"],
        ["Código", "Aberto (MIT)", "Aberto (MIT)"],
        ["Funciona em", "Windows e Linux", "Windows 10 e 11"],
        ["Bibliotecas de lojas", "Não; jogos de PC entram pela pasta deles", "Steam, Epic, GOG, EA App, Battle.net, Ubisoft Connect e outras"],
        ["Emuladores", "São baixados e configurados sozinhos (no Switch, você traz o seu)", "Funciona com vários emuladores, que você instala"],
        ["Modo TV", "Big Picture, incluído", "Modo tela cheia, incluído"],
        ["Jogar online com amigos", "Party: até 4 jogadores, e o convidado pode entrar pelo navegador", "Não aparece entre os recursos"],
        ["Celular como controle", "Sim, por QR code e sem aplicativo", "Não aparece entre os recursos"],
        ["Extensões", "Não tem sistema de plugins", "Plugins, scripts e temas completos"],
        ["Conta", "Opcional; serve para amigos e para abrir uma Party", "Nenhuma; a biblioteca fica no seu PC"],
      ],
      chooseLince: [
        "Você joga mais jogos de console do que de loja.",
        "Você não quer instalar e configurar cada emulador.",
        "Você quer jogar online com amigos, mesmo que eles não tenham o launcher.",
        "Você usa Linux.",
      ],
      chooseOther: [
        "Os seus jogos estão espalhados por várias lojas e você quer todos na mesma lista, instalados ou não.",
        "Você gosta de mudar o launcher com plugins, scripts e temas.",
        "Você quer uma versão portátil, que roda de um HD externo.",
      ],
      steps: [
        ["Instale o Lince", "Ele não mexe no Playnite, então dá para usar os dois."],
        ["Escolha a pasta dos jogos", "Os jogos de console e de PC dessa pasta aparecem com capa, ano e descrição."],
        ["Aperte Jogar", "O Lince baixa o emulador certo e configura tudo. Não há perfil de emulador para preencher."],
      ],
      faq: [
        ["O Playnite funciona no Linux?", "O requisito informado pelo Playnite é Windows 10 ou 11. O Lince tem AppImage e pacote .deb para Linux. Nele, jogos de PC feitos para Windows abrem com o Wine."],
        ["O Lince importa minha biblioteca da Steam?", "Não. Você pode adicionar um jogo de PC pela pasta dele, mas o Lince não lê contas de lojas. Se é disso que você precisa, o Playnite é melhor."],
        ["Posso usar os dois?", "Sim. Dá para deixar o Playnite com os jogos de loja e usar o Lince para consoles e para a Party."],
        ["Preciso de conta?", "Para jogar, não. A conta serve só para amigos, mensagens e para abrir uma Party. Quem entra por um link de convite não precisa de uma."],
      ],
    },
    es: {
      title: "Alternativa a Playnite con emuladores ya configurados | Lince",
      description:
        "Lince es una alternativa a Playnite gratis y de código abierto, para Windows y Linux. Los emuladores se configuran solos y tus amigos juegan desde el navegador. Mira en qué es mejor cada uno.",
      h1: "Una alternativa a Playnite con emuladores ya configurados",
      lede: "Gratis y de código abierto como Playnite, pero hecho para juegos de consola y para jugar juntos. También funciona en Linux.",
      intro:
        "Playnite es la mejor opción para reunir Steam, Epic, GOG y otras tiendas en una sola lista. Lince es para quien sobre todo quiere jugar: trae los emuladores, la Party en línea y el mando en el móvil.",
      rows: [
        ["Precio", "Gratis", "Gratis"],
        ["Código", "Abierto (MIT)", "Abierto (MIT)"],
        ["Funciona en", "Windows y Linux", "Windows 10 y 11"],
        ["Bibliotecas de tiendas", "No; los juegos de PC se añaden desde su carpeta", "Steam, Epic, GOG, EA App, Battle.net, Ubisoft Connect y otras"],
        ["Emuladores", "Se descargan y configuran solos (en Switch, usas el tuyo)", "Funciona con muchos emuladores, que instalas tú"],
        ["Modo TV", "Big Picture, incluido", "Modo de pantalla completa, incluido"],
        ["Jugar en línea con amigos", "Party: hasta 4 jugadores, y el invitado puede entrar desde el navegador", "No aparece entre sus funciones"],
        ["El móvil como mando", "Sí, con código QR y sin aplicación", "No aparece entre sus funciones"],
        ["Extensiones", "No tiene sistema de plugins", "Plugins, scripts y temas completos"],
        ["Cuenta", "Opcional; sirve para los amigos y para abrir una Party", "Ninguna; la biblioteca se queda en tu PC"],
      ],
      chooseLince: [
        "Juegas más a juegos de consola que de tiendas.",
        "No quieres instalar y configurar cada emulador.",
        "Quieres jugar en línea con amigos, aunque no tengan el launcher.",
        "Usas Linux.",
      ],
      chooseOther: [
        "Tienes juegos repartidos en varias tiendas y los quieres todos en una lista, instalados o no.",
        "Te gusta adaptar el launcher con plugins, scripts y temas.",
        "Quieres una versión portátil que funcione desde un disco externo.",
      ],
      steps: [
        ["Instala Lince", "No modifica Playnite, así que puedes usar los dos."],
        ["Elige la carpeta de tus juegos", "Los juegos de consola y de PC de esa carpeta aparecen con portada, año y descripción."],
        ["Pulsa Jugar", "Lince descarga el emulador adecuado y lo configura. No hay perfiles de emulador que rellenar."],
      ],
      faq: [
        ["¿Playnite funciona en Linux?", "El requisito que indica Playnite es Windows 10 u 11. Lince tiene AppImage y paquete .deb para Linux. Allí, los juegos de PC hechos para Windows se abren con Wine."],
        ["¿Lince importa mi biblioteca de Steam?", "No. Puedes añadir un juego de PC desde su carpeta, pero Lince no lee cuentas de tiendas. Si es lo que necesitas, Playnite es mejor."],
        ["¿Puedo usar los dos?", "Sí. Puedes dejar Playnite para los juegos de tiendas y usar Lince para las consolas y la Party."],
        ["¿Necesito una cuenta?", "Para jugar, no. La cuenta solo sirve para los amigos, los mensajes y abrir una Party. Quien entra con un enlace de invitación no la necesita."],
      ],
    },
  },

  hydra: {
    en: {
      title: "Hydra Launcher alternative to play with friends | Lince",
      description:
        "Lince is a free Hydra Launcher alternative for Windows and Linux, open source under the MIT license, with online Parties friends join from a browser. See an honest comparison.",
      h1: "A Hydra Launcher alternative made for playing together",
      lede: "PC and console games in one library, with online Parties, your phone as a controller and MIT-licensed code.",
      intro:
        "The two have a lot in common: one library for PC and classic games, friends, achievements and a TV mode. Hydra has more around the library, such as cloud saves and store imports. Lince stands out when you want to play the same game with someone else.",
      rows: [
        ["Price", "Free, no paid plan", "Free to download"],
        ["License", "MIT", "Apache 2.0 with the Commons Clause; older versions under MIT"],
        ["Runs on", "Windows and Linux", "Windows and Linux, with a Steam Deck installer"],
        ["Play online with friends", "Party: up to 4 players, guests can join from a browser", "Not listed; it has friends, chat and profiles"],
        ["Phone as a controller", "Yes, by QR code, no app", "Not listed among its features"],
        ["Play in the browser", "Yes, a web version for the lighter consoles", "Not listed among its features"],
        ["Emulators", "Download and configure themselves (Switch: bring your own)", "Finds or installs them for you"],
        ["Consoles", "16 systems, including Nintendo DS, Switch, Mega Drive and DOS", "PS1 to PS4, PSP, GameCube, Wii and Nintendo classics"],
        ["Steam and Epic import", "No; PC games are added from their folder", "Yes"],
        ["Cloud saves", "No", "Yes, with Hydra Cloud"],
        ["Languages", "3", "More than 30"],
      ],
      chooseLince: [
        "You want to play online in games that only have local multiplayer.",
        "Your friends don't want to install anything.",
        "You want your phone to be the second controller.",
        "You prefer code under a plain MIT license.",
      ],
      chooseOther: [
        "You want cloud saves between computers.",
        "You want to import your Steam or Epic library.",
        "You play GameCube, Wii or PS4 games, or want the Steam Deck plugin.",
      ],
      steps: [
        ["Install Lince", "It works on its own, so Hydra can stay installed."],
        ["Pick your games folder", "Lince recognizes your PC and console games and fills in covers, years and descriptions."],
        ["Press Play and open a Party", "Send a friend the invite link and they play along in their browser. Your play time and cloud saves stay in Hydra."],
      ],
      faq: [
        ["Is Lince open source?", "Yes, under the MIT license. Hydra's code is also public, under Apache 2.0 with the Commons Clause, which doesn't allow selling it."],
        ["Does Lince come with games?", "No. Lince doesn't include or distribute games. You add games you own."],
        ["Can friends play without installing Lince?", "Yes. The host sends an invite link, and the guest plays in the browser without an account. The game runs on the host's computer."],
        ["Does Party work with PC games?", "On Windows, yes, in games that accept a controller. On Linux, Party is for console games."],
        ["Does Lince have cloud saves?", "No. Your saves stay on your computer. If you need them in the cloud, Hydra is the better choice."],
      ],
    },
    "pt-BR": {
      title: "Alternativa ao Hydra Launcher para jogar com amigos | Lince",
      description:
        "O Lince é uma alternativa grátis ao Hydra Launcher para Windows e Linux, com código aberto (MIT) e Party online que os amigos acessam pelo navegador. Veja uma comparação honesta.",
      h1: "Uma alternativa ao Hydra feita para jogar junto",
      lede: "Jogos de PC e de console em uma biblioteca só, com Party online, celular como controle e código sob a licença MIT.",
      intro:
        "Os dois têm muito em comum: uma biblioteca para jogos de PC e clássicos, amigos, conquistas e modo TV. O Hydra tem mais recursos em volta da biblioteca, como saves na nuvem e importação de lojas. O Lince se destaca quando você quer jogar o mesmo jogo com outra pessoa.",
      rows: [
        ["Preço", "Grátis, sem plano pago", "Grátis para baixar"],
        ["Licença", "MIT", "Apache 2.0 com Commons Clause; versões antigas em MIT"],
        ["Funciona em", "Windows e Linux", "Windows e Linux, com instalador para Steam Deck"],
        ["Jogar online com amigos", "Party: até 4 jogadores, e o convidado pode entrar pelo navegador", "Não aparece; tem amigos, chat e perfis"],
        ["Celular como controle", "Sim, por QR code e sem aplicativo", "Não aparece entre os recursos"],
        ["Jogar no navegador", "Sim, uma versão web para os consoles mais leves", "Não aparece entre os recursos"],
        ["Emuladores", "São baixados e configurados sozinhos (no Switch, você traz o seu)", "Encontra ou instala para você"],
        ["Consoles", "16 sistemas, incluindo Nintendo DS, Switch, Mega Drive e DOS", "PS1 a PS4, PSP, GameCube, Wii e clássicos da Nintendo"],
        ["Importa Steam e Epic", "Não; jogos de PC entram pela pasta deles", "Sim"],
        ["Saves na nuvem", "Não", "Sim, com o Hydra Cloud"],
        ["Idiomas", "3", "Mais de 30"],
      ],
      chooseLince: [
        "Você quer jogar online em jogos que só têm multiplayer local.",
        "Os seus amigos não querem instalar nada.",
        "Você quer usar o celular como segundo controle.",
        "Você prefere código sob uma licença MIT simples.",
      ],
      chooseOther: [
        "Você quer saves na nuvem entre computadores.",
        "Você quer importar a sua biblioteca da Steam ou da Epic.",
        "Você joga GameCube, Wii ou PS4, ou quer o plugin para Steam Deck.",
      ],
      steps: [
        ["Instale o Lince", "Ele funciona por conta própria, então o Hydra pode continuar instalado."],
        ["Escolha a pasta dos jogos", "O Lince reconhece os seus jogos de PC e de console e preenche capas, anos e descrições."],
        ["Aperte Jogar e abra uma Party", "Mande o link de convite e o seu amigo joga junto pelo navegador. O tempo de jogo e os saves na nuvem ficam no Hydra."],
      ],
      faq: [
        ["O Lince tem código aberto?", "Sim, sob a licença MIT. O código do Hydra também é público, sob Apache 2.0 com Commons Clause, que não permite vendê-lo."],
        ["O Lince vem com jogos?", "Não. O Lince não inclui nem distribui jogos. Você adiciona os jogos que tem."],
        ["Os amigos podem jogar sem instalar o Lince?", "Sim. O anfitrião manda um link de convite, e o convidado joga pelo navegador, sem conta. O jogo roda no computador do anfitrião."],
        ["A Party funciona com jogos de PC?", "No Windows, sim, em jogos que aceitam controle. No Linux, a Party é para jogos de console."],
        ["O Lince tem saves na nuvem?", "Não. Os seus saves ficam no seu computador. Se você precisa deles na nuvem, o Hydra é a melhor escolha."],
      ],
    },
    es: {
      title: "Alternativa a Hydra Launcher para jugar con amigos | Lince",
      description:
        "Lince es una alternativa gratis a Hydra Launcher para Windows y Linux, con código abierto (MIT) y Party en línea a la que tus amigos entran desde el navegador. Mira una comparación honesta.",
      h1: "Una alternativa a Hydra hecha para jugar juntos",
      lede: "Juegos de PC y de consola en una sola biblioteca, con Party en línea, el móvil como mando y código bajo licencia MIT.",
      intro:
        "Los dos tienen mucho en común: una biblioteca para juegos de PC y clásicos, amigos, logros y modo TV. Hydra ofrece más alrededor de la biblioteca, como guardado en la nube e importación de tiendas. Lince destaca cuando quieres jugar al mismo juego con otra persona.",
      rows: [
        ["Precio", "Gratis, sin plan de pago", "Descarga gratis"],
        ["Licencia", "MIT", "Apache 2.0 con Commons Clause; versiones antiguas en MIT"],
        ["Funciona en", "Windows y Linux", "Windows y Linux, con instalador para Steam Deck"],
        ["Jugar en línea con amigos", "Party: hasta 4 jugadores, y el invitado puede entrar desde el navegador", "No aparece; tiene amigos, chat y perfiles"],
        ["El móvil como mando", "Sí, con código QR y sin aplicación", "No aparece entre sus funciones"],
        ["Jugar en el navegador", "Sí, una versión web para las consolas más ligeras", "No aparece entre sus funciones"],
        ["Emuladores", "Se descargan y configuran solos (en Switch, usas el tuyo)", "Los encuentra o los instala por ti"],
        ["Consolas", "16 sistemas, incluidos Nintendo DS, Switch, Mega Drive y DOS", "De PS1 a PS4, PSP, GameCube, Wii y clásicos de Nintendo"],
        ["Importa Steam y Epic", "No; los juegos de PC se añaden desde su carpeta", "Sí"],
        ["Guardado en la nube", "No", "Sí, con Hydra Cloud"],
        ["Idiomas", "3", "Más de 30"],
      ],
      chooseLince: [
        "Quieres jugar en línea a juegos que solo tienen multijugador local.",
        "Tus amigos no quieren instalar nada.",
        "Quieres usar el móvil como segundo mando.",
        "Prefieres código bajo una licencia MIT sencilla.",
      ],
      chooseOther: [
        "Quieres guardar las partidas en la nube entre ordenadores.",
        "Quieres importar tu biblioteca de Steam o Epic.",
        "Juegas a GameCube, Wii o PS4, o quieres el plugin para Steam Deck.",
      ],
      steps: [
        ["Instala Lince", "Funciona por su cuenta, así que Hydra puede seguir instalado."],
        ["Elige la carpeta de tus juegos", "Lince reconoce tus juegos de PC y de consola y completa portadas, años y descripciones."],
        ["Pulsa Jugar y abre una Party", "Envía el enlace de invitación y tu amigo juega contigo desde el navegador. El tiempo de juego y las partidas en la nube se quedan en Hydra."],
      ],
      faq: [
        ["¿Lince es de código abierto?", "Sí, bajo la licencia MIT. El código de Hydra también es público, bajo Apache 2.0 con Commons Clause, que no permite venderlo."],
        ["¿Lince incluye juegos?", "No. Lince no incluye ni distribuye juegos. Tú añades los que tienes."],
        ["¿Mis amigos pueden jugar sin instalar Lince?", "Sí. El anfitrión envía un enlace de invitación y el invitado juega desde el navegador, sin cuenta. El juego se ejecuta en el ordenador del anfitrión."],
        ["¿La Party funciona con juegos de PC?", "En Windows sí, en juegos que aceptan mando. En Linux, la Party es para juegos de consola."],
        ["¿Lince guarda las partidas en la nube?", "No. Tus partidas se quedan en tu ordenador. Si las necesitas en la nube, Hydra es la mejor opción."],
      ],
    },
  },
};
