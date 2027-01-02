// One page per console ("How to play PS2 games on PC"), in each language,
// written to plain HTML at build time by scripts/prerender.mjs. They load no
// script of their own: the text is the page.
import type { ReactNode } from "react";
import type { Language } from "../../../shared/languages";
import { alternativeIds, alternativeLabel, alternativePath } from "../alternatives/links";
import { guidesLabel, guidesPath } from "../guides/links";
import { consoles, type Console } from "./data";

export const REPO = "https://github.com/kauanbgs/lince";
const WINDOWS = `${REPO}/releases/latest/download/Lince-Setup.exe`;
const RELEASES = `${REPO}/releases/latest`;
export const folders: Record<Language, string> = { en: "", "pt-BR": "pt/", es: "es/" };
const labels: Record<Language, string> = { en: "English", "pt-BR": "Português", es: "Español" };

const list = (items: string[], and: string) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
const files = (c: Console) =>
  c.formats.map((f) => (f.includes(".") ? f : `.${f}`));

interface Copy {
  and: string;
  title: (c: Console) => string;
  description: (c: Console) => string;
  h1: (c: Console) => string;
  lede: (c: Console) => string;
  windows: string;
  linux: string;
  free: string;
  allConsoles: string;
  home: string;
  stepsTitle: string;
  steps: (c: Console) => [string, string][];
  needTitle: string;
  needs: (c: Console) => string[];
  featuresTitle: string;
  features: (c: Console) => [string, string][];
  faqTitle: string;
  faq: (c: Console) => [string, string][];
  othersTitle: string;
  indexTitle: string;
  indexDescription: string;
  indexH1: string;
  indexLede: string;
  runsWith: (c: Console) => string;
  footer: string;
}

