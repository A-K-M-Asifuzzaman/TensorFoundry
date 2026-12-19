/**
 * Checks the built site in apps/web/out using a deterministic HTML tokenizer (no fragile tag
 * regexes — resolves F01 / CodeQL js/bad-tag-filter and F26 bypasses), verifies exact CSP
 * directives (F25), font SHA-256 digests and SIL OFL 1.1 license files (F13), CSS/JS external
 * URLs, and per-route JS/font budgets (QR-04 & F33).
 *
 *     node scripts/check_build.ts             fails on any violation
 *     node scripts/check_build.ts --baseline  also updates apps/web/size-baseline.json
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import {
  buildHttpCsp,
  formatHeadersFile,
  parseHeadersFile,
  type RouteHeaderSpec,
  resolveHeadersForPath,
  STATIC_SECURITY_HEADERS,
} from "./security_headers.ts";

const WEB = join(import.meta.dirname, "../apps/web");
const OUT = join(WEB, "out");
const BASELINE = join(WEB, "size-baseline.json");

/** Static pages that must load zero JavaScript. */
const ZERO_JS_PAGES = ["404.html", "index.html"];
/** Public production interactive lesson pages (one React island + worker under strict CSP; QR-04 <= 300,000 B gzip JS). */
const ISLAND_PAGES = [
  "en/lessons/gradient-descent/index.html",
  "bn/lessons/gradient-descent/index.html",
];
/** Unfinished development specimen routes MUST NEVER appear in public production builds (P04 gate). */
const FORBIDDEN_SPECIMEN_PREFIXES = [
  "en/design-system/",
  "bn/design-system/",
  "en/workspace/",
  "bn/workspace/",
];
const ALL_PAGES = [...ZERO_JS_PAGES, ...ISLAND_PAGES];

/** Verified SHA-256 digests for every self-hosted font subset and its bundled SIL OFL 1.1 text. */
const EXPECTED_FONT_DIGESTS: Readonly<Record<string, string>> = {
  "fonts/anek-latin-var-latin.woff2":
    "92122f9be7cec14a2e0605f0bf982fa014cbb178b8bf2d9af644cccc421c585b",
  "fonts/anek-bangla-var-bengali.woff2":
    "8d94bb7783eefe71c650c27997c056c906b6b35437410ca62bb286003d962f6c",
  "fonts/noto-serif-var-latin.woff2":
    "9f36107f7918309d0ffcc7d12ba636a247af36ba337f91f836173dab66a3b27e",
  "fonts/noto-serif-bengali-var-bengali.woff2":
    "dc86ce93003b6dd15ef002208a2a5df9072b37e59de81ea4842f140f6ae9db34",
  "fonts/jetbrains-mono-var-latin.woff2":
    "2c32b9b3ee358c119e210f6f5195f9bd34894d78a785ff2e95d60e718e400af4",
  "fonts/anek-latin-OFL.txt": "bd2966aa52fbe4215f0836a98b4f5039e040ea9409360cff61a15ec4f1a1c6b4",
  "fonts/anek-bangla-OFL.txt": "bd2966aa52fbe4215f0836a98b4f5039e040ea9409360cff61a15ec4f1a1c6b4",
  "fonts/noto-serif-OFL.txt": "cee9892f9f0cc8fe882c9e9537ee6a89621d86ee7ceaf70b02e2b2b1c25c061a",
  "fonts/noto-serif-bengali-OFL.txt":
    "754f0e221aa7d5a915489f3bf1f20fe53ddc35ab2834a4d91656d78f9622de70",
  "fonts/jetbrains-mono-OFL.txt":
    "b2fe5e8987594e9ffd1d2ca52a2f5d73eb8335243893c5d6254b5ad69269591d",
};

const REQUIRED_CSP_DIRECTIVES: Readonly<Record<string, string>> = {
  "default-src": "'self'",
  "base-uri": "'none'",
  "object-src": "'none'",
  "form-action": "'self'",
  "connect-src": "'self'",
  "img-src": "'self' data:",
  "font-src": "'self'",
  "worker-src": "'self'",
};

const ALLOWED_ASSET_EXTERNAL_URLS = new Set([
  "http://www.w3.org/1998/Math/MathML",
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1999/xhtml",
  "http://www.w3.org/1999/xlink",
  "http://www.w3.org/XML/1998/namespace",
  "https://react.dev/errors/",
  "https://github.com/A-K-M-Asifuzzaman/TensorFoundry",
]);

