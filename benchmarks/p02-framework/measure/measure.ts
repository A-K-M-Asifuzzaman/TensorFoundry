/**
 * Compares the two builds. See docs/benchmarks/P02-FRAMEWORK-COMPARISON.md.
 *
 *     node measure.ts [trials]     builds must exist; writes results.json and prints tables
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, release } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import {
  type Browser,
  type BrowserType,
  chromium,
  firefox,
  type Page,
  webkit,
} from "@playwright/test";
import { type Encoding, type Sent, type Site, serve, TRUST } from "./server.ts";

const SITES = { next: "../next/out", astro: "../astro/dist" } as const;
type Name = keyof typeof SITES;
const NAMES = Object.keys(SITES) as Name[];
const TRIALS = Number(process.argv[2] ?? 15);
/** "Slow 4G" as the audit proposed it, and a processor four times slower. */
const NETWORK = {
  offline: false,
  latency: 150,
  downloadThroughput: 200_000,
  uploadThroughput: 93_750,
};
const CPU = 4;

const problems: string[] = [];
function check(ok: boolean, text: string) {
  if (!ok) problems.push(text);
}

const ready = (page: Page) =>
  page.waitForFunction(() =>
    /(Ready|Paused|Completed)\./.test(document.querySelector("article")?.textContent ?? ""),
  );
const quiet = (page: Page) => page.waitForLoadState("networkidle");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sum = (sent: Sent[], ...kinds: string[]) =>
  sent.filter((s) => !kinds.length || kinds.includes(s.kind)).reduce((n, s) => n + s.bytes, 0);

const launch = (type: BrowserType) =>
  type.launch({ args: type.name() === "chromium" ? [TRUST] : [] });

async function open(browser: Browser) {
  // Each trial gets an empty cache, empty storage and new connections.
  const ignoreHTTPSErrors = browser.browserType().name() !== "chromium";
  const context = await browser.newContext({ ignoreHTTPSErrors });
  return { context, page: await context.newPage() };
}

