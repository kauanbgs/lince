// Writes the site's pages as finished HTML, once per language, and the
// sitemap that lists them:
// - the home page (dist/index.html, dist/pt/, dist/es/). Without this it
//   reaches search engines and link previews as an empty <div id="root">:
//   they read the text here, and the browser then draws the page as before;
// - one page per console (dist/ps2/, dist/pt/ps2/...) and their index
//   (dist/consoles/...), plain text pages with no script of their own;
// - one page per launcher Lince is compared with (dist/launchbox-alternative/,
//   dist/pt/alternativa-ao-launchbox/...), plain text too;
// - the guides and free tools (dist/guides/, dist/pt/guias/ and the pages they
//   list). Only a tool's page has a script: its own, from src/guides/tools.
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
if (!template.includes('<div id="root"></div>'))
  throw new Error("Run vite build first: dist/index.html is already prerendered");
const consoleCss = readFileSync(`${web}src/consoles/console.css`, "utf8");

/** Writes one page: the template with this page's text, language and tags. */
function writePage({ path, language, locale, title, description, body, alternates, standalone, data, script }) {
  const url = SITE + path;
  let html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${language}"`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
  html = setAttribute(html, 'meta name="description"', description);
  html = setAttribute(html, 'meta property="og:title"', title);
  html = setAttribute(html, 'meta name="twitter:title"', title);
  html = setAttribute(html, 'meta property="og:description"', description);
  html = setAttribute(html, 'meta name="twitter:description"', description);
  html = setAttribute(html, 'meta property="og:url"', url);
  html = setAttribute(html, 'meta property="og:locale"', locale);
  html = setAttribute(html, 'link rel="canonical"', url);
  const links = Object.entries(alternates)
    .map(([lang, href]) => `<link rel="alternate" hreflang="${lang}" href="${SITE + href}" />`)
    .concat(`<link rel="alternate" hreflang="x-default" href="${SITE + alternates.en}" />`)
    .join("\n    ");
  html = html
    .replace(/\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*" \/>/g, "")
    .replace(/(<link rel="canonical"[^>]*>)/, (tag) => `${tag}\n    ${links}`);
  if (standalone) {
    // Plain text pages: the site's styles, no script of the home page.
    html = html
      .replace(/\s*<script type="module"[^>]*><\/script>/, "")
      .replace(/\s*<link rel="modulepreload"[^>]*>/g, "")
      .replace("</head>", () => `  <style>${consoleCss}</style>\n  </head>`);
  }
  if (data)
    html = html.replace(
      "</head>",
      () => `  <script type="application/ld+json">${JSON.stringify(data)}</script>\n  </head>`,
    );
  // A tool page's own script, inline so the page needs no other file.
  if (script) html = html.replace("</body>", () => `  <script>${script}</script>\n  </body>`);
  if (!html.includes(body)) throw new Error(`The text of /${path} was not written`);
  // A page n folders down finds the site's relative files n levels up.
  const depth = path.split("/").length - 1;
  if (depth) html = html.replace(/((?:src|href)=")\.\//g, `$1${"../".repeat(depth)}`);
  mkdirSync(dist + path, { recursive: true });
  writeFileSync(`${dist}${path}index.html`, html);
  return path;
}

const breadcrumbs = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: SITE + path,
  })),
});