const CLIENT_RUNTIME = /^_astro\/client\.[\w-]+\.js$/;
const ASTRO_ASSET = /^_astro\/[\w.-]+\.(?:js|css)$/;
const FORBIDDEN_ASSET = /^_astro\/lab\.worker-/;
const MAX_ISLAND_JS_GZIP = 300_000;
/**
 * Plain scripts that must run before the first drawing, which an Astro module cannot (it is deferred).
 * Each is named here, allowed only if a lesson page loads it, and counted in that page's budget.
 */
const PAGE_SCRIPTS = new Set(["lesson-saved.js"]);

interface HtmlElement {
  readonly tag: string;
  readonly attrs: ReadonlyMap<string, string>;
  /** Full ordered list of attribute occurrences so duplicate attributes cannot smuggle values. */
  readonly attrList: ReadonlyArray<readonly [string, string]>;
  readonly rawText?: string;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  colon: ":",
  sol: "/",
  tab: "\t",
  newline: "\n",
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:#x([0-9a-f]+)|#([0-9]+)|([a-z]+));?/gi, (m, hex, dec, named) => {
    if (hex) {
      const cp = Number.parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    if (dec) {
      const cp = Number.parseInt(dec, 10);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    const low = String(named).toLowerCase();
    return Object.hasOwn(NAMED_ENTITIES, low) ? (NAMED_ENTITIES[low] ?? m) : m;
  });
}

/**
 * Deterministic state-machine HTML tokenizer covering start tags, attributes, comments, and
 * raw-text `<script>` / `<style>` elements (including mixed-case and whitespace-padded end tags
 * such as `</SCRIPT   >`). Avoids regex-based HTML tag filters completely.
 */
function parseHtmlElements(html: string): HtmlElement[] {
  const elements: HtmlElement[] = [];
  const len = html.length;
  let i = 0;

  const isWs = (ch: string) =>
    ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";
  const isNameChar = (ch: string) => /[A-Za-z0-9:-]/.test(ch);

  while (i < len) {
    const lt = html.indexOf("<", i);
    if (lt === -1) break;
    i = lt + 1;
    if (i >= len) break;

    // Comment <!-- ... --> (handles HTML5 abrupt-closing <!--> and <!--->)
    if (html.startsWith("!--", i)) {
      if (html[i + 3] === ">") {
        i += 4;
      } else if (html.startsWith("->", i + 3)) {
        i += 5;
      } else {
        const end = html.indexOf("-->", i + 3);
        i = end === -1 ? len : end + 3;
      }
      continue;
    }
    // DOCTYPE or processing instruction
    if (html[i] === "!" || html[i] === "?") {
      const end = html.indexOf(">", i + 1);
      i = end === -1 ? len : end + 1;
      continue;
    }
    // Closing tag
    if (html[i] === "/") {
      const end = html.indexOf(">", i + 1);
      i = end === -1 ? len : end + 1;
      continue;
    }

    // Tag name
    const nameStart = i;
    while (i < len && isNameChar(html[i] ?? "")) i++;
    if (i === nameStart) continue;
    const tag = html.slice(nameStart, i).toLowerCase();

    // Attributes (store every occurrence in attrList so duplicate attributes are all checked)
    const attrs = new Map<string, string>();
    const attrList: Array<readonly [string, string]> = [];
    while (i < len) {
      while (i < len && isWs(html[i] ?? "")) i++;
      if (i >= len) break;
      const ch = html[i] ?? "";
      if (ch === ">") {
        i++;
        break;
      }
      if (ch === "/") {
        i++;
        if (html[i] === ">") {
          i++;
          break;
        }
        continue;
      }
      const attrStart = i;
      while (i < len && !isWs(html[i] ?? "") && !"=/>\"'".includes(html[i] ?? "")) i++;
      // Guard against infinite loops on stray quotes or '=' such as <p "x">
      if (i === attrStart) {
        i++;
        continue;
      }
      const attrName = html.slice(attrStart, i).toLowerCase();
      while (i < len && isWs(html[i] ?? "")) i++;
      let attrValue = "";
      if (html[i] === "=") {
        i++;
        while (i < len && isWs(html[i] ?? "")) i++;
        const quote = html[i] ?? "";
        if (quote === '"' || quote === "'") {
          i++;
          const valStart = i;
          const valEnd = html.indexOf(quote, i);
          if (valEnd === -1) {
            attrValue = html.slice(valStart);
            i = len;
          } else {
            attrValue = html.slice(valStart, valEnd);
            i = valEnd + 1;
          }
        } else {
          const valStart = i;
          while (i < len && !isWs(html[i] ?? "") && html[i] !== ">") i++;
          attrValue = html.slice(valStart, i);
        }
      }
      if (attrName) {
        const decoded = decodeHtmlEntities(attrValue);
        if (!attrs.has(attrName)) attrs.set(attrName, decoded);
        attrList.push([attrName, decoded]);
      }
    }

    // Raw text elements (<script>, <style>): scan until a valid closing tag `</tag...>`
    if (tag === "script" || tag === "style") {
      const bodyStart = i;
      let bodyEnd = len;
      let scan = i;
      while (scan < len) {
        const closeStart = html.indexOf("</", scan);
        if (closeStart === -1) break;
        const afterSlash = closeStart + 2;
        const candidate = html.slice(afterSlash, afterSlash + tag.length).toLowerCase();
        const afterName = html[afterSlash + tag.length] ?? "";
        if (candidate === tag && (afterName === ">" || isWs(afterName) || afterName === "/")) {
          const closeGt = html.indexOf(">", afterSlash + tag.length);
          bodyEnd = closeStart;
          i = closeGt === -1 ? len : closeGt + 1;
          break;
        }
        scan = closeStart + 2;
      }
      if (bodyEnd === len) i = len;
      elements.push({ tag, attrs, attrList, rawText: html.slice(bodyStart, bodyEnd) });
    } else {
      elements.push({ tag, attrs, attrList });
    }
  }
  return elements;
}

