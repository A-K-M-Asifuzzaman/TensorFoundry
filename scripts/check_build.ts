/**
 * Checks the built site in apps/web/out and reports what a page makes a browser load.
 *
 *     node scripts/check_build.ts             fails on an unexpected file, script, origin or budget breach
 *     node scripts/check_build.ts --baseline  also stores the sizes in apps/web/size-baseline.json
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";

const WEB = join(import.meta.dirname, "../apps/web");
const OUT = join(WEB, "out");
const BASELINE = join(WEB, "size-baseline.json");

/** Static pages that must load zero JavaScript. */
const ZERO_JS_PAGES = ["404.html", "index.html"];
/** Interactive pages with one React island under strict CSP (budget QR-04: <= 300,000 B gzip JS). */
const ISLAND_PAGES = [
  "en/design-system/index.html",
  "bn/design-system/index.html",
  "en/workspace/index.html",
  "bn/workspace/index.html",
];
const ALL_PAGES = [...ZERO_JS_PAGES, ...ISLAND_PAGES];

/** Self-hosted SIL OFL 1.1 fonts, subset by script. */
const EXPECTED_FONTS = new Set([
  "fonts/anek-latin-var-latin.woff2",
  "fonts/anek-bangla-var-bengali.woff2",
  "fonts/noto-serif-var-latin.woff2",
  "fonts/noto-serif-bengali-var-bengali.woff2",
  "fonts/jetbrains-mono-var-latin.woff2",
]);

const CLIENT_RUNTIME = /^_astro\/client\.[\w-]+\.js$/;
const ASTRO_ASSET = /^_astro\/[\w.-]+\.(?:js|css)$/;
const FORBIDDEN_ASSET = /^_astro\/lab\.worker-/;
const MAX_ISLAND_JS_GZIP = 300_000;

const size = (content: string | Buffer) => {
  const bytes = Buffer.from(content);
  if (bytes.length === 0) return { raw: 0, gzip: 0, brotli: 0 };
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes).length,
  };
};

const problems: string[] = [];
const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((f) => !f.isDirectory())
  .map((f) => join(f.parentPath, f.name).slice(OUT.length + 1))
  .filter((f) => !/(^|\/)\._[^/]*$/.test(f)); // written by macOS on external drives

const fileSet = new Set(files);

function checkExternalOrigins(page: string, html: string): void {
  for (const [, address] of html.matchAll(
    /<(?!a\b)\w+\b[^>]*\b(?:src|href)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]*)/gi,
  )) {
    problems.push(`out/${page} loads from another site: ${address}`);
  }
  for (const [tag] of html.matchAll(/<meta\b[^>]*\bhttp-equiv\s*=\s*["']?refresh\b[^>]*>/gi)) {
    const target = /url\s*=\s*['"]?((?:https?:)?\/\/[^"'\s;>]*)/i.exec(tag)?.[1];
    if (target) problems.push(`out/${page} redirects to another site: ${target}`);
  }
}

