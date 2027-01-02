// The guides and free tools, and the index that lists them. Written to plain
// HTML by scripts/prerender.mjs; only the tools load a script, their own.
import type { Language } from "../../../shared/languages";
import { alternativeIds, alternativeLabel, alternativePath } from "../alternatives/links";
import { Downloads, Frame, copy as consoleCopy, indexPath, pathsOf } from "../consoles/ConsolePage";
import { guidePath, guides } from "./index";
import { guidesLabel, guidesPath } from "./links";
import { ToolBox } from "./ToolBox";
import type { Block, Guide } from "./types";

interface Copy {
  title: string;
  description: string;
  lede: string;
  tools: string;
  guides: string;
  comparisons: string;
  faq: string;
  more: string;
  /** What Lince is, for who arrives from a search. */
  about: [string, string];
}

export const guidesCopy: Record<Language, Copy> = {
  en: {
    title: "Retro gaming guides and free tools | Lince",
    description:
      "Free tools for game files and controllers, and short guides to play console games on PC: online with friends, on a weak PC, on Linux, on the TV and with achievements.",
    lede: "Short answers and free tools for playing console games on PC.",
    tools: "Free tools",
    guides: "Guides",
    comparisons: "Comparisons",
    faq: "Questions",
    more: "Keep reading",
    about: [
      "Play it all in one place",
      "Lince is a free, open-source game launcher. It keeps PC and console games in one library, sets up the emulators and lets friends join you online.",
    ],
  },
  "pt-BR": {
    title: "Guias de jogos retrô e ferramentas grátis | Lince",
    description:
      "Ferramentas grátis para arquivos de jogos e controles, e guias curtos para jogar jogos de console no PC: online com amigos, em PC fraco, no Linux, na TV e com conquistas.",
    lede: "Respostas curtas e ferramentas grátis para jogar jogos de console no PC.",
    tools: "Ferramentas grátis",
    guides: "Guias",
    comparisons: "Comparações",
    faq: "Perguntas frequentes",
    more: "Continue lendo",
    about: [
      "Jogue tudo em um lugar só",
      "O Lince é um launcher de jogos grátis e de código aberto. Ele junta jogos de PC e de console, configura os emuladores e deixa os amigos jogarem com você online.",
    ],
  },
  es: {
    title: "Guías de juegos retro y herramientas gratis | Lince",
    description:
      "Herramientas gratis para archivos de juegos y mandos, y guías cortas para jugar a juegos de consola en PC: online con amigos, en un PC modesto, en Linux, en la tele y con logros.",
    lede: "Respuestas cortas y herramientas gratis para jugar a juegos de consola en PC.",
    tools: "Herramientas gratis",
    guides: "Guías",
    comparisons: "Comparaciones",
    faq: "Preguntas frecuentes",
    more: "Sigue leyendo",
    about: [
      "Juega a todo en un solo lugar",
      "Lince es un launcher de juegos gratis y de código abierto. Reúne juegos de PC y de consola, configura los emuladores y deja que tus amigos jueguen contigo en línea.",
    ],
  },
};

function Content({ block }: { block: Block }) {
  if (typeof block === "string") return <p>{block}</p>;
  if ("code" in block) return <pre>{block.code}</pre>;
  const items = "list" in block ? block.list : block.steps;
  const entries = items.map((item) => <li key={item}>{item}</li>);
  return "list" in block ? <ul>{entries}</ul> : <ol>{entries}</ol>;
}

function Links({ list, language, root }: { list: Guide[]; language: Language; root: string }) {
  return (
    <ul className="cp-grid">
      {list.map((guide) => (
        <li key={guide.id}>
          <a href={root + guidePath(language, guide)}>
            <strong>{guide.text[language].h1}</strong>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function GuidePage({
  guide,
  language,
  root,
}: {
  guide: Guide;
  language: Language;
  root: string;
}) {
  const text = guide.text[language];
  const shared = guidesCopy[language];
  // The next six around the list, so every page is linked from six others.
  const at = guides.indexOf(guide);
  const more = Array.from({ length: 6 }, (_, step) => guides[(at + step + 1) % guides.length]);
  return (
    <Frame language={language} root={root} paths={pathsOf((l) => guidePath(l, guide))}>
      <section className="cp-hero wrap">
        <p className="cp-crumbs">
          <a href={root + guidesPath[language]}>{guidesLabel[language]}</a>
        </p>
        <h1>{text.h1}</h1>
        <p className="lede">{text.lede}</p>
        {guide.tool && <ToolBox tool={guide.tool} language={language} root={root} />}
      </section>

      <article className="cp-article wrap">
        {text.sections.map(([heading, blocks]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {blocks.map((block, index) => (
              <Content key={index} block={block} />
            ))}
          </section>
        ))}
      </article>

      <section className="faq wrap">
        <h2>{shared.faq}</h2>
        <div>
          {text.faq.map(([q, a]) => (
            <details key={q} open>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cp-section wrap">
        <h2>{shared.about[0]}</h2>
        <p className="cp-about">{shared.about[1]}</p>
        <Downloads language={language} />
      </section>

      <section className="cp-section wrap">
        <h2>{shared.more}</h2>
        <Links list={more} language={language} root={root} />
      </section>
    </Frame>
  );
}

export function GuidesIndex({ language, root }: { language: Language; root: string }) {
  const shared = guidesCopy[language];
  return (
    <Frame language={language} root={root} paths={guidesPath}>
      <section className="cp-hero wrap">
        <h1>{guidesLabel[language]}</h1>
        <p className="lede">{shared.lede}</p>
      </section>
      <section className="cp-section wrap">
        <h2>{shared.tools}</h2>
        <Links list={guides.filter((guide) => guide.tool)} language={language} root={root} />
      </section>
      <section className="cp-section wrap">
        <h2>{shared.guides}</h2>
        <Links list={guides.filter((guide) => !guide.tool)} language={language} root={root} />
      </section>
      <section className="cp-section wrap">
        <h2>{shared.comparisons}</h2>
        <ul className="cp-grid">
          {alternativeIds.map((id) => (
            <li key={id}>
              <a href={root + alternativePath(language, id)}>
                <strong>{alternativeLabel(language, id)}</strong>
              </a>
            </li>
          ))}
          <li>
            <a href={root + indexPath(language)}>
              <strong>{consoleCopy[language].allConsoles}</strong>
            </a>
          </li>
        </ul>
        <Downloads language={language} />
      </section>
    </Frame>
  );
}