const size = (content: string | Buffer) => {
  const bytes = Buffer.from(content);
  if (bytes.length === 0) return { raw: 0, gzip: 0, brotli: 0 };
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes).length,
  };
};

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

function stripControlAndSpace(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    if (raw.charCodeAt(i) > 32) out += raw[i];
  }
  return out;
}

function isExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  const normalized = stripControlAndSpace(trimmed);
  // Matches http://, https://, http:/, https:/, //, /\, \/ and \\ host prefixes
  if (/^(?:https?:[/\\]+|[/\\]{2})/i.test(normalized)) return trimmed;
  return null;
}

const UNSAFE_URI_SCHEMES = ["javascript:", "vbscript:", "data:"] as const;

function unsafeUriScheme(raw: string): string | null {
  const normalized = stripControlAndSpace(raw).toLowerCase();
  for (const scheme of UNSAFE_URI_SCHEMES) {
    if (normalized.startsWith(scheme)) return scheme;
  }
  return null;
}

function parseSrcsetUrls(srcset: string): string[] {
  return srcset
    .split(",")
    .map((entry) => entry.trim().split(/\s+/)[0] ?? "")
    .filter(Boolean);
}

function validateCspPolicy(page: string, policyRaw: string | undefined, problems: string[]): void {
  if (!policyRaw) {
    problems.push(`out/${page} is missing its Content Security Policy meta element`);
    return;
  }
  const directives = new Map<string, string>();
  for (const part of policyRaw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const space = trimmed.search(/\s/);
    const name = (space === -1 ? trimmed : trimmed.slice(0, space)).toLowerCase();
    const val = space === -1 ? "" : trimmed.slice(space + 1).trim();
    if (directives.has(name)) {
      problems.push(`out/${page} CSP contains duplicate directive: ${name}`);
    } else {
      directives.set(name, val);
    }
  }

  for (const [dir, expected] of Object.entries(REQUIRED_CSP_DIRECTIVES)) {
    const actual = directives.get(dir);
    if (actual !== expected) {
      problems.push(
        `out/${page} CSP directive ${dir} must be "${expected}", got "${actual ?? "missing"}"`,
      );
    }
  }

  for (const dir of ["script-src", "style-src"]) {
    const val = directives.get(dir);
    if (!val) {
      problems.push(`out/${page} CSP is missing ${dir}`);
      continue;
    }
    const tokens = val.split(/\s+/);
    if (!tokens.includes("'self'")) {
      problems.push(`out/${page} CSP ${dir} must include 'self'`);
    }
    for (const tok of tokens) {
      if (tok === "'self'") continue;
      if (/^'sha(?:256|384|512)-[A-Za-z0-9+/]+=*'$/.test(tok)) continue;
      problems.push(`out/${page} CSP ${dir} contains disallowed token: ${tok}`);
    }
  }
}

