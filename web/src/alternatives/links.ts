// The comparison pages' addresses and link texts, apart from their content so
// the home page's footer can list them without loading the rest.
import type { Language } from "../../../shared/languages";

export const alternativeIds = [
  "launchbox",
  "playnite",
  "hydra",
  "retroarch",
  "es-de",
  "retrobat",
  "parsec",
] as const;
export type AlternativeId = (typeof alternativeIds)[number];

export const alternativeNames: Record<AlternativeId, string> = {
  launchbox: "LaunchBox",
  playnite: "Playnite",
  hydra: "Hydra",
  retroarch: "RetroArch",
  "es-de": "ES-DE",
  retrobat: "RetroBat",
  parsec: "Parsec",
};

/** The page's address from the site's root, such as pt/alternativa-ao-hydra/. */
export const alternativePath = (language: Language, id: AlternativeId) =>
  ({
    en: `${id}-alternative/`,
    "pt-BR": `pt/alternativa-ao-${id}/`,
    es: `es/alternativa-a-${id}/`,
  })[language];

export const alternativeLabel = (language: Language, id: AlternativeId) =>
  ({
    en: `${alternativeNames[id]} alternative`,
    "pt-BR": `Alternativa ao ${alternativeNames[id]}`,
    es: `Alternativa a ${alternativeNames[id]}`,
  })[language];
