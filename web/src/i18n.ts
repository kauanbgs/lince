import {
  detectLanguage,
  isLanguage,
  type Language,
} from "../../shared/languages";
import { pt, es } from "./translations";
export { languages } from "../../shared/languages";

/** Where each language's home page lives, so search engines can index every
 * translation: English at the root, the others in their own folder. */
export const languageFolders: Record<Language, string> = {
  en: "",
  "pt-BR": "pt/",
  es: "es/",
};
const FOLDER_PATH = /\/(pt|es)(?:\/(?:index\.html)?)?$/;
/** The language a /pt/ or /es/ page is in; null on every other page. */
const pathLanguage: Language | null = (() => {
  const match = FOLDER_PATH.exec(location.pathname);
  return match ? (match[1] === "pt" ? "pt-BR" : "es") : null;
})();
/** The site's root as a relative path, for pictures and links. */
export const ROOT = pathLanguage ? "../" : "./";

const STORAGE_KEY = "lince-web-language";
function saved(): Language | "system" {
  if (pathLanguage) return pathLanguage;
  const query = new URLSearchParams(location.search).get("lang");
  if (isLanguage(query) || query === "system") return query;
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : "system";
  } catch {
    return "system";
  }
}
export const preference = saved();
export const language: Language =
  preference === "system"
    ? detectLanguage(navigator.languages?.[0] || navigator.language || "en")
    : preference;

export function t(text: string, values?: Record<string, string>): string {
  const translated =
    (language === "es"
      ? es[text]
      : language === "pt-BR"
        ? pt[text]
        : undefined) ?? text;
  return values
    ? translated.replace(
        /\{(\w+)\}/g,
        (match, name: string) => values[name] ?? match,
      )
    : translated;
}

export function setLanguage(next: Language | "system") {
  try {
    if (next === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Keep the choice in the URL when browser storage is unavailable.
  }
  // The home page moves to the language's own address.
  if (!location.pathname.includes("/profile/")) {
    const folder = next === "system" ? "" : languageFolders[next];
    location.assign(new URL(ROOT + folder, location.href).href);
    return;
  }
  const url = new URL(location.href);
  url.searchParams.set("lang", next);
  location.assign(url.href);
}

document.documentElement.lang = language;
document.title = t("Lince: free game launcher for Windows and Linux");
document
  .querySelector('meta[name="description"]')
  ?.setAttribute(
    "content",
    t(
      "Lince is a free, open-source game launcher for Windows and Linux. PC games and consoles from NES to PlayStation 3 in one library, emulators set up for you, and online Parties your friends join from the browser.",
    ),
  );