const pt: Copy = {
  and: "e",
  title: (c) => `Como jogar ${c.short} no PC: emulador grátis para Windows e Linux | Lince`,
  description: (c) =>
    `Jogue ${c.name["pt-BR"]} no PC de graça. O Lince configura o ${c.emulator.split(",")[0]} para você, aceita ${list(files(c), "e")} e roda no Windows e no Linux.`,
  h1: (c) => `Como jogar ${c.name["pt-BR"]} no PC`,
  lede: (c) =>
    c.setup === "own-emulator"
      ? `De graça, no Windows e no Linux. Adicione os seus jogos de ${c.short} e o Lince abre cada um com o seu emulador de Switch.`
      : `De graça, no Windows e no Linux. Adicione os seus jogos de ${c.short}, aperte Jogar e o Lince configura o ${c.emulator} para você.`,
  windows: "Baixar para Windows",
  linux: "Versão para Linux",
  free: "Gratuito, código aberto e sem anúncios.",
  allConsoles: "Todos os consoles",
  home: "Início",
  stepsTitle: "Em três passos",
  steps: (c) => [
    ["Instale o Lince", "Um instalador pequeno para Windows 10 e 11, ou AppImage e .deb para Linux. As atualizações chegam sozinhas."],
    [
      `Escolha a pasta dos seus jogos de ${c.short}`,
      `O Lince encontra os arquivos ${list(files(c), "e")} e mostra cada jogo com capa, ano e descrição.`,
    ],
    c.setup === "own-emulator"
      ? ["Aperte Jogar", "O Lince encontra o emulador de Switch que está na pasta dos jogos (Ryujinx, Eden, Citron, yuzu e outros) e abre o jogo dentro da janela dele."]
      : c.setup === "firmware"
        ? ["Aperte Jogar", "Na primeira vez, o RPCS3 se instala e baixa o firmware oficial do PS3 direto da Sony. Depois disso, é só jogar."]
        : c.setup === "bios"
          ? ["Aperte Jogar", `O ${c.emulator} é baixado e configurado sozinho. Na primeira vez, o Lince pede a BIOS do seu PS2 e guarda para as próximas.`]
          : ["Aperte Jogar", `O ${c.emulator} é baixado e configurado sozinho. Conecte um controle e jogue.`],
  ],
  needTitle: "O que você precisa",
  needs: (c) => [
    `Os seus jogos de ${c.short} em ${list(files(c), "ou")}. O Lince não vem com jogos: use cópias dos jogos que você tem.`,
    c.setup === "bios"
      ? "A BIOS do seu PlayStation 2, copiada do seu próprio console. O emulador de PS2 não funciona sem ela."
      : c.setup === "firmware"
        ? "Nada além do jogo: o firmware do PS3 é baixado da Sony automaticamente. Pastas de jogo funcionam direto; imagens de disco precisam das chaves do disco."
        : c.setup === "own-emulator"
          ? "Um emulador de Switch já instalado e configurado com as chaves e o firmware do seu próprio console."
          : "Nenhuma BIOS nem configuração: o emulador já vem pronto.",
    c.demanding
      ? `Um PC com processador recente e placa de vídeo dedicada. ${c.short} é dos consoles mais pesados de emular.`
      : "Qualquer PC com Windows 10, 11 ou Linux. Até notebooks simples dão conta.",
  ],
  featuresTitle: "O que vem junto",
  features: (c) =>
    [
      ["Party com amigos", "Abra uma Party e chame os amigos para jogar online. Eles entram pelo navegador, sem instalar nada."],
      c.achievements && ["Conquistas", "Desbloqueie conquistas do RetroAchievements nos jogos que você já conhece de cor."],
      ["Celular como controle", "Escaneie um QR code e o celular vira controle, sem aplicativo."],
      ["Modo TV", "O Big Picture deixa você navegar pela biblioteca do sofá, só com o controle."],
      c.setup !== "own-emulator" && c.setup !== "firmware" && ["Continue de onde parou", "Volte à última sessão com estados salvos automáticos."],
      ["Status no Discord", "Seu perfil no Discord mostra o jogo que você está jogando."],
    ].filter(Boolean) as [string, string][],
  faqTitle: "Perguntas frequentes",
  faq: (c) => [
    ["O Lince é gratuito?", "Sim. Não tem preço, assinatura nem anúncios, e o código é aberto sob a licença MIT."],
    [
      `Quais arquivos de ${c.short} funcionam?`,
      `${list(files(c), "e")}. Você escolhe a pasta e o Lince reconhece os jogos sozinho.`,
    ],
    [
      `Precisa de BIOS para jogar ${c.short}?`,
      c.setup === "bios"
        ? "Sim. O PS2 precisa da BIOS do console, que você copia do seu próprio PlayStation 2. O Lince pede o arquivo uma vez e guarda."
        : c.setup === "firmware"
          ? "Não. O RPCS3 usa o firmware oficial do PS3, que o Lince baixa da Sony para você."
          : c.setup === "own-emulator"
            ? "O Lince não precisa, mas o seu emulador de Switch precisa das chaves e do firmware do seu console."
            : `Não. O ${c.emulator} roda os jogos de ${c.short} sem arquivo de BIOS.`,
    ],
    ["Funciona no Linux?", "Sim. Há AppImage, que roda em qualquer distribuição, e pacote .deb para Ubuntu e derivados."],
    ["O Lince vem com jogos?", "Não. O Lince não inclui nem distribui jogos. Você adiciona os seus."],
    ["Dá para jogar com controle?", "Sim. Controles de Xbox, PlayStation e genéricos funcionam assim que são conectados."],
  ],
  othersTitle: "Outros consoles",
  indexTitle: "Consoles que o Lince roda: do NES ao PS3 | Lince",
  indexDescription: "Todos os consoles que o Lince roda no PC, com o emulador de cada um já configurado: NES, Super Nintendo, Nintendo 64, PlayStation 1, 2 e 3, PSP, Switch e mais.",
  indexH1: "Do NES ao PS3, num lugar só",
  indexLede: "Escolha um console para ver como jogar no PC com o Lince.",
  runsWith: (c) => `Roda com ${c.emulator}`,
  footer: "O Lince não inclui nem distribui jogos. As marcas pertencem aos seus donos.",
};

