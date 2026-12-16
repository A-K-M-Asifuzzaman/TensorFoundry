/**
 * Lightweight static preview server for `apps/web/out` that emits the actual production HTTP
 * security response headers from `apps/web/out/_headers` (including per-route hashed CSP with
 * `frame-ancestors 'none'`) and serves `404.html` with HTTP status 404 for unknown routes.
 *
 * All servable files under `ROOT` are indexed once at startup so no request-derived path is ever
 * passed to filesystem APIs.
 *
 * Usage: node scripts/preview_server.ts [--root apps/web/out] [--port 4173]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { parseHeadersFile, resolveHeadersForPath } from "./security_headers.ts";

const args = process.argv.slice(2);
const argVal = (flag: string, fallback: string) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? (args[idx + 1] as string) : fallback;
};

const ROOT = resolve(argVal("--root", join(import.meta.dirname, "../apps/web/out")));
const PORT = Number(argVal("--port", "4173"));
const HOST = argVal("--host", "127.0.0.1");

const MIME: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

interface IndexedAsset {
  readonly contentType: string;
  readonly body: Buffer;
  readonly headerPath: string;
}

function indexStaticRoot(rootDir: string): Map<string, IndexedAsset> {
  const routes = new Map<string, IndexedAsset>();
  const walk = (dir: string, relPrefix: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      const rel = relPrefix ? `${relPrefix}/${entry}` : entry;
      if (statSync(full).isDirectory()) {
        walk(full, rel);
        continue;
      }
      // Never expose the edge _headers configuration file over HTTP
      if (rel === "_headers") continue;
      const body = readFileSync(full);
      const contentType = MIME[extname(full).toLowerCase()] ?? "application/octet-stream";
      const exactUrl = `/${rel}`;
      const headerPath = rel.endsWith("/index.html")
        ? `/${rel.slice(0, -"index.html".length)}`
        : rel === "index.html"
          ? "/"
          : exactUrl;
      const asset: IndexedAsset = { contentType, body, headerPath };
      routes.set(exactUrl, asset);
      if (rel === "index.html") {
        routes.set("/", asset);
      } else if (rel.endsWith("/index.html")) {
        const dirUrl = `/${rel.slice(0, -"/index.html".length)}`;
        routes.set(dirUrl, asset);
        routes.set(`${dirUrl}/`, asset);
      }
    }
  };
  walk(rootDir, "");
  return routes;
}

const headersPath = join(ROOT, "_headers");
const headerBlocks = existsSync(headersPath)
  ? parseHeadersFile(readFileSync(headersPath, "utf8"))
  : [];
const assetMap = indexStaticRoot(ROOT);
const notFoundAsset = assetMap.get("/404.html");

const server = createServer((req, res) => {
  const rawUrl = req.url ?? "/";
  const rawPath = rawUrl.split("?")[0] ?? "/";
  let pathname: string;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("Bad request");
    return;
  }

  const asset = assetMap.get(pathname);
  if (!asset) {
    const hdrs = resolveHeadersForPath("/404.html", headerBlocks);
    res.writeHead(404, { "content-type": "text/html; charset=utf-8", ...hdrs });
    res.end(notFoundAsset ? notFoundAsset.body : "Not found");
    return;
  }

  const secHeaders = resolveHeadersForPath(asset.headerPath, headerBlocks);
  res.writeHead(200, { "content-type": asset.contentType, ...secHeaders });
  res.end(asset.body);
});

server.listen(PORT, HOST, () => {
  console.log(`Preview server listening at http://${HOST}:${PORT} (root=${ROOT})`);
});
