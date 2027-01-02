// The guides' index page, apart from the guides' text so the home page's
// footer can link to it without loading the rest.
import type { Language } from "../../../shared/languages";

export const guidesPath: Record<Language, string> = {
  en: "guides/",
  "pt-BR": "pt/guias/",
  es: "es/guias/",
};
export const guidesLabel: Record<Language, string> = {
  en: "Guides and tools",
  "pt-BR": "Guias e ferramentas",
  es: "Guías y herramientas",
};