const en: Copy = {
  and: "and",
  title: (c) => `How to play ${c.short} games on PC: free emulator for Windows and Linux | Lince`,
  description: (c) =>
    `Play ${c.name.en} games on PC for free. Lince sets up ${c.emulator.split(",")[0]} for you, opens ${list(files(c), "and")} files and runs on Windows and Linux.`,
  h1: (c) => `How to play ${c.name.en} games on PC`,
  lede: (c) =>
    c.setup === "own-emulator"
      ? `Free, on Windows and Linux. Add your ${c.short} games and Lince opens each one with your Switch emulator.`
      : `Free, on Windows and Linux. Add your ${c.short} games, press Play and Lince sets up ${c.emulator} for you.`,
  windows: "Download for Windows",
  linux: "Linux version",
  free: "Free, open source and ad-free.",
  allConsoles: "All consoles",
  home: "Home",
  stepsTitle: "In three steps",
  steps: (c) => [
    ["Install Lince", "One small installer for Windows 10 and 11, or an AppImage and a .deb for Linux. Updates arrive on their own."],
    [
      `Choose your ${c.short} games folder`,
      `Lince finds the ${list(files(c), "and")} files and shows each game with its cover, year and description.`,
    ],
    c.setup === "own-emulator"
      ? ["Press Play", "Lince finds the Switch emulator in your games folder (Ryujinx, Eden, Citron, yuzu and others) and opens the game inside its window."]
      : c.setup === "firmware"
        ? ["Press Play", "The first time, RPCS3 installs itself and downloads the official PS3 firmware from Sony. After that, just play."]
        : c.setup === "bios"
          ? ["Press Play", `${c.emulator} downloads and configures itself. The first time, Lince asks for your PS2's BIOS and keeps it for next time.`]
          : ["Press Play", `${c.emulator} downloads and configures itself. Plug in a controller and play.`],
  ],
  needTitle: "What you need",
  needs: (c) => [
    `Your ${c.short} games as ${list(files(c), "or")} files. Lince comes with no games: use copies of games you own.`,
    c.setup === "bios"
      ? "The BIOS of your PlayStation 2, copied from your own console. The PS2 emulator cannot run without it."
      : c.setup === "firmware"
        ? "Nothing but the game: the PS3 firmware downloads from Sony on its own. Game folders play as they are; disc images need their disc keys."
        : c.setup === "own-emulator"
          ? "A Switch emulator already installed and set up with the keys and firmware from your own console."
          : "No BIOS and no setup: the emulator comes ready.",
    c.demanding
      ? `A PC with a recent processor and a dedicated graphics card. ${c.short} is one of the heaviest consoles to emulate.`
      : "Any PC with Windows 10, 11 or Linux. Even modest laptops keep up.",
  ],
  featuresTitle: "What comes with it",
  features: (c) =>
    [
      ["Party with friends", "Open a Party and invite friends to play online. They join from their browser, nothing to install."],
      c.achievements && ["Achievements", "Unlock RetroAchievements in games you already know by heart."],
      ["Phone as a controller", "Scan a QR code and your phone becomes a controller, no app needed."],
      ["TV mode", "Big Picture lets you browse your library from the couch with just a controller."],
      c.setup !== "own-emulator" && c.setup !== "firmware" && ["Resume where you stopped", "Jump back into your last session with automatic save states."],
      ["Discord status", "Your Discord profile shows the game you're playing."],
    ].filter(Boolean) as [string, string][],
  faqTitle: "Questions",
  faq: (c) => [
    ["Is Lince free?", "Yes. There's no price, no subscription and no ads, and the code is open source under the MIT license."],
    [
      `Which ${c.short} files work?`,
      `${list(files(c), "and")}. Pick the folder and Lince recognizes the games on its own.`,
    ],
    [
      `Do I need a BIOS to play ${c.short} games?`,
      c.setup === "bios"
        ? "Yes. The PS2 needs the console's BIOS, which you copy from your own PlayStation 2. Lince asks for the file once and keeps it."
        : c.setup === "firmware"
          ? "No. RPCS3 uses the official PS3 firmware, which Lince downloads from Sony for you."
          : c.setup === "own-emulator"
            ? "Lince doesn't, but your Switch emulator needs the keys and firmware from your console."
            : `No. ${c.emulator} plays ${c.short} games without a BIOS file.`,
    ],
    ["Does it work on Linux?", "Yes. There's an AppImage that runs on any distribution, and a .deb package for Ubuntu and its relatives."],
    ["Does Lince come with games?", "No. Lince doesn't include or distribute games. You add your own."],
    ["Can I play with a controller?", "Yes. Xbox, PlayStation and generic controllers work as soon as they're plugged in."],
  ],
  othersTitle: "Other consoles",
  indexTitle: "Consoles Lince plays: from NES to PS3 | Lince",
  indexDescription: "Every console Lince plays on PC, each with its emulator already set up: NES, Super Nintendo, Nintendo 64, PlayStation 1, 2 and 3, PSP, Switch and more.",
  indexH1: "From NES to PS3, in one place",
  indexLede: "Pick a console to see how to play it on PC with Lince.",
  runsWith: (c) => `Runs with ${c.emulator}`,
  footer: "Lince doesn't include or distribute games. Trademarks belong to their owners.",
};

