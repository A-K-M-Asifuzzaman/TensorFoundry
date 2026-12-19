/**
 * Generates and validates production HTTP security response headers (`apps/web/out/_headers`)
 * compatible with static edge hosts (Cloudflare Pages, Netlify) and consumed directly by our
 * preview/test server (`scripts/preview_server.ts`) so Playwright tests verify real HTTP headers.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const STATIC_SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["X-Content-Type-Options", "nosniff"],
  ["X-Frame-Options", "DENY"],
  ["Referrer-Policy", "no-referrer"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  ["Cross-Origin-Resource-Policy", "same-origin"],
];

/**
 * Builds the HTTP Content-Security-Policy header value for a page by extending its built
 * Astro meta CSP (including exact per-page script hashes) with `frame-ancestors 'none'`,
 * which browsers enforce only on HTTP response headers (not `<meta>`).
 */
export function buildHttpCsp(metaCsp: string | null): string {
  const base =
    metaCsp && metaCsp.trim().length > 0
      ? metaCsp.trim().replace(/;+\s*$/, "")
      : [
          "default-src 'self'",
          "base-uri 'none'",
          "object-src 'none'",
          "form-action 'self'",
          "connect-src 'self'",
          "img-src 'self' data:",
          "font-src 'self'",
          "worker-src 'self'",
          "script-src 'none'",
          "style-src 'self'",
        ].join("; ");
  return base.includes("frame-ancestors") ? base : `${base}; frame-ancestors 'none'`;
}

export interface RouteHeaderSpec {
  readonly route: string;
  readonly csp: string;
}

/** Formats a deterministic `_headers` file for static edge hosts and local preview. */
export function formatHeadersFile(routes: readonly RouteHeaderSpec[]): string {
  const lines: string[] = [
    "# Production HTTP security response headers generated from built Astro pages.",
    "# Do not weaken CSP or remove frame-ancestors 'none'.",
    "",
    "/*",
  ];
  for (const [name, value] of STATIC_SECURITY_HEADERS) {
    lines.push(`  ${name}: ${value}`);
  }
  lines.push("");

  for (const { route, csp } of routes) {
    lines.push(route);
    lines.push(`  Content-Security-Policy: ${csp}`);
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

export interface ParsedHeadersBlock {
  readonly pattern: string;
  readonly headers: ReadonlyMap<string, string>;
}

/** Parses a `_headers` file into ordered route blocks (preserving exact header values). */
export function parseHeadersFile(text: string): ParsedHeadersBlock[] {
  const blocks: ParsedHeadersBlock[] = [];
  let current: { pattern: string; headers: Map<string, string> } | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (!rawLine.startsWith(" ") && !rawLine.startsWith("\t")) {
      current = { pattern: trimmed, headers: new Map() };
      blocks.push(current);
    } else if (current) {
      const colon = trimmed.indexOf(":");
      if (colon > 0) {
        const name = trimmed.slice(0, colon).trim();
        const value = trimmed.slice(colon + 1).trim();
        current.headers.set(name.toLowerCase(), value);
      }
    }
  }
  return blocks;
}

/** Resolves effective HTTP security headers for a request pathname from parsed `_headers` blocks. */
export function resolveHeadersForPath(
  pathname: string,
  blocks: readonly ParsedHeadersBlock[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const block of blocks) {
    const matches =
      block.pattern === "/*" ||
      block.pattern === pathname ||
      (block.pattern.endsWith("/*") && pathname.startsWith(block.pattern.slice(0, -1)));
    if (matches) {
      for (const [k, v] of block.headers) {
        out[k] = v;
      }
    }
  }
  return out;
}

const PUBLIC_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ["404.html", "/404.html"],
  ["index.html", "/"],
  ["en/lessons/gradient-descent/index.html", "/en/lessons/gradient-descent/"],
  ["bn/lessons/gradient-descent/index.html", "/bn/lessons/gradient-descent/"],
];

function extractMetaCsp(html: string): string | null {
  const lower = html.toLowerCase();
  const idx = lower.indexOf('http-equiv="content-security-policy"');
  if (idx === -1) return null;
  const tagStart = html.lastIndexOf("<meta", idx);
  const tagEnd = html.indexOf(">", idx);
  if (tagStart === -1 || tagEnd === -1) return null;
  const tag = html.slice(tagStart, tagEnd + 1);
  const contentMatch = /content="([^"]*)"/i.exec(tag);
  return contentMatch?.[1] ?? null;
}

if (process.argv.includes("--write")) {
  const outDir = join(import.meta.dirname, "../apps/web/out");
  const specs: RouteHeaderSpec[] = [];
  for (const [file, route] of PUBLIC_ROUTES) {
    const full = join(outDir, file);
    const metaCsp = existsSync(full) ? extractMetaCsp(readFileSync(full, "utf8")) : null;
    specs.push({ route, csp: buildHttpCsp(metaCsp) });
  }
  writeFileSync(join(outDir, "_headers"), formatHeadersFile(specs), "utf8");
}
