/**
 * The same static host for both sites: HTTP/2, one compression, hashed files cached for a year and
 * everything else checked again with an ETag. It writes down what it sends.
 */
import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createSecureServer } from "node:http2";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";

export type Encoding = "gzip" | "br";
export type Sent = { path: string; kind: string; status: number; bytes: number; at: number };
export type Site = { address: string; sent: Sent[]; close(): void };

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".txt": "text/x-component", // what Next.js calls the data of a page
};

/** A key for this run only. It is made in a temporary folder and deleted at once. */
function certificate() {
  const folder = mkdtempSync(join(tmpdir(), "benchmark-"));
  const [key, cert] = [join(folder, "key"), join(folder, "cert")];
  const subject = ["-subj", "/CN=localhost", "-days", "1", "-keyout", key, "-out", cert];
  const options = ["req", "-x509", "-newkey", "rsa:2048", "-nodes", ...subject];
  execFileSync("openssl", options, { stdio: "ignore" });
  const pair = { key: readFileSync(key), cert: readFileSync(cert) };
  rmSync(folder, { recursive: true });
  return pair;
}
const tls = certificate();

/**
 * Chromium keeps no disk cache for a site whose certificate it does not trust, not even when errors
 * are ignored. Trusting this one key gives the cache that visitors have.
 */
const publicKey = new X509Certificate(tls.cert).publicKey.export({ type: "spki", format: "der" });
export const TRUST = `--ignore-certificate-errors-spki-list=${createHash("sha256").update(publicKey).digest("base64")}`;

function kindOf(path: string, headers: Record<string, unknown>): string {
  if (headers["sec-fetch-dest"] === "worker") return "worker";
  if (extname(path) === ".js" && /worker/.test(String(headers.referer))) return "worker";
  return { ".html": "html", ".js": "script", ".css": "css", ".txt": "data" }[extname(path)] ?? "?";
}

export async function serve(folder: string, encoding: Encoding): Promise<Site> {
  const files = new Map<string, { body: Buffer; tag: string }>();
  const names = readdirSync(folder, { recursive: true, encoding: "utf8" });
  for (const name of names.filter((n) => extname(n) in TYPES && !/(^|\/)\._/.test(n))) {
    const plain = readFileSync(join(folder, name));
    const body = encoding === "br" ? brotliCompressSync(plain) : gzipSync(plain, { level: 9 });
    files.set(`/${name}`, { body, tag: `"${createHash("sha1").update(plain).digest("hex")}"` });
  }
  if (!existsSync(join(folder, "lesson-1/index.html"))) throw new Error(`build ${folder} first`);

  const sent: Sent[] = [];
  const server = createSecureServer(tls, (request, response) => {
    const path = decodeURIComponent(request.url.split("?")[0] ?? "/").replace(/\/$/, "/index.html");
    const file = files.get(path);
    const fresh = file && request.headers["if-none-match"] === file.tag;
    const status = file ? (fresh ? 304 : 200) : 404;
    const body = status === 200 && file ? file.body : Buffer.alloc(0);
    const kind = kindOf(path, request.headers);
    sent.push({ path, kind, status, bytes: body.length, at: performance.now() });
    response.writeHead(status, {
      "content-type": TYPES[extname(path)] ?? "text/plain",
      vary: "accept-encoding",
      ...(file ? { etag: file.tag } : {}),
      ...(status === 200 ? { "content-encoding": encoding } : {}),
      "cache-control": /^\/(_next\/static|_astro)\//.test(path)
        ? "public, max-age=31536000, immutable"
        : "public, max-age=0, must-revalidate",
    });
    response.end(body);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const { port } = server.address() as AddressInfo;
  return { address: `https://localhost:${port}`, sent, close: () => server.close() };
}