const es: Copy = {
  and: "y",
  title: (c) => `Cómo jugar a ${c.short} en PC: emulador gratis para Windows y Linux | Lince`,
  description: (c) =>
    `Juega a ${c.name.es} en PC gratis. Lince configura ${c.emulator.split(",")[0]} por ti, abre archivos ${list(files(c), "y")} y funciona en Windows y Linux.`,
  h1: (c) => `Cómo jugar a ${c.name.es} en PC`,
  lede: (c) =>
    c.setup === "own-emulator"
      ? `Gratis, en Windows y Linux. Añade tus juegos de ${c.short} y Lince abre cada uno con tu emulador de Switch.`
      : `Gratis, en Windows y Linux. Añade tus juegos de ${c.short}, pulsa Jugar y Lince configura ${c.emulator} por ti.`,
  windows: "Descargar para Windows",
  linux: "Versión para Linux",
  free: "Gratis, de código abierto y sin anuncios.",
  allConsoles: "Todas las consolas",
  home: "Inicio",
  stepsTitle: "En tres pasos",
  steps: (c) => [
    ["Instala Lince", "Un instalador pequeño para Windows 10 y 11, o AppImage y .deb para Linux. Las actualizaciones llegan solas."],
    [
      `Elige la carpeta de tus juegos de ${c.short}`,
      `Lince encuentra los archivos ${list(files(c), "y")} y muestra cada juego con su portada, año y descripción.`,
    ],
    c.setup === "own-emulator"
      ? ["Pulsa Jugar", "Lince encuentra el emulador de Switch que está en la carpeta de tus juegos (Ryujinx, Eden, Citron, yuzu y otros) y abre el juego dentro de su ventana."]
      : c.setup === "firmware"
        ? ["Pulsa Jugar", "La primera vez, RPCS3 se instala y descarga el firmware oficial de PS3 desde Sony. Después, solo tienes que jugar."]
        : c.setup === "bios"
          ? ["Pulsa Jugar", `${c.emulator} se descarga y se configura solo. La primera vez, Lince te pide la BIOS de tu PS2 y la guarda para la próxima.`]
          : ["Pulsa Jugar", `${c.emulator} se descarga y se configura solo. Conecta un mando y a jugar.`],
  ],
  needTitle: "Lo que necesitas",
  needs: (c) => [
    `Tus juegos de ${c.short} en ${list(files(c), "o")}. Lince no incluye juegos: usa copias de los juegos que tienes.`,
    c.setup === "bios"
      ? "La BIOS de tu PlayStation 2, copiada de tu propia consola. El emulador de PS2 no funciona sin ella."
      : c.setup === "firmware"
        ? "Nada más que el juego: el firmware de PS3 se descarga de Sony automáticamente. Las carpetas de juego funcionan tal cual; las imágenes de disco necesitan sus claves."
        : c.setup === "own-emulator"
          ? "Un emulador de Switch ya instalado y configurado con las claves y el firmware de tu propia consola."
          : "Ni BIOS ni configuración: el emulador viene listo.",
    c.demanding
      ? `Un PC con procesador reciente y tarjeta gráfica dedicada. ${c.short} es de las consolas más exigentes de emular.`
      : "Cualquier PC con Windows 10, 11 o Linux. Hasta los portátiles modestos pueden con ello.",
  ],
  featuresTitle: "Lo que viene incluido",
  features: (c) =>
    [
      ["Party con amigos", "Abre una Party e invita a tus amigos a jugar en línea. Se unen desde el navegador, sin instalar nada."],
      c.achievements && ["Logros", "Desbloquea logros de RetroAchievements en juegos que ya te sabes de memoria."],
      ["El móvil como mando", "Escanea un código QR y tu móvil se convierte en mando, sin aplicación."],
      ["Modo TV", "Big Picture te deja recorrer tu biblioteca desde el sofá, solo con el mando."],
      c.setup !== "own-emulator" && c.setup !== "firmware" && ["Sigue donde lo dejaste", "Vuelve a tu última sesión con estados guardados automáticos."],
      ["Estado en Discord", "Tu perfil de Discord muestra el juego al que estás jugando."],
    ].filter(Boolean) as [string, string][],
  faqTitle: "Preguntas frecuentes",
  faq: (c) => [
    ["¿Lince es gratis?", "Sí. No tiene precio, suscripción ni anuncios, y el código es abierto bajo la licencia MIT."],
    [
      `¿Qué archivos de ${c.short} funcionan?`,
      `${list(files(c), "y")}. Eliges la carpeta y Lince reconoce los juegos solo.`,
    ],
    [
      `¿Hace falta BIOS para jugar a ${c.short}?`,
      c.setup === "bios"
        ? "Sí. La PS2 necesita la BIOS de la consola, que copias de tu propia PlayStation 2. Lince te pide el archivo una vez y lo guarda."
        : c.setup === "firmware"
          ? "No. RPCS3 usa el firmware oficial de PS3, que Lince descarga de Sony por ti."
          : c.setup === "own-emulator"
            ? "Lince no, pero tu emulador de Switch necesita las claves y el firmware de tu consola."
            : `No. ${c.emulator} ejecuta los juegos de ${c.short} sin archivo de BIOS.`,
    ],
    ["¿Funciona en Linux?", "Sí. Hay un AppImage que funciona en cualquier distribución y un paquete .deb para Ubuntu y derivadas."],
    ["¿Lince incluye juegos?", "No. Lince no incluye ni distribuye juegos. Tú añades los tuyos."],
    ["¿Puedo jugar con mando?", "Sí. Los mandos de Xbox, PlayStation y genéricos funcionan en cuanto los conectas."],
  ],
  othersTitle: "Otras consolas",
  indexTitle: "Consolas que ejecuta Lince: de NES a PS3 | Lince",
  indexDescription: "Todas las consolas que Lince ejecuta en PC, cada una con su emulador ya configurado: NES, Super Nintendo, Nintendo 64, PlayStation 1, 2 y 3, PSP, Switch y más.",
  indexH1: "De NES a PS3, en un solo lugar",
  indexLede: "Elige una consola para ver cómo jugarla en PC con Lince.",
  runsWith: (c) => `Funciona con ${c.emulator}`,
  footer: "Lince no incluye ni distribuye juegos. Las marcas pertenecen a sus dueños.",
};

