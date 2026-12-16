/**
 * Runs the measurements of the runtime in Chromium, Firefox and WebKit.
 *
 *     pnpm --filter @tensorfoundry/runtime bench            prints a table, fails above a target
 *     pnpm --filter @tensorfoundry/runtime bench --json     prints everything
 *
 * The numbers depend on the machine. The targets of document 07 are for the reference laptop, so
 * this is not part of CI.
 */
import { chromium, firefox, webkit } from "playwright";
import { build, preview } from "vite";

const root = import.meta.dirname;
await build({ root, logLevel: "warn", build: { outDir: "dist", target: "es2024" } });
const server = await preview({ root, logLevel: "warn", preview: { port: 4175 } });
const results: Record<string, Result> = {};
type Spread = { n: number; median: number; p95: number; max: number };
type Trace = { snapshots: number; bytes: number; spacing: number };
type Result = {
  run: {
    steps: number;
    status: string;
    seconds: number;
    chunks: number;
    longestChunkMs: number;
    drawsPerSecond: number;
    longestGapMs: number;
    longTasksMs: number[] | null;
    trace: Trace;
  };
  seekMs: Spread;
  pauseMs: Spread;
  cancelMs: Spread;
  replaceMs: Spread;
  stochastic: { steps: number; status: string; trace: Trace; worstSeekMs: number };
  limit: { status: string; code: string; steps: number; seconds: number };
};

for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch();
  const page = await browser.newPage();
  await page.goto("http://localhost:4175/");
  const result = await page.evaluate(() =>
    (globalThis as unknown as { measure(): Promise<unknown> }).measure(),
  );
  results[`${engine.name()} ${browser.version()}`] = result as Result;
  await browser.close();
}
await server.close();

const ms = (v: number) => `${v.toFixed(1)} ms`;
const spread = (s: Spread) => `${ms(s.median)} (p95 ${ms(s.p95)}, max ${ms(s.max)}, n ${s.n})`;
const trace = (t: Trace) =>
  `${t.snapshots} snapshots, every ${t.spacing} steps, ${(t.bytes / 2 ** 20).toFixed(1)} MiB`;
let failed = 0;
if (process.argv.includes("--json")) console.log(JSON.stringify(results, null, 2));
for (const [name, r] of Object.entries(results)) {
  const longest = r.run.longTasksMs ? Math.max(0, ...r.run.longTasksMs) : null;
  const rows: [string, string, boolean][] = [
    ["5,000 steps", `${r.run.status}, ${r.run.seconds.toFixed(2)} s`, r.run.steps === 5000],
    ["longest chunk", `${ms(r.run.longestChunkMs)} of ${r.run.chunks} chunks`, true],
    ["updates drawn", `${r.run.drawsPerSecond.toFixed(1)} a second`, r.run.drawsPerSecond <= 31],
    ["longest gap between page tasks", ms(r.run.longestGapMs), r.run.longestGapMs < 50],
    ["long tasks over 50 ms", longest === null ? "not supported" : String(longest), !longest],
    ["pause", spread(r.pauseMs), r.pauseMs.max < 100],
    ["cancel", spread(r.cancelMs), r.cancelMs.max < 100],
    ["seek in 5,000 steps", spread(r.seekMs), true],
    ["stuck worker replaced", spread(r.replaceMs), r.replaceMs.max < 1000],
    ["trace of 5,000 steps", trace(r.run.trace), r.run.trace.bytes <= 32 * 2 ** 20],
    [
      "10,000 steps with 5,000 points",
      `${r.stochastic.status}, ${trace(r.stochastic.trace)}`,
      r.stochastic.trace.bytes <= 32 * 2 ** 20,
    ],
    ["longest replay there", ms(r.stochastic.worstSeekMs), true],
    [
      "limit of 10 s",
      `${r.limit.code} after ${r.limit.seconds.toFixed(2)} s`,
      r.limit.code === "time-limit",
    ],
  ];
  console.log(`\n${name}`);
  for (const [what, value, ok] of rows) {
    failed += Number(!ok);
    console.log(`${ok ? "    " : "FAIL"}  ${what.padEnd(32)}${value}`);
  }
}
process.exit(failed ? 1 : 0);
