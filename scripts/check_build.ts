/**
 * Checks the built site in apps/web/out and reports what a page makes a browser load.
 *
 *     node scripts/check_build.ts             fails on an unexpected file or script
 *     node scripts/check_build.ts --baseline  also stores the sizes in apps/web/size-baseline.json
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";

const WEB = join(import.meta.dirname, "../apps/web");
const OUT = join(WEB, "out");
const BASELINE = join(WEB, "size-baseline.json");

/** Every page is added here by hand. A route that nobody listed fails the build. */
const PAGES = ["404.html", "index.html"];
/**
 * Astro writes the React runtime even when no page has an island. No page below may load it. A
 * laboratory page will need its own rule here, with the limit of QR-04: 300,000 bytes after gzip.
 */
const UNUSED_RUNTIME = /^_astro\/client\.[\w-]+\.js$/;

const size = (content: string | Buffer) => {
  const bytes = Buffer.from(content);
  if (bytes.length === 0) return { raw: 0, gzip: 0, brotli: 0 };
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes).length, // quality 11 is the default
  };
};

const problems: string[] = [];
const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((f) => !f.isDirectory())
  .map((f) => join(f.parentPath, f.name).slice(OUT.length + 1))
  .filter((f) => !/(^|\/)\._[^/]*$/.test(f)); // written by macOS on external drives
let unusedRuntimeCount = 0;
for (const f of files) {
  if (PAGES.includes(f)) continue;
  if (UNUSED_RUNTIME.test(f)) {
    unusedRuntimeCount++;
    if (unusedRuntimeCount > 1) problems.push(`unexpected duplicate runtime file: out/${f}`);
    continue;
  }
  problems.push(`unexpected file: out/${f}`);
}

for (const page of PAGES) {
  if (!files.includes(page)) {
    problems.push(`missing file: out/${page}`);
    continue;
  }
  const html = readFileSync(join(OUT, page), "utf8");
  // Scripts in any form: a tag, a preload, an island, or a handler in an attribute.
  const script =
    /<script\b|<astro-island\b|\bmodulepreload\b|\bas=["']?script|\son\w+=|javascript:/i;
  const found = script.exec(html)?.[0];
  if (found) problems.push(`out/${page} loads a script, and it needs none: ${found.trim()}`);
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
  if (process.argv.includes("--baseline")) {
    writeFileSync(BASELINE, `${JSON.stringify(now, null, 2)}\n`);
  }
}

for (const p of problems) console.error(`FAIL  ${p}`);
console.log(`${files.length} files in out/, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