const vite = await createServer({
  root: web,
  configFile: `${web}vite.config.ts`,
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true, hmr: false, ws: false },
});
/** Every page written, with its address in each language, for the sitemap. */
const written = [];
try {
  const homes = Object.fromEntries(pages.map((page) => [page.id, page.folder]));
  for (const page of pages) {
    browser.location.pathname = `/${page.folder}`;
    browser.location.href = SITE + page.folder;
    vite.moduleGraph.invalidateAll();
    const { t } = await vite.ssrLoadModule("/src/i18n.ts");
    const { Website } = await vite.ssrLoadModule("/src/Website.tsx");
    writePage({
      path: page.folder,
      language: page.id,
      locale: page.locale,
      title: t("Lince: free game launcher for Windows and Linux"),
      description: t(
        "Lince is a free, open-source game launcher for Windows and Linux. PC games and consoles from NES to PlayStation 3 in one library, emulators set up for you, and online Parties your friends join from the browser.",
      ),
      body: renderToString(createElement(Website)),
      alternates: homes,
    });
  }
  written.push(homes);

  const { consoles } = await vite.ssrLoadModule("/src/consoles/data.ts");
  const { ConsolePage, ConsolesIndex, copy, consolePath, indexPath } =
    await vite.ssrLoadModule("/src/consoles/ConsolePage.tsx");
  const byLanguage = (path) => Object.fromEntries(pages.map((page) => [page.id, path(page.id)]));
  const indexes = byLanguage(indexPath);
  for (const page of pages) {
    const text = copy[page.id];
    const path = indexPath(page.id);
    writePage({
      path,
      language: page.id,
      locale: page.locale,
      title: text.indexTitle,
      description: text.indexDescription,
      body: renderToString(createElement(ConsolesIndex, { language: page.id, root: "../".repeat(path.split("/").length - 1) })),
      alternates: indexes,
      standalone: true,
      data: breadcrumbs([["Lince", page.folder], [text.allConsoles, path]]),
    });
  }
  written.push(indexes);
  for (const item of consoles) {
    const alternates = byLanguage((language) => consolePath(language, item.slug));
    for (const page of pages) {
      const text = copy[page.id];
      const path = consolePath(page.id, item.slug);
      writePage({
        path,
        language: page.id,
        locale: page.locale,
        title: text.title(item),
        description: text.description(item),
        body: renderToString(
          createElement(ConsolePage, {
            console: item,
            language: page.id,
            root: "../".repeat(path.split("/").length - 1),
          }),
        ),
        alternates,
        standalone: true,
        data: breadcrumbs([
          ["Lince", page.folder],
          [text.allConsoles, indexPath(page.id)],
          [item.name[page.id], path],
        ]),
      });
    }
    written.push(alternates);
  }

  const { alternativeIds, alternativePath, alternativeLabel } =
    await vite.ssrLoadModule("/src/alternatives/links.ts");
  const { alternatives } = await vite.ssrLoadModule("/src/alternatives/data.ts");
  const { AlternativePage } = await vite.ssrLoadModule("/src/alternatives/AlternativePage.tsx");
  for (const id of alternativeIds) {
    const alternates = byLanguage((language) => alternativePath(language, id));
    for (const page of pages) {
      const text = alternatives[id][page.id];
      const path = alternates[page.id];
      writePage({
        path,
        language: page.id,
        locale: page.locale,
        title: text.title,
        description: text.description,
        body: renderToString(
          createElement(AlternativePage, {
            id,
            language: page.id,
            root: "../".repeat(path.split("/").length - 1),
          }),
        ),
        alternates,
        standalone: true,
        data: breadcrumbs([["Lince", page.folder], [alternativeLabel(page.id, id), path]]),
      });
    }
    written.push(alternates);
  }

  const { guides, guidePath } = await vite.ssrLoadModule("/src/guides/index.ts");
  const { guidesPath, guidesLabel } = await vite.ssrLoadModule("/src/guides/links.ts");
  const { GuidePage, GuidesIndex, guidesCopy } = await vite.ssrLoadModule("/src/guides/GuidePage.tsx");
  const tool = (name) => readFileSync(`${web}src/guides/tools/${name}.js`, "utf8");
  const scripts = {
    cue: tool("files") + tool("cue"),
    rom: tool("files") + tool("rom"),
    gamepad: tool("gamepad"),
  };
  for (const page of pages) {
    const path = guidesPath[page.id];
    writePage({
      path,
      language: page.id,
      locale: page.locale,
      title: guidesCopy[page.id].title,
      description: guidesCopy[page.id].description,
      body: renderToString(
        createElement(GuidesIndex, { language: page.id, root: "../".repeat(path.split("/").length - 1) }),
      ),
      alternates: guidesPath,
      standalone: true,
      data: breadcrumbs([["Lince", page.folder], [guidesLabel[page.id], path]]),
    });
  }
  written.push(guidesPath);
  for (const guide of guides) {
    const alternates = byLanguage((language) => guidePath(language, guide));
    for (const page of pages) {
      const text = guide.text[page.id];
      const path = alternates[page.id];
      writePage({
        path,
        language: page.id,
        locale: page.locale,
        title: text.title,
        description: text.description,
        body: renderToString(
          createElement(GuidePage, {
            guide,
            language: page.id,
            root: "../".repeat(path.split("/").length - 1),
          }),
        ),
        alternates,
        standalone: true,
        script: guide.tool && scripts[guide.tool],
        data: breadcrumbs([
          ["Lince", page.folder],
          [guidesLabel[page.id], guidesPath[page.id]],
          [text.h1, path],
        ]),
      });
    }
    written.push(alternates);
  }

  // Two pages at one address would silently overwrite each other.
  const addresses = written.flatMap((alternates) => Object.values(alternates));
  const repeated = addresses.filter((path, index) => addresses.indexOf(path) !== index);
  if (repeated.length) throw new Error(`Repeated addresses: ${repeated.join(", ")}`);
} finally {
  await vite.close();
}

// The sitemap lists every page with its translations. The demo (/play/) is
// left out: it has no text to index (scripts/build-play.mjs marks it noindex).
const entry = (path, alternates) =>
  `  <url>\n    <loc>${SITE + path}</loc>\n` +
  Object.entries(alternates)
    .map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE + href}" />\n`)
    .join("") +
  "  </url>\n";
writeFileSync(
  `${dist}sitemap.xml`,
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    written.flatMap((alternates) => Object.values(alternates).map((path) => entry(path, alternates))).join("") +
    "</urlset>\n",
);
console.log(`Prerendered ${written.length * pages.length} pages and wrote sitemap.xml`);