/** Collect every `/_astro/*.js` and `/_astro/*.css` asset transitively referenced by an island page. */
const referencedAssets = new Set<string>();
function collectAstroAssets(pageHtml: string): { js: Set<string>; css: Set<string> } {
  const js = new Set<string>();
  const css = new Set<string>();
  const queue: string[] = [];

  for (const [, asset] of pageHtml.matchAll(/\/(_astro\/[\w.-]+\.(?:js|css))/g)) {
    if (!asset) continue;
    if (asset.endsWith(".css")) {
      css.add(asset);
      referencedAssets.add(asset);
    } else if (!js.has(asset)) {
      js.add(asset);
      referencedAssets.add(asset);
      queue.push(asset);
    }
  }

  while (queue.length > 0) {
    const current = queue.pop();
    if (!current || !fileSet.has(current)) continue;
    const code = readFileSync(join(OUT, current), "utf8");
    for (const [, dep] of code.matchAll(/["']\.\/([\w.-]+\.js)["']/g)) {
      const full = `_astro/${dep}`;
      if (fileSet.has(full) && !js.has(full)) {
        js.add(full);
        referencedAssets.add(full);
        queue.push(full);
      }
    }
  }
  return { js, css };
}

for (const page of ZERO_JS_PAGES) {
  if (!fileSet.has(page)) {
    problems.push(`missing file: out/${page}`);
    continue;
  }
  const html = readFileSync(join(OUT, page), "utf8");
  const script =
    /<script\b|<astro-island\b|\bmodulepreload\b|\bas=["']?script|\son\w+=|javascript:/i;
  const found = script.exec(html)?.[0];
  if (found) problems.push(`out/${page} loads a script, and it needs none: ${found.trim()}`);
  checkExternalOrigins(page, html);
}

const islandBudgets: Record<string, { jsGzip: number; cssGzip: number; htmlGzip: number }> = {};

for (const page of ISLAND_PAGES) {
  if (!fileSet.has(page)) {
    problems.push(`missing file: out/${page}`);
    continue;
  }
  const html = readFileSync(join(OUT, page), "utf8");
  if (!/<meta\b[^>]*http-equiv=["']?content-security-policy/i.test(html)) {
    problems.push(`out/${page} is missing its Content Security Policy meta element`);
  }
  if (/\sstyle\s*=/i.test(html)) {
    problems.push(`out/${page} contains an inline style attribute, which violates strict CSP`);
  }
  if (/\son\w+=|javascript:/i.test(html)) {
    problems.push(`out/${page} contains an inline event handler or javascript: URI`);
  }
  checkExternalOrigins(page, html);

  const { js, css } = collectAstroAssets(html);
  let jsGzip = 0;
  for (const f of js) {
    if (!fileSet.has(f)) problems.push(`out/${page} references missing script: out/${f}`);
    else jsGzip += size(readFileSync(join(OUT, f))).gzip;
  }
  let cssGzip = 0;
  for (const f of css) {
    if (!fileSet.has(f)) problems.push(`out/${page} references missing stylesheet: out/${f}`);
    else cssGzip += size(readFileSync(join(OUT, f))).gzip;
  }
  const inlineJs = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(([, body]) => body ?? "")
    .join("\n");
  const totalJsGzip = jsGzip + size(inlineJs).gzip;
  if (totalJsGzip > MAX_ISLAND_JS_GZIP) {
    problems.push(
      `out/${page} exceeds the QR-04 JavaScript budget: ${totalJsGzip} > ${MAX_ISLAND_JS_GZIP} bytes gzip`,
    );
  }
  islandBudgets[page] = { jsGzip: totalJsGzip, cssGzip, htmlGzip: size(html).gzip };
}

for (const font of EXPECTED_FONTS) {
  if (!fileSet.has(font)) problems.push(`missing font file: out/${font}`);
}

let clientRuntimeCount = 0;
for (const f of files) {
  if (ALL_PAGES.includes(f) || EXPECTED_FONTS.has(f)) continue;
  if (FORBIDDEN_ASSET.test(f)) {
    problems.push(`unexpected file: out/${f}`);
    continue;
  }
  if (CLIENT_RUNTIME.test(f)) {
    clientRuntimeCount++;
    if (clientRuntimeCount > 1) problems.push(`unexpected duplicate runtime file: out/${f}`);
    continue;
  }
  if (ASTRO_ASSET.test(f) && referencedAssets.has(f)) continue;
  problems.push(`unexpected file: out/${f}`);
}

if (problems.length === 0) {
  const html = readFileSync(join(OUT, "index.html"), "utf8");
  const styles = [...html.matchAll(/<style\b[^>]*>([^<]*)/gi)].map(([, css]) => css).join("");
  const none = size(""); // enforced above
  const now = { html: size(html), externalScript: none, inlineScript: none, style: size(styles) };
  const before: typeof now = JSON.parse(readFileSync(BASELINE, "utf8"));
  console.log("The page / in bytes           raw    gzip  brotli   gzip before");
  for (const [name, s] of Object.entries(now)) {
    const cells = [s.raw, s.gzip, s.brotli].map((n) => String(n).padStart(8)).join("");
    const old = String(before[name as keyof typeof now]?.gzip ?? "-").padStart(14);
    console.log(name.padEnd(25) + cells + old);
  }
  console.log("\nInteractive specimen pages (gzip bytes; QR-04 JS budget <= 300,000):");
  for (const [page, b] of Object.entries(islandBudgets)) {
    console.log(
      `  /${page.replace(/index\.html$/, "")}`.padEnd(25) +
        `html=${String(b.htmlGzip).padStart(6)}  css=${String(b.cssGzip).padStart(6)}  js=${String(b.jsGzip).padStart(7)}`,
    );
  }
  if (process.argv.includes("--baseline")) {
    writeFileSync(BASELINE, `${JSON.stringify(now, null, 2)}\n`);
  }
}

for (const p of problems) console.error(`FAIL  ${p}`);
console.log(`${files.length} files in out/, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