/** Both sites must do the same before their speed means anything. */
async function equivalence(type: BrowserType, name: Name, site: Site) {
  const browser = await launch(type);
  const { page } = await open(browser);
  const at = `${name} in ${type.name()}`;
  page.on("pageerror", (e) => problems.push(`${at}: ${e}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`${at}: ${m.text()}`));
  await page.goto(`${site.address}/lesson-1/`);
  await ready(page);
  check((await page.locator("math").count()) === 4, `${at}: formulas`);
  await page.getByLabel("It swings from side to side, and the steps get smaller").check();
  await button(page, "Record prediction").click();
  await button(page, "Run").click();
  await page.getByText("In 20 steps the loss went from 25 to 0.685974").waitFor();
  await page.getByLabel("Step shown").fill("7");
  await page.getByText("Step 7 of 20 computed").waitFor();
  await button(page, "Resume").click();
  await page.getByText("In 20 steps the loss went from 25 to 0.685974").waitFor();
  await button(page, "Reset").click();
  await page.getByText("Step 0 of 0 computed").waitFor();
  const points = await page.locator("svg polyline").count();
  check(points === 2, `${at}: charts`);
  const first = await new AxeBuilder({ page }).analyze();

  await button(page, "বাংলা").click();
  await button(page, "চালান").waitFor();
  await page.getByRole("heading", { level: 1, name: "একটি ধাপ কত বড়?" }).waitFor();
  await page.getByRole("navigation").getByRole("link").nth(1).click();
  await page.waitForURL("**/lesson-2/");
  await page.getByRole("heading", { level: 1, name: "সমতল স্থান" }).waitFor(); // still Bangla
  await ready(page);
  await button(page, "English").click();
  // The gate kept the prediction and the finished run of the first lesson.
  check(await page.getByLabel("Explore without predictions").isEnabled(), `${at}: shared state`);
  const second = await new AxeBuilder({ page }).analyze();
  const violations = [...first.violations, ...second.violations].map((v) => v.id);
  check(violations.length === 0, `${at}: axe found ${violations}`);
  await browser.close();
  return { violations: violations.length, passes: first.passes.length + second.passes.length };
}

/** What a visitor downloads, by kind. Deterministic, so once for each compression is enough. */
async function transfers(site: Site) {
  const browser = await launch(chromium);
  const { page } = await open(browser);
  site.sent.length = 0;
  await page.goto(`${site.address}/lesson-1/`);
  await ready(page);
  await quiet(page);
  await page.waitForTimeout(1000); // late prefetches
  const cold = site.sent.slice();
  site.sent.length = 0;
  await page.getByRole("navigation").getByRole("link").nth(1).click();
  await page.waitForURL("**/lesson-2/");
  await ready(page);
  await quiet(page);
  await page.waitForTimeout(1000);
  const warm = site.sent.slice();
  site.sent.length = 0;
  await page.reload();
  await ready(page);
  await quiet(page);
  const again = site.sent.slice();
  await browser.close();
  const forOther = (s: Sent) => s.path.includes("lesson-2");
  const summary = (sent: Sent[]) => ({
    requests: sent.length,
    total: sum(sent),
    html: sum(sent, "html"),
    script: sum(sent, "script"),
    scripts: sent.filter((s) => s.kind === "script").length,
    worker: sum(sent, "worker"),
    data: sum(sent, "data"),
    css: sum(sent, "css"),
  });
  return {
    cold: { ...summary(cold), prefetched: sum(cold.filter(forOther)) },
    warm: summary(warm),
    reload: summary(again),
    files: { cold, warm },
  };
}

function inlineScripts(folder: string) {
  const html = readFileSync(join(import.meta.dirname, folder, "lesson-1/index.html"), "utf8");
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  const text = scripts.map((m) => m[1]).join("\n");
  return { count: scripts.length, raw: Buffer.byteLength(text), gzip: gzipSync(text).length };
}

function builtScripts(folder: string) {
  const names = readdirSync(join(import.meta.dirname, folder), {
    recursive: true,
    encoding: "utf8",
  });
  const scripts = names.filter((n) => n.endsWith(".js") && !/(^|\/)\._/.test(n));
  const dynamic = scripts.filter((n) =>
    /\bimport\(/.test(readFileSync(join(import.meta.dirname, folder, n), "utf8")),
  );
  return { files: scripts.length, withDynamicImport: dynamic.length };
}

type Trial = Record<
  | "firstPaint"
  | "largestPaint"
  | "ready"
  | "blocked"
  | "longestTask"
  | "scriptCpu"
  | "taskCpu"
  | "interaction"
  | "navigation",
  number
>;

/** One cold visit: load, work in the laboratory, go to the second lesson. */
async function visit(browser: Browser, site: Site, throttled: boolean): Promise<Partial<Trial>> {
  const { context, page } = await open(browser);
  const isChromium = browser.browserType().name() === "chromium";
  const cdp = isChromium ? await context.newCDPSession(page) : null;
  if (cdp) {
    await cdp.send("Performance.enable");
    if (throttled) {
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", NETWORK);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
    }
  }
  await page.addInitScript(() => {
    const seen = { lcp: 0, long: [] as [number, number][], events: {} as Record<string, number> };
    Object.assign(globalThis, { seen });
    const watch = (type: string, use: (e: PerformanceEntry) => void, more = {}) => {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
      new PerformanceObserver((l) => l.getEntries().forEach(use)).observe({
        type,
        buffered: true,
        ...more,
      });
    };
    watch("largest-contentful-paint", (e) => {
      seen.lcp = e.startTime;
    });
    watch("longtask", (e) => seen.long.push([e.startTime, e.duration]));
    watch(
      "event",
      (e) => {
        const id = (e as PerformanceEntry & { interactionId?: number }).interactionId;
        if (id) seen.events[id] = Math.max(seen.events[id] ?? 0, e.duration);
      },
      { durationThreshold: 16 },
    );
  });
  await page.goto(`${site.address}/lesson-1/`, { waitUntil: "commit" });
  await ready(page);
  const readyAt = await page.evaluate(() => performance.now());
  await quiet(page);
  const metrics = cdp ? (await cdp.send("Performance.getMetrics")).metrics : [];
  const metric = (name: string) =>
    metrics.length ? (metrics.find((m) => m.name === name)?.value ?? 0) * 1000 : undefined;
  const scriptCpu = metric("ScriptDuration");
  const taskCpu = metric("TaskDuration");
  const load = await page.evaluate(() => {
    const { lcp, long } = (globalThis as unknown as { seen: { lcp: number; long: number[][] } })
      .seen;
    const types = PerformanceObserver.supportedEntryTypes;
    const paint = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
    return {
      paint,
      lcp: types.includes("largest-contentful-paint") && lcp ? lcp : undefined,
      long: types.includes("longtask") ? long.map(([, d]) => d as number) : undefined,
    };
  });

  await page.getByLabel("It swings from side to side, and the steps get smaller").click();
  await button(page, "Record prediction").click();
  await button(page, "Run").click();
  await page.getByText("In 20 steps the loss went from 25 to 0.685974").waitFor();
  await page.getByLabel("Step shown").click(); // the middle
  await page.getByText("Step 10 of 20 computed").waitFor();
  await button(page, "বাংলা").click();
  await button(page, "English").click();
  await page.waitForTimeout(200);
  const interaction = await page.evaluate(() => {
    if (!PerformanceObserver.supportedEntryTypes.includes("event")) return undefined;
    const { events } = (globalThis as unknown as { seen: { events: Record<string, number> } }).seen;
    return Math.max(0, ...Object.values(events));
  });

  const begin = Date.now();
  await page.getByRole("navigation").getByRole("link").nth(1).click();
  await page.waitForFunction(
    () =>
      document.querySelector("h1")?.textContent?.startsWith("A flat place") &&
      /Ready\./.test(document.querySelector("article")?.textContent ?? ""),
  );
  const navigation = Date.now() - begin;
  await context.close();
  const { paint, lcp, long } = load;
  return Object.fromEntries(
    Object.entries({
      firstPaint: paint,
      largestPaint: lcp,
      ready: readyAt,
      blocked: long?.reduce((n, d) => n + Math.max(0, d - 50), 0),
      longestTask: long && Math.max(0, ...long),
      scriptCpu,
      taskCpu,
      interaction,
      navigation,
    }).filter(([, v]) => v !== undefined),
  );
}

type Spread = { n: number; min: number; q1: number; median: number; q3: number; max: number };
function spread(values: number[]): Spread {
  const v = values.toSorted((a, b) => a - b);
  const at = (q: number) => {
    const i = q * (v.length - 1);
    const low = v[Math.floor(i)] as number;
    return low + ((v[Math.ceil(i)] as number) - low) * (i % 1);
  };
  return { n: v.length, min: at(0), q1: at(0.25), median: at(0.5), q3: at(0.75), max: at(1) };
}

async function trials(type: BrowserType, sites: Record<Name, Site>, throttled: boolean) {
  const browser = await launch(type);
  const all: Record<Name, Partial<Trial>[]> = { next: [], astro: [] };
  for (const name of NAMES) await visit(browser, sites[name], throttled); // warms the browser up
  for (let i = 0; i < TRIALS; i++) {
    // Taken in turns, and the order changes, so that drift of the machine hits both.
    for (const name of i % 2 ? NAMES : NAMES.toReversed()) {
      all[name].push(await visit(browser, sites[name], throttled));
    }
  }
  const version = browser.version();
  await browser.close();
  const summary = (name: Name) => {
    const keys = Object.keys(all[name][0] ?? {}) as (keyof Trial)[];
    return Object.fromEntries(keys.map((k) => [k, spread(all[name].map((t) => t[k] as number))]));
  };
  return { engine: `${type.name()} ${version}`, next: summary("next"), astro: summary("astro") };
}

async function host(encoding: Encoding): Promise<Record<Name, Site>> {
  const [next, astro] = await Promise.all(
    NAMES.map((n) => serve(join(import.meta.dirname, SITES[n]), encoding)),
  );
  return { next: next as Site, astro: astro as Site };
}

const gzip = await host("gzip");
const br = await host("br");
const both = async <T>(f: (name: Name) => Promise<T>) => ({
  next: await f("next"),
  astro: await f("astro"),
});

const accessibility: Record<string, unknown> = {};
for (const type of [chromium, firefox, webkit]) {
  accessibility[type.name()] = await both((name) => equivalence(type, name, gzip[name]));
}
for (const p of problems) console.error(`FAIL  ${p}`);
if (problems.length) process.exit(1);
console.log("Both sites pass the same functional check in three engines.");

const results = {
  label: "computed by benchmarks/p02-framework/measure/measure.ts",
  machine: {
    cpu: cpus()[0]?.model,
    system: `${process.platform} ${release()}`,
    node: process.version,
  },
  profile: { network: NETWORK, cpuSlowdown: CPU, trials: TRIALS },
  accessibility,
  inline: { next: inlineScripts(SITES.next), astro: inlineScripts(SITES.astro) },
  built: { next: builtScripts(SITES.next), astro: builtScripts(SITES.astro) },
  gzip: await both((name) => transfers(gzip[name])),
  brotli: await both((name) => transfers(br[name])),
  throttled: await trials(chromium, gzip, true),
  unthrottled: [
    await trials(chromium, gzip, false),
    await trials(firefox, gzip, false),
    await trials(webkit, gzip, false),
  ],
};
for (const site of [...Object.values(gzip), ...Object.values(br)]) site.close();
writeFileSync(join(import.meta.dirname, "results.json"), `${JSON.stringify(results, null, 1)}\n`);

console.log("\nBytes, gzip / brotli       Next.js              Astro");
const bytes = (part: "cold" | "warm" | "reload", key: string) => {
  const cell = (n: Name) =>
    [results.gzip, results.brotli]
      .map((r) => (r[n][part] as unknown as Record<string, number>)[key])
      .join(" / ")
      .padEnd(21);
  console.log(`${`${part} ${key}`.padEnd(27)}${cell("next")}${cell("astro")}`);
};
for (const key of ["total", "html", "script", "scripts", "worker", "data", "css", "prefetched"]) {
  bytes("cold", key);
}
for (const key of ["total", "html", "script", "worker", "data"]) bytes("warm", key);
bytes("reload", "total");
for (const t of [results.throttled, ...results.unthrottled]) {
  const slow = t === results.throttled ? "4G, CPU / 4" : "no throttling";
  console.log(`\n${t.engine}, ${slow}; median [quartiles] in ms, n = ${TRIALS}`);
  for (const key of Object.keys(t.next)) {
    const cell = (s: Spread | undefined) =>
      s ? `${s.median.toFixed(0)} [${s.q1.toFixed(0)}, ${s.q3.toFixed(0)}]`.padEnd(24) : "-";
    console.log(`${key.padEnd(16)}${cell(t.next[key])}${cell(t.astro[key])}`);
  }
}
process.exit(0);
