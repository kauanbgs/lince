// Puts the app's web build (docs/PLAY_WEB.md) at /play/ of the website, so
// every host that builds the site (Vercel for lincee.site, GitHub Pages)
// serves the demo the "Try the demo" button opens.
import { execSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const site = fileURLToPath(new URL("../dist/", import.meta.url));
const run = (command) => execSync(command, { cwd: root, stdio: "inherit" });

// A host that only installed the site's packages installs the app's too, and
// so does one whose cached copy misses a package the app gained since (Vercel
// keeps node_modules between builds).
const app = JSON.parse(readFileSync(`${root}package.json`, "utf8"));
const missing = Object.keys({
  ...app.dependencies,
  ...app.devDependencies,
}).filter((name) => !existsSync(`${root}node_modules/${name}/package.json`));
if (missing.length) {
  console.log(`Installing the app's packages (missing: ${missing.join(", ")})`);
  run("npm ci");
}
// The catalog comes from LaunchBox at each build. Without it the demo still
// has the free games and the player's sources, so a failure is only a warning.
try {
  run("node scripts/build-web-catalog.mjs");
} catch (error) {
  console.warn(`::warning::The game catalog was not built: ${error.message}`);
}
run("npx vite build --mode play");
rmSync(`${site}play`, { recursive: true, force: true });
cpSync(`${root}dist-play`, `${site}play`, { recursive: true });

// The demo is an app with no text of its own: search engines crawl it and
// find nothing to index. Tell them to skip it (the sitemap leaves it out too).
const page = `${site}play/index.html`;
const html = readFileSync(page, "utf8");
if (!html.includes("</head>")) throw new Error("dist/play/index.html has no </head>");
writeFileSync(
  page,
  html.replace(
    "</head>",
    () =>
      '  <meta name="robots" content="noindex" />\n' +
      '    <meta name="description" content="Try Lince in the browser: a demo of the free game launcher." />\n' +
      "  </head>",
  ),
);
console.log("Web build copied to dist/play/");
