// Applies one mutation at a time in a separate worktree, runs the checks a pull request runs on the
// lesson, records the first failing check and its message, and restores the file. A mutation whose
// text is not found, or that fails the type check, is invalid: it detected nothing. So is a check
// that fails without naming a failing test, for example because a test server did not start. The
// unchanged code runs first, and nothing else runs unless it passes.
//
//   git worktree add --detach ../mut HEAD && (cd ../mut && pnpm install --frozen-lockfile)
//   MUT_WT=$PWD/../mut TF_E2E_PORT=4190 node scripts/mutation/run.mjs [ID|ID|...]
//   MUT_SET=extra ... runs the confirmation mutations D1-D4 instead of the 59 known ones,
//   MUT_SET=r04 the 44 frozen holdouts of P04-R04, MUT_SET=all all 107.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { EXTRA, ALL as KNOWN } from "./known.mjs";
import { R04 } from "./r04.mjs";
import { REANCHOR } from "./reanchor.mjs";

const SETS = { known: KNOWN, extra: EXTRA, r04: R04, all: [...KNOWN, ...EXTRA, ...R04] };
const ALL = SETS[process.env.MUT_SET ?? "known"];
if (!ALL) throw new Error(`MUT_SET must be one of ${Object.keys(SETS).join(", ")}`);
// MUT_WT: the worktree; TF_E2E_PORT (passed on) keeps its test servers apart from other runs.
const R = process.env.MUT_WT;
if (!R) throw new Error("set MUT_WT to a separate git worktree of the commit under test");
// Ids to run, separated by | or a comma: compared as strings, never made into a pattern.
const only = process.argv[2] ? new Set(process.argv[2].split(/[|,]/)) : null;
const sh = (c, t = 900000) =>
  spawnSync("sh", ["-c", c], {
    cwd: R,
    encoding: "utf8",
    env: process.env,
    timeout: t,
    maxBuffer: 64 << 20,
  });
const ESC = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const clean = (s) => (s || "").replace(ESC, "");
const first = (o, re) => (clean(o).match(re) || [])[1]?.slice(0, 140) ?? "";
/** A catch needs the name of what failed; without one, the check itself did not work. */
const caught = (tag, check, name, why = "") =>
  `${name.trim() ? "CAUGHT" : "INVALID?"} | ${tag} | ${check} | ${name.trim() || "no failing test is named"}${why && ` ⇒ ${why}`}`;
const go = (tag) => {
  // First: a mutation that does not compile is not a fault the tests can be credited with (R04).
  const tc = sh("pnpm -r typecheck");
  if (tc.status)
    return `INVALID? | ${tag} | typecheck | ${first(tc.stdout + tc.stderr, /(error (?:TS|ts\()[^\n]*)/)}`;
  const v = sh("uv run --locked python scripts/verify_lesson_examples.py");
  if (v.status)
    return caught(tag, "verify_lesson_examples", first(v.stdout + v.stderr, /(FAIL[^\n]*)/));
  const u = sh("pnpm --filter @tensorfoundry/ui test");
  if (u.status) return caught(tag, "ui unit", first(u.stdout, /(?:FAIL|×)\s+([^\n]*)/));
  const rt = sh("pnpm --filter @tensorfoundry/runtime test");
  if (rt.status) return caught(tag, "runtime unit", first(rt.stdout, /(?:FAIL|×)\s+([^\n]*)/));
  const w = sh("pnpm --filter @tensorfoundry/web test");
  if (w.status) {
    const o = clean(w.stdout);
    const t = [...o.matchAll(/✖ ([^\n]{0,120})/g)]
      .map((x) => x[1])
      .filter((x) => !/failing tests|^\s*$/.test(x));
    const e = first(o, /((?:AssertionError|Error|TypeError)[^\n]*)/);
    return caught(tag, "web unit", t[t.length - 1] ?? "", e);
  }
  const b = sh(
    "cd apps/web && pnpm exec astro build >/dev/null 2>&1 && node ../../scripts/security_headers.ts --write >/dev/null && pnpm exec astro build --root test/island >/dev/null 2>&1 && pnpm exec astro build --root test/specimens >/dev/null 2>&1 && pnpm exec playwright test lesson-gradient-descent lesson-integrity --project=chromium --reporter=line --max-failures=1",
  );
  const o = clean(b.stdout + b.stderr);
  if (b.status) {
    const t = first(o, /\d+\) \[chromium\] › ([^\n]*)/);
    const e = [...o.matchAll(/(Error: [^\n]*|Expected[^\n]*|Received[^\n]*)/g)]
      .map((x) => x[1].slice(0, 110))
      .slice(0, 3)
      .join(" ¦ ");
    return caught(tag, "browser", t, e);
  }
  return `MISSED | ${tag} | all passed | ${first(o, /(\d+ passed[^\n]*)/)}`;
};
const out = [];
const log = (l) => {
  console.log(l);
  out.push(l);
};
const control = go("control");
log(control);
if (!control.startsWith("MISSED")) {
  console.error("The unchanged code does not pass here, so no result would mean anything.");
  process.exit(1);
}
for (const [id, sev, what, ...at] of ALL) {
  if (only && !only.has(id)) continue;
  const moved = REANCHOR[id];
  const [f, a, b] = moved ?? at;
  const q = `${R}/${f}`;
  const o = fs.readFileSync(q, "utf8");
  const t = typeof a === "string" ? o.replace(a, () => b) : o.replace(a, b);
  if (t === o) {
    log(`INVALID | ${id} ${sev} ${what} | text to mutate not found`);
    continue;
  }
  fs.writeFileSync(q, t);
  try {
    log(go(`${id} ${sev} ${what}${moved ? ` [re-anchored: ${moved[3]}]` : ""}`));
  } finally {
    fs.writeFileSync(q, o);
  }
}
console.log("restored:", sh("git status --short").stdout.trim() || "clean");
