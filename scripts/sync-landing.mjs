// Regenerates the repo root's landing-page entry (index.html, public/styles.css,
// public/script.js, public/assets/fonts/) from marketing/, which stays the one
// hand-edited source (and what /impeccable's tooling tracks). Run before every
// build/dev so the deployed homepage can never drift from marketing/ by hand.
//
// Root-level copies are generated, not edited directly - re-run this script
// (or just `npm run build` / `npm run dev`, which already do) after changing
// anything in marketing/.

import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, cpSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const marketing = join(root, "marketing");

function copyFile(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}

// 1. styles.css and script.js, copied verbatim - their own relative
//    references (styles.css's @font-face url()s, script.js's logic) don't
//    depend on where the HTML that links them lives.
copyFile(join(marketing, "styles.css"), join(root, "public", "styles.css"));
copyFile(join(marketing, "script.js"), join(root, "public", "script.js"));

// 2. Fonts, same relative path styles.css already expects (assets/fonts/...
//    resolved from /styles.css lands on /assets/fonts/...).
const fontsDir = join(marketing, "assets", "fonts");
const publicFontsDir = join(root, "public", "assets", "fonts");
rmSync(publicFontsDir, { recursive: true, force: true });
cpSync(fontsDir, publicFontsDir, { recursive: true });

// 3. index.html, copied with its root-relative asset paths rewritten (it's
//    served from "/" here, not from inside marketing/) - and its two icon
//    links pointed at the app's existing PWA icons instead of duplicating
//    marketing/assets/icons/, which are identical files.
let html = readFileSync(join(marketing, "index.html"), "utf8");
const replacements = [
  ['href="assets/icons/icon-192.png"', 'href="/icons/icon-192.png"'],
  ['href="assets/icons/apple-touch-icon.png"', 'href="/apple-touch-icon.png"'],
  ['href="styles.css"', 'href="/styles.css"'],
  ['src="script.js"', 'src="/script.js"'],
];
for (const [from, to] of replacements) {
  if (!html.includes(from)) {
    throw new Error(`sync-landing: expected to find ${JSON.stringify(from)} in marketing/index.html - it may have changed shape; update scripts/sync-landing.mjs's replacements to match.`);
  }
  html = html.replace(from, to);
}
writeFileSync(join(root, "index.html"), html);

console.log("sync-landing: regenerated index.html, public/styles.css, public/script.js, public/assets/fonts/ from marketing/");
