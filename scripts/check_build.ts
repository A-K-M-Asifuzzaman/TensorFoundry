/**
 * Checks the static export in apps/web/out and reports the JavaScript that the first page loads.
 *
 *     node scripts/check_build.ts             fails on an unexpected file or above the size limit
 *     node scripts/check_build.ts --baseline  also stores the sizes in apps/web/size-baseline.json
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";

const WEB = join(import.meta.dirname, "../apps/web");
const OUT = join(WEB, "out");
const BASELINE = join(WEB, "size-baseline.json");
const LIMIT = 300_000; // QR-04: bytes of JavaScript after gzip, for a laboratory page

/** Every page adds its files here by hand. A route that nobody listed fails the build. */
const EXPECTED = [
  "404.html",
  "__next.__PAGE__.txt",
  "__next._tree.txt",
  "_not-found.html",
  "_not-found.txt",
  "_not-found/__next._not-found.__PAGE__.txt",
  "_not-found/__next._tree.txt",
  "index.html",
  "index.txt",
];
const HASHED_ASSET = /^_next\/static\/[\w-]+\/[\w-]+\.js$/;

type Size = { files: number; raw: number; gzip: number; brotli: number };

function measure(files: string[]): Size {
  const size = { files: files.length, raw: 0, gzip: 0, brotli: 0 };
  for (const file of files) {
    const bytes = readFileSync(join(OUT, file));
    size.raw += bytes.length;
    size.gzip += gzipSync(bytes, { level: 9 }).length;
    size.brotli += brotliCompressSync(bytes).length; // quality 11 is the default
  }
  return size;
}

const problems: string[] = [];
const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((f) => !f.isDirectory())
  .map((f) => join(f.parentPath, f.name).slice(OUT.length + 1))
  .filter((f) => !/(^|\/)\._[^/]*$/.test(f)); // written by macOS on external drives
for (const f of files) {
  if (!EXPECTED.includes(f) && !HASHED_ASSET.test(f)) problems.push(`unexpected file: out/${f}`);
}
for (const f of EXPECTED) if (!files.includes(f)) problems.push(`missing file: out/${f}`);

// Every script named by a tag, including preloads. Old browsers alone load the noModule script.
const modern = new Set<string>();
const legacy = new Set<string>();
for (const [tag] of readFileSync(join(OUT, "index.html"), "utf8").matchAll(
  /<(?:script|link)\b[^>]*>/gi,
)) {
  const address = /\b(?:src|href)="([^"]+\.js)"/.exec(tag)?.[1];
  if (!address) continue;
  if (!address.startsWith("/")) problems.push(`script from another site: ${address}`);
  else (/\bnomodule\b/i.test(tag) ? legacy : modern).add(address.slice(1));
}
if (modern.size === 0)
  problems.push("no script found in index.html: the size report would be empty");

const now = { firstLoad: measure([...modern]), noModule: measure([...legacy]) };
const before: typeof now = JSON.parse(readFileSync(BASELINE, "utf8"));
console.log("JavaScript of / in bytes   files      raw     gzip   brotli");
for (const [name, s] of [
  ["first load", now.firstLoad],
  ["baseline", before.firstLoad],
  ["noModule, old browsers", now.noModule],
] as const) {
  const cells = [s.files, s.raw, s.gzip, s.brotli].map((n, i) => String(n).padStart(i ? 9 : 8));
  console.log(name.padEnd(24) + cells.join(""));
}
if (now.firstLoad.gzip > LIMIT) problems.push(`first load is above ${LIMIT} bytes with gzip`);
if (process.argv.includes("--baseline")) {
  writeFileSync(BASELINE, `${JSON.stringify(now, null, 2)}\n`);
}

for (const p of problems) console.error(`FAIL  ${p}`);
console.log(`${files.length} files in out/, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