export const copy: Record<Language, Copy> = { en, "pt-BR": pt, es };

/** The page's address from the site's root, such as pt/ps2/. */
export const consolePath = (language: Language, slug: string) =>
  `${folders[language]}${slug}/`;
export const indexPath = (language: Language) => `${folders[language]}consoles/`;

/** The header, footer and language links every plain text page shares. */
export function Frame({
  language,
  root,
  paths,
  children,
}: {
  language: Language;
  /** The site's root, relative to this page (../ or ../../). */
  root: string;
  /** This page's address in each language, from the site's root. */
  paths: Record<Language, string>;
  children: ReactNode;
}) {
  const text = copy[language];
  return (
    <div className="site cp">
      <header className="header">
        <div className="wrap header-inner">
          <a className="brand" href={root + folders[language]}>
            <img src={`${root}lince.svg`} alt="" width="26" height="26" />
            {"Lince"}
          </a>
          <nav aria-label={text.allConsoles}>
            <a href={root + indexPath(language)}>{text.allConsoles}</a>
            <a href={root + guidesPath[language]}>{guidesLabel[language]}</a>
          </nav>
          <div className="header-end">
            <nav className="cp-languages" aria-label="Language">
              {(Object.keys(labels) as Language[]).map((id) => (
                <a
                  key={id}
                  href={root + paths[id]}
                  hrefLang={id}
                  aria-current={id === language ? "page" : undefined}
                >
                  {labels[id]}
                </a>
              ))}
            </nav>
            <a className="download compact" href={WINDOWS}>
              {text.windows}
            </a>
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="footer wrap">
        <nav aria-label="Footer">
          <a href={root + folders[language]}>{text.home}</a>
          <a href={root + indexPath(language)}>{text.allConsoles}</a>
          <a href={root + guidesPath[language]}>{guidesLabel[language]}</a>
          {alternativeIds.slice(0, 3).map((id) => (
            <a key={id} href={root + alternativePath(language, id)}>
              {alternativeLabel(language, id)}
            </a>
          ))}
          <a href={REPO} target="_blank" rel="noreferrer">
            {"GitHub"}
          </a>
        </nav>
        <p>{text.footer}</p>
      </footer>
    </div>
  );
}

