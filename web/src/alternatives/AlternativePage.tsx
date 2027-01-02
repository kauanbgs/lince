// One page per launcher people compare Lince with ("LaunchBox alternative"),
// written to plain HTML by scripts/prerender.mjs like the console pages.
import type { Language } from "../../../shared/languages";
import { Downloads, Frame, copy as consoleCopy, indexPath, pathsOf } from "../consoles/ConsolePage";
import { alternatives } from "./data";
import {
  alternativeIds,
  alternativeLabel,
  alternativeNames,
  alternativePath,
  type AlternativeId,
} from "./links";

interface Copy {
  compare: (name: string) => string;
  feature: string;
  checked: (name: string) => string;
  chooseLince: string;
  chooseOther: (name: string) => string;
  steps: string;
  faq: string;
  others: string;
  consoles: string;
}

const copy: Record<Language, Copy> = {
  en: {
    compare: (name) => `Lince and ${name} side by side`,
    feature: "Feature",
    checked: (name) =>
      `Compared in January 2027, using ${name}'s official pages. Lince makes this page and isn't affiliated with ${name}.`,
    chooseLince: "Choose Lince if",
    chooseOther: (name) => `Stay with ${name} if`,
    steps: "How to try it",
    faq: "Questions",
    others: "Other comparisons",
    consoles: "See every console Lince plays",
  },
  "pt-BR": {
    compare: (name) => `Lince e ${name} lado a lado`,
    feature: "Recurso",
    checked: (name) =>
      `Comparação feita em janeiro de 2027, com as páginas oficiais do ${name}. Esta página é do Lince, que não tem ligação com o ${name}.`,
    chooseLince: "Escolha o Lince se",
    chooseOther: (name) => `Fique com o ${name} se`,
    steps: "Como testar",
    faq: "Perguntas frequentes",
    others: "Outras comparações",
    consoles: "Veja todos os consoles que o Lince roda",
  },
  es: {
    compare: (name) => `Lince y ${name} frente a frente`,
    feature: "Función",
    checked: (name) =>
      `Comparación hecha en enero de 2027 con las páginas oficiales de ${name}. Esta página es de Lince, que no está afiliado a ${name}.`,
    chooseLince: "Elige Lince si",
    chooseOther: (name) => `Quédate con ${name} si`,
    steps: "Cómo probarlo",
    faq: "Preguntas frecuentes",
    others: "Otras comparaciones",
    consoles: "Mira todas las consolas que ejecuta Lince",
  },
};

export function AlternativePage({
  id,
  language,
  root,
}: {
  id: AlternativeId;
  language: Language;
  root: string;
}) {
  const text = alternatives[id][language];
  const shared = copy[language];
  const name = alternativeNames[id];
  return (
    <Frame language={language} root={root} paths={pathsOf((l) => alternativePath(l, id))}>
      <section className="cp-hero wrap">
        <h1>{text.h1}</h1>
        <p className="lede">{text.lede}</p>
        <Downloads language={language} />
        <p className="cp-intro">{text.intro}</p>
      </section>

      <section className="cp-section wrap">
        <h2>{shared.compare(name)}</h2>
        <table className="cp-compare">
          <thead>
            <tr>
              <th scope="col">{shared.feature}</th>
              <th scope="col">{"Lince"}</th>
              <th scope="col">{name}</th>
            </tr>
          </thead>
          <tbody>
            {text.rows.map(([feature, lince, other]) => (
              <tr key={feature}>
                <th scope="row">{feature}</th>
                <td data-name="Lince">{lince}</td>
                <td data-name={name}>{other}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="cp-games">{shared.checked(name)}</p>
      </section>

      <section className="cp-section wrap cp-choose">
        <div>
          <h2>{shared.chooseLince}</h2>
          <ul className="cp-needs">
            {text.chooseLince.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2>{shared.chooseOther(name)}</h2>
          <ul className="cp-needs">
            {text.chooseOther.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="cp-section wrap">
        <h2>{shared.steps}</h2>
        <ol className="cp-steps">
          {text.steps.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="faq wrap">
        <h2>{shared.faq}</h2>
        <div>
          {text.faq.map(([q, a], index) => (
            <details key={q} open={index < 3}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cp-section wrap">
        <h2>{shared.others}</h2>
        <ul className="cp-grid">
          {alternativeIds
            .filter((other) => other !== id)
            .map((other) => (
              <li key={other}>
                <a href={root + alternativePath(language, other)}>
                  <strong>{alternativeLabel(language, other)}</strong>
                </a>
              </li>
            ))}
          <li>
            <a href={root + indexPath(language)}>
              <strong>{consoleCopy[language].allConsoles}</strong>
              <span>{shared.consoles}</span>
            </a>
          </li>
        </ul>
        <Downloads language={language} />
      </section>
    </Frame>
  );
}
