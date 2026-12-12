// Writes the home page's text into the built HTML, once per language
// (dist/index.html, dist/pt/index.html, dist/es/index.html). Without this the
// page reaches search engines and link previews as an empty <div id="root">:
// they read the text here, and the browser then draws the page as before.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const web = fileURLToPath(new URL("../", import.meta.url));
const dist = `${web}dist/`;
const SITE = "https://lincee.site/";
const pages = [
  { id: "en", folder: "", locale: "en_US" },
  { id: "pt-BR", folder: "pt/", locale: "pt_BR" },
  { id: "es", folder: "es/", locale: "es_ES" },
];

// Just enough of a browser for the page's modules to load and draw once.
// Effects never run here, so nothing listens, measures or fetches.
const noop = () => {};
const browser = {
  location: { pathname: "/", search: "", href: SITE },
  navigator: { userAgent: "", language: "en", languages: ["en"] },
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  document: {
    title: "",
    hidden: false,
    documentElement: { lang: "en" },
    querySelector: () => null,
    getElementById: () => null,
    addEventListener: noop,
    removeEventListener: noop,
  },
};
const window = {
  ...browser,
  innerWidth: 1280,
  innerHeight: 800,
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
  addEventListener: noop,
  removeEventListener: noop,
  setInterval: () => 0,
  clearInterval: noop,
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: noop,
};
for (const [name, value] of Object.entries({ ...browser, window }))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** Sets the content of the <meta> or the href of the <link> the pattern names. */
function setAttribute(html, tag, value) {
  const pattern = new RegExp(`(<${tag.replace(/ /g, "\\s+")}[^>]*?(?:content|href)=")[^"]*(")`);
  if (!pattern.test(html)) throw new Error(`index.html has no ${tag}`);
  return html.replace(pattern, (_, start, end) => start + escape(value) + end);
}

const template = readFileSync(`${dist}index.html`, "utf8");
const vite = await createServer({
  root: web,
  configFile: `${web}vite.config.ts`,
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false },
});
try {
  for (const page of pages) {
    browser.location.pathname = `/${page.folder}`;
    browser.location.href = SITE + page.folder;
    vite.moduleGraph.invalidateAll();
    const { t } = await vite.ssrLoadModule("/src/i18n.ts");
    const { Website } = await vite.ssrLoadModule("/src/Website.tsx");
    const body = renderToString(createElement(Website));

    const title = t("Lince: free retro game launcher for Windows and Linux");
    const description = t(
      "Lince is a free, open-source launcher for retro games on Windows and Linux. One library from NES to PlayStation 3, emulators set up for you, and online Parties your friends join from the browser.",
    );
    const url = SITE + page.folder;
    let html = template
      .replace(/<html lang="[^"]*"/, `<html lang="${page.id}"`)
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
      .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
    html = setAttribute(html, 'meta name="description"', description);
    html = setAttribute(html, 'meta property="og:title"', title);
    html = setAttribute(html, 'meta name="twitter:title"', title);
    html = setAttribute(html, 'meta property="og:description"', description);
    html = setAttribute(html, 'meta name="twitter:description"', description);
    html = setAttribute(html, 'meta property="og:url"', url);
    html = setAttribute(html, 'meta property="og:locale"', page.locale);
    html = setAttribute(html, 'link rel="canonical"', url);
    if (!html.includes(body)) throw new Error("The page's text was not written");
    // One folder down, the page's relative files are one level up.
    if (page.folder) html = html.replace(/((?:src|href)=")\.\//g, "$1../");

    mkdirSync(dist + page.folder, { recursive: true });
    writeFileSync(`${dist}${page.folder}index.html`, html);
    console.log(`Prerendered ${page.folder || "/"} (${page.id}, ${body.length} characters)`);
  }
} finally {
  await vite.close();
}