export function Downloads({ language }: { language: Language }) {
  const text = copy[language];
  return (
    <div className="cp-actions">
      <a className="download" href={WINDOWS}>
        {text.windows}
      </a>
      <a className="demo-button" href={RELEASES}>
        {text.linux}
      </a>
      <p className="cp-note">{text.free}</p>
    </div>
  );
}

export const pathsOf = (path: (language: Language) => string) =>
  ({ en: path("en"), "pt-BR": path("pt-BR"), es: path("es") }) as Record<Language, string>;

export function ConsolePage({
  console: c,
  language,
  root,
}: {
  console: Console;
  language: Language;
  root: string;
}) {
  const text = copy[language];
  return (
    <Frame
      language={language}
      root={root}
      paths={pathsOf((l) => consolePath(l, c.slug))}
    >
      <section className="cp-hero wrap">
        <p className="cp-crumbs">
          <a href={root + indexPath(language)}>{text.allConsoles}</a>
          {" / "}
          {c.name[language]}
        </p>
        <h1>{text.h1(c)}</h1>
        <p className="lede">{text.lede(c)}</p>
        <Downloads language={language} />
        <p className="cp-intro">{c.intro[language]}</p>
      </section>

      <section className="cp-section wrap">
        <h2>{text.stepsTitle}</h2>
        <ol className="cp-steps">
          {text.steps(c).map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cp-section wrap">
        <h2>{text.needTitle}</h2>
        <ul className="cp-needs">
          {text.needs(c).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="cp-games">{c.games.join(" · ")}</p>
      </section>

      <section className="cp-section wrap">
        <h2>{text.featuresTitle}</h2>
        <div className="cp-features">
          {text.features(c).map(([title, body]) => (
            <div key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="faq wrap">
        <h2>{text.faqTitle}</h2>
        <div>
          {text.faq(c).map(([q, a], index) => (
            <details key={q} open={index < 3}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cp-section wrap">
        <h2>{text.othersTitle}</h2>
        <ConsoleLinks language={language} root={root} except={c.slug} />
        <Downloads language={language} />
      </section>
    </Frame>
  );
}

function ConsoleLinks({
  language,
  root,
  except,
}: {
  language: Language;
  root: string;
  except?: string;
}) {
  const text = copy[language];
  return (
    <ul className="cp-grid">
      {consoles
        .filter((c) => c.slug !== except)
        .map((c) => (
          <li key={c.slug}>
            <a href={root + consolePath(language, c.slug)}>
              <strong>{c.name[language]}</strong>
              <span>{text.runsWith(c)}</span>
            </a>
          </li>
        ))}
    </ul>
  );
}

export function ConsolesIndex({
  language,
  root,
}: {
  language: Language;
  root: string;
}) {
  const text = copy[language];
  return (
    <Frame language={language} root={root} paths={pathsOf(indexPath)}>
      <section className="cp-hero wrap">
        <h1>{text.indexH1}</h1>
        <p className="lede">{text.indexLede}</p>
        <ConsoleLinks language={language} root={root} />
        <Downloads language={language} />
      </section>
    </Frame>
  );
}