const problems: string[] = [];
const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((f) => !f.isDirectory())
  .map((f) => join(f.parentPath, f.name).slice(OUT.length + 1))
  .filter((f) => !/(^|\/)\._[^/]*$/.test(f));

const fileSet = new Set(files);

function inspectCommonPageSecurity(
  page: string,
  elements: readonly HtmlElement[],
  allowScripts: boolean,
): { inlineJs: string; inlineCss: string; csp: string | undefined } {
  let csp: string | undefined;
  let hasNoindex = false;
  const inlineJsChunks: string[] = [];
  const inlineCssChunks: string[] = [];

  for (const el of elements) {
    if (el.tag === "base") {
      problems.push(`out/${page} contains forbidden <base> element`);
    }

    if (el.tag === "meta") {
      const httpEquiv = (el.attrs.get("http-equiv") ?? "").trim().toLowerCase();
      const metaName = (el.attrs.get("name") ?? "").trim().toLowerCase();
      const content = el.attrs.get("content") ?? "";
      if (metaName === "robots" && /\bnoindex\b/i.test(content)) {
        hasNoindex = true;
      }
      if (httpEquiv === "content-security-policy") {
        if (csp !== undefined) {
          problems.push(`out/${page} contains duplicate Content Security Policy meta element`);
        }
        csp = content;
      } else if (httpEquiv === "refresh") {
        // Matches both `0;url=https://...` and `0; https://...`
        const afterSemi = content.includes(";")
          ? content.slice(content.indexOf(";") + 1).trim()
          : "";
        const target = afterSemi
          .replace(/^url\s*=\s*/i, "")
          .replace(/^['"]|['"]$/g, "")
          .trim();
        const ext = isExternalUrl(target);
        if (ext) problems.push(`out/${page} redirects to another site: ${ext}`);
      }
    }

    for (const [attr, val] of el.attrList) {
      if (attr.startsWith("on")) {
        if (!allowScripts) {
          problems.push(`out/${page} loads a script, and it needs none: ${attr}=`);
        } else {
          problems.push(`out/${page} contains an inline event handler: ${attr}=`);
        }
      }
      if (attr === "style") {
        problems.push(`out/${page} contains an inline style attribute, which violates strict CSP`);
      }
      if (attr === "srcdoc") {
        problems.push(`out/${page} contains forbidden srcdoc attribute`);
      }
      const isEmptyFavicon =
        el.tag === "link" &&
        attr === "href" &&
        (el.attrs.get("rel") ?? "").toLowerCase() === "icon" &&
        val.trim() === "data:,";
      const badScheme = isEmptyFavicon ? null : unsafeUriScheme(val);
      if (badScheme) {
        if (!allowScripts) {
          problems.push(`out/${page} loads a script, and it needs none: ${badScheme}`);
        } else {
          problems.push(`out/${page} contains a disallowed URI scheme: ${badScheme}`);
        }
      }
      if (
        attr === "src" ||
        attr === "poster" ||
        attr === "data" ||
        attr === "action" ||
        attr === "formaction" ||
        attr === "xlink:href"
      ) {
        const ext = isExternalUrl(val);
        if (ext) problems.push(`out/${page} loads from another site: ${ext}`);
      }
      if (attr === "ping") {
        for (const u of val.trim().split(/\s+/).filter(Boolean)) {
          const ext = isExternalUrl(u);
          if (ext) problems.push(`out/${page} loads from another site: ${ext}`);
        }
      }
      if (attr === "href" && el.tag !== "a") {
        const ext = isExternalUrl(val);
        if (ext) problems.push(`out/${page} loads from another site: ${ext}`);
      }
      if (attr === "srcset" || attr === "imagesrcset") {
        for (const u of parseSrcsetUrls(val)) {
          const ext = isExternalUrl(u);
          if (ext) problems.push(`out/${page} loads from another site: ${ext}`);
        }
      }
    }

    if (!allowScripts) {
      if (el.tag === "script" || el.tag === "astro-island") {
        problems.push(`out/${page} loads a script, and it needs none: <${el.tag}`);
      }
      if (el.tag === "link") {
        const rel = (el.attrs.get("rel") ?? "").toLowerCase();
        const asAttr = (el.attrs.get("as") ?? "").toLowerCase();
        if (rel.split(/\s+/).includes("modulepreload")) {
          problems.push(`out/${page} loads a script, and it needs none: modulepreload`);
        }
        if (asAttr === "script") {
          problems.push(`out/${page} loads a script, and it needs none: as="script"`);
        }
      }
    } else if (el.tag === "script" && !el.attrs.has("src") && el.rawText) {
      inlineJsChunks.push(el.rawText);
    }

    if (el.tag === "style" && el.rawText) {
      inlineCssChunks.push(el.rawText);
    }
  }

  validateCspPolicy(page, csp, problems);
  if (allowScripts && hasNoindex) {
    problems.push(`out/${page} production lesson page must not carry noindex`);
  }
  return {
    inlineJs: inlineJsChunks.join("\n"),
    inlineCss: inlineCssChunks.join("\n"),
    csp,
  };
}

/** Collect every `/_astro/*.js` and `/_astro/*.css` asset transitively referenced by an island page. */
const referencedAssets = new Set<string>();
function collectAstroAssets(
  pageHtml: string,
  elements: readonly HtmlElement[],
): { js: Set<string>; css: Set<string> } {
  const js = new Set<string>();
  const css = new Set<string>();
  const queue: string[] = [];

  const register = (asset: string) => {
    if (asset.endsWith(".css")) {
      css.add(asset);
      referencedAssets.add(asset);
    } else if (asset.endsWith(".js") && !js.has(asset)) {
      js.add(asset);
      referencedAssets.add(asset);
      queue.push(asset);
    }
  };

  for (const el of elements) {
    for (const val of el.attrs.values()) {
      for (const [, asset] of val.matchAll(/\/(_astro\/[\w.-]+\.(?:js|css))/g)) {
        if (asset) register(asset);
      }
    }
  }
  // Also catch Astro island hydration URLs inside HTML attributes or module imports
  for (const [, asset] of pageHtml.matchAll(/\/(_astro\/[\w.-]+\.(?:js|css))/g)) {
    if (asset) register(asset);
  }

  while (queue.length > 0) {
    const current = queue.pop();
    if (!current || !fileSet.has(current)) continue;
    const code = readFileSync(join(OUT, current), "utf8");
    for (const [, dep] of code.matchAll(/["'`](?:\.\/|\/_astro\/)([\w.-]+\.js)["'`]/g)) {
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

const routeHeaders: RouteHeaderSpec[] = [];

for (const page of ZERO_JS_PAGES) {
  if (!fileSet.has(page)) {
    problems.push(`missing file: out/${page}`);
    continue;
  }
  const html = readFileSync(join(OUT, page), "utf8");
  const elements = parseHtmlElements(html);
  const { csp } = inspectCommonPageSecurity(page, elements, false);
  const route = page === "index.html" ? "/" : `/${page}`;
  routeHeaders.push({ route, csp: buildHttpCsp(csp ?? null) });
}

const islandBudgets: Record<string, { jsGzip: number; cssGzip: number; htmlGzip: number }> = {};

for (const page of ISLAND_PAGES) {
  if (!fileSet.has(page)) {
    problems.push(`missing file: out/${page}`);
    continue;
  }
  const html = readFileSync(join(OUT, page), "utf8");
  const elements = parseHtmlElements(html);
  const { inlineJs, csp } = inspectCommonPageSecurity(page, elements, true);
  const route = `/${page.replace(/index\.html$/, "")}`;
  routeHeaders.push({ route, csp: buildHttpCsp(csp ?? null) });

  const { js, css } = collectAstroAssets(html, elements);
  for (const el of elements) {
    const src = el.tag === "script" ? (el.attrs.get("src") ?? "").replace(/^\//, "") : "";
    if (PAGE_SCRIPTS.has(src)) {
      js.add(src);
      referencedAssets.add(src);
    }
  }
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
  const totalJsGzip = jsGzip + size(inlineJs).gzip;
  if (totalJsGzip > MAX_ISLAND_JS_GZIP) {
    problems.push(
      `out/${page} exceeds the QR-04 JavaScript budget: ${totalJsGzip} > ${MAX_ISLAND_JS_GZIP} bytes gzip`,
    );
  }
  islandBudgets[page] = { jsGzip: totalJsGzip, cssGzip, htmlGzip: size(html).gzip };
}

// Generate and verify production HTTP security response headers (`apps/web/out/_headers` — P04 gate)
const headersContent = formatHeadersFile(routeHeaders);
writeFileSync(join(OUT, "_headers"), headersContent, "utf8");
fileSet.add("_headers");
if (!files.includes("_headers")) files.push("_headers");
const parsedHeaders = parseHeadersFile(headersContent);
for (const { route } of routeHeaders) {
  const effective = resolveHeadersForPath(route, parsedHeaders);
  const cspHeader = effective["content-security-policy"] ?? "";
  if (!cspHeader.includes("frame-ancestors 'none'")) {
    problems.push(`out/_headers for ${route} is missing frame-ancestors 'none'`);
  }
  if (/unsafe-inline|unsafe-eval/i.test(cspHeader)) {
    problems.push(`out/_headers for ${route} must not allow unsafe-inline or unsafe-eval`);
  }
  for (const [name, expected] of STATIC_SECURITY_HEADERS) {
    if (effective[name.toLowerCase()] !== expected) {
      problems.push(`out/_headers for ${route} is missing required header ${name}: ${expected}`);
    }
  }
}

// Verify every font subset and SIL OFL 1.1 license file exists and matches its exact SHA-256 digest
for (const [fontFile, expectedHash] of Object.entries(EXPECTED_FONT_DIGESTS)) {
  if (!fileSet.has(fontFile)) {
    problems.push(`missing font or license file: out/${fontFile}`);
    continue;
  }
  const actualHash = sha256(readFileSync(join(OUT, fontFile)));
  if (actualHash !== expectedHash) {
    problems.push(
      `font or license digest mismatch for out/${fontFile}: expected ${expectedHash.slice(0, 12)}, got ${actualHash.slice(0, 12)}`,
    );
  }
}

// Scan CSS and JS assets in out/_astro/ for disallowed external URLs (F26)
for (const asset of referencedAssets) {
  if (!fileSet.has(asset)) continue;
  const content = readFileSync(join(OUT, asset), "utf8");
  for (const [url] of content.matchAll(/https?:\/\/[A-Za-z0-9.-]+(?:\/[^\s"'`)]*)?/g)) {
    const clean = url.replace(/[.,;:'"]+$/, "");
    if (!ALLOWED_ASSET_EXTERNAL_URLS.has(clean)) {
      problems.push(`out/${asset} references external URL: ${clean}`);
    }
  }
  if (asset.endsWith(".css")) {
    for (const [, protoRel] of content.matchAll(/url\(\s*['"]?(\/\/[^)'"\s]+)/gi)) {
      if (protoRel)
        problems.push(`out/${asset} references protocol-relative external URL: ${protoRel}`);
    }
  }
}

let clientRuntimeCount = 0;
for (const f of files) {
  if (f === "_headers" || ALL_PAGES.includes(f) || Object.hasOwn(EXPECTED_FONT_DIGESTS, f)) {
    continue;
  }
  if (FORBIDDEN_SPECIMEN_PREFIXES.some((prefix) => f.startsWith(prefix))) {
    problems.push(`unfinished development specimen must not be published in production: out/${f}`);
    continue;
  }
  if (FORBIDDEN_ASSET.test(f)) {
    problems.push(`unexpected file: out/${f}`);
    continue;
  }
  if (CLIENT_RUNTIME.test(f)) {
    clientRuntimeCount++;
    if (clientRuntimeCount > 1) problems.push(`unexpected duplicate runtime file: out/${f}`);
    continue;
  }
  if ((ASTRO_ASSET.test(f) || PAGE_SCRIPTS.has(f)) && referencedAssets.has(f)) continue;
  problems.push(`unexpected file: out/${f}`);
}

if (problems.length === 0) {
  const html = readFileSync(join(OUT, "index.html"), "utf8");
  const elements = parseHtmlElements(html);
  const inlineCss = elements
    .filter((e) => e.tag === "style" && e.rawText)
    .map((e) => e.rawText ?? "")
    .join("");
  const none = size("");
  const now = {
    html: size(html),
    externalScript: none,
    inlineScript: none,
    style: size(inlineCss),
  };
  const before: typeof now = JSON.parse(readFileSync(BASELINE, "utf8"));
  console.log("The page / in bytes           raw    gzip  brotli   gzip before");
  for (const [name, s] of Object.entries(now)) {
    const cells = [s.raw, s.gzip, s.brotli].map((n) => String(n).padStart(8)).join("");
    const old = String(before[name as keyof typeof now]?.gzip ?? "-").padStart(14);
    console.log(name.padEnd(25) + cells + old);
  }
  console.log("\nPublic interactive lesson pages (gzip bytes; QR-04 JS budget <= 300,000):");
  for (const [page, b] of Object.entries(islandBudgets)) {
    console.log(
      `  /${page.replace(/index\.html$/, "")}`.padEnd(36) +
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
