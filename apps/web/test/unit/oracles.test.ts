import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import { RECORD_SCHEMA, readRecord, writeRecord } from "@tensorfoundry/runtime";
import {
  buildExperimentRecordFromSnapshot,
  type CompletedRunSnapshot,
  canEditPrediction,
  createInitialStore,
  hypothesisKeyOf,
} from "../../src/lib/attempt-machine.ts";
import {
  buildMechanismChallenge,
  buildScopedSolution,
  describeRun,
  LABELS,
} from "../../src/lib/explanation-engine.ts";
import { steepest } from "../../src/lib/truth-model.ts";
import { act, choice, cycle, DEFAULT, finished } from "./helpers.ts";

/**
 * Independent oracles for the faults that R04 planted and the suite did not see (N08, N10, N17,
 * N23, N30-N34). Each compares the code with something worked out here in another way.
 */

const reference = JSON.parse(
  readFileSync(
    new URL("../../../../reference/fixtures/pl-04-sentences.json", import.meta.url),
    "utf8",
  ),
) as { rows: [string, number, number, number, number, string, string][] };
/** The runs of the independent reference, as settings. */
const REFERENCE_RUNS = reference.rows.map(
  ([surface, x0, y0, lr, steps]) => ({ surface, x0, y0, lr, steps }) as GradientDescentConfig,
);

const latin = (text: string) =>
  text.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replaceAll("−", "-");

/** Second derivatives worked out by hand from each surface, not from the code. */
const HESSIAN: Record<GradientDescentConfig["surface"], (x: number, y: number) => number[]> = {
  // (x² + 25y²) / 2
  quadratic: () => [1, 0, 25],
  // ((1 − x)² + 10(y − x²)²) / 2: f_xx = 1 − 20y + 60x², f_xy = −20x, f_yy = 10
  valley: (x, y) => [1 - 20 * y + 60 * x * x, -20 * x, 10],
  // (x² − y²) / 2
  saddle: () => [1, 0, -1],
  // (x² − 1)² / 4 + y² / 2: f_xx = 3x² − 1
  "two-minima": (x) => [3 * x * x - 1, 0, 1],
};

/** The larger root of λ² − (a + c)λ + (ac − b²) = 0. */
function largest([a, b, c]: number[]): number {
  const tr = (a as number) + (c as number);
  const det = (a as number) * (c as number) - (b as number) ** 2;
  return tr / 2 + Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
}

describe("Curvature, against the characteristic polynomial (N08)", () => {
  it("the largest second derivative is the larger eigenvalue, on every surface", () => {
    for (const surface of Object.keys(HESSIAN) as GradientDescentConfig["surface"][]) {
      for (let x = -3; x <= 3; x += 0.75) {
        for (let y = -3; y <= 3; y += 0.75) {
          const want = largest(HESSIAN[surface](x, y));
          const got = steepest(surface, x, y);
          // Both are a few float64 operations on numbers below 600: 1e-12 relative is rounding.
          assert.ok(
            Math.abs(got - want) <= 1e-12 * Math.max(1, Math.abs(want)),
            `${surface} ${x} ${y}`,
          );
        }
      }
    }
  });

  it("the valley explanation prints L and ηL of the last point, in both languages", () => {
    let checked = 0;
    for (const [x0, y0, lr, steps] of [
      [-1, 1, 0.01, 500],
      [1.5, 2, 0.01, 30],
      [-0.5, 0, 0.02, 40],
      [2, 4, 0.005, 200],
    ] as const) {
      const snap = finished({ surface: "valley", x0, y0, lr, steps });
      const last = snap.path.at(-1) as { x: number; y: number };
      const L = largest(HESSIAN.valley(last.x, last.y));
      for (const locale of ["en", "bn"] as const) {
        const text = latin(buildMechanismChallenge(snap, locale).correctFeedback);
        const shown = /L = (-?\d+(?:\.\d+)?)/.exec(text)?.[1];
        const shownEta = /ηL = (-?\d+(?:\.\d+)?)/.exec(text)?.[1];
        if (!shown || !shownEta) continue; // an answer whose text does not use L
        // Four decimals are printed: half a unit of the last one, relative to the value.
        const near = (s: string, v: number) =>
          Math.abs(Number(s) - v) <= 0.5 * 10 ** -(s.split(".")[1]?.length ?? 0) + 1e-12;
        assert.ok(near(shown, L), `${locale}: L = ${shown}, want ${L}`);
        assert.ok(near(shownEta, lr * L), `${locale}: ηL = ${shownEta}, want ${lr * L}`);
        checked++;
      }
    }
    assert.ok(checked >= 4, `${checked} texts with L`);
  });
});

describe("Counts in the description of a run (N10)", () => {
  it("the number of steps in which the loss rose is counted from the trace", () => {
    let mixed = 0;
    for (const config of REFERENCE_RUNS) {
      if (mixed >= 12) break;
      const snap = finished(config);
      const loss = snap.fullLossSeries.map((p) => p.y).filter((y): y is number => y !== null);
      let rose = 0;
      for (let i = 1; i < loss.length; i++) {
        if ((loss[i] as number) > (loss[i - 1] as number) * (1 + 1e-12)) rose++;
      }
      if (rose === 0 || rose === snap.finalStep) continue;
      for (const locale of ["en", "bn"] as const) {
        const text = latin(describeRun(snap, locale));
        const said =
          locale === "en" ? /rose in (\d+) of/.exec(text)?.[1] : /ধাপের (\d+)টিতে/.exec(text)?.[1];
        assert.equal(Number(said), rose, `${locale} ${JSON.stringify(config)}: ${text}`);
      }
      mixed++;
    }
    assert.ok(mixed >= 12, `${mixed} runs where the loss rose in some steps only`);
  });
});

describe("What belongs to a hypothesis (N17)", () => {
  it("every setting but the number of steps makes a new hypothesis", () => {
    const base = hypothesisKeyOf(DEFAULT);
    for (const change of [
      { x0: 4 },
      { y0: 0.5 },
      { y0: -1 },
      { lr: 0.03 },
      { surface: "saddle" },
    ]) {
      assert.notEqual(
        hypothesisKeyOf({ ...DEFAULT, ...change } as GradientDescentConfig),
        base,
        JSON.stringify(change),
      );
    }
    assert.equal(hypothesisKeyOf({ ...DEFAULT, steps: 40 }), base);
  });

  it("a new start y₀ alone asks for a new prediction", () => {
    const s = cycle(createInitialStore(DEFAULT, 42), choice("grows"));
    for (const y0 of [0.5, 0, -1]) {
      const next = act(s, { type: "UPDATE_CONFIG", config: { ...DEFAULT, y0 } });
      assert.equal(canEditPrediction(next.active), true, `y0 = ${y0}`);
      assert.equal(next.active.originalPrediction, null, `y0 = ${y0}`);
    }
  });
});

describe("The record of a run that overflowed (N23)", () => {
  it("states the steps that were computed, not the steps that were asked for", () => {
    const snap: CompletedRunSnapshot = {
      ...finished({ surface: "valley", x0: -10, y0: 10, lr: 0.1, steps: 500 }, choice("grows")),
    };
    assert.equal(snap.end, "failed");
    assert.ok(snap.finalStep < 500);
    const record = buildExperimentRecordFromSnapshot(
      snap,
      gradientDescent.id,
      gradientDescent.version,
      RECORD_SCHEMA,
      "other",
    );
    assert.equal(record.result.steps, snap.finalStep);
    const read = readRecord(writeRecord(record), [gradientDescent]).record;
    assert.equal(read?.result.steps, snap.finalStep);
  });
});

/*
 * Bilingual meaning (N30-N34). Two independent checks on every text the engine writes for a run:
 *  1. the formulas: the tokens with ∂, η, ² or ³ and every equation are the same in both
 *     languages (as a set: one language may name a formula again where the other says "it");
 *  2. for a few concepts, whether a sentence says them or denies them (negation within three
 *     words, before the word in English and after it in Bangla).
 * They are heuristics that catch a changed formula or a moved negation. They do not replace the
 * qualified Bangla review, which stays pending.
 */
/** The tokens of a text with ∂, η, ² or ³, and each equation "left = right", in Latin digits. */
const formulas = (text: string) => {
  const plain = (t: string) => t.replace(/[\u0980-\u09FF]+/g, "").replace(/^[(]+|[-.)]+$/g, "");
  const tokens = latin(text)
    .split(/[\s,;:?!।]+/)
    .map(plain)
    .filter((t) => /[∂η²³]/.test(t));
  const equations = [...latin(text).matchAll(/([^\s=]+)\s*=\s*([^\s,;:?!।]+)/g)].map(
    ([, l, r]) => `${plain(l ?? "")}=${plain(r ?? "")}`,
  );
  return [...new Set([...tokens, ...equations])].sort();
};

const CONCEPTS: readonly (readonly [string, RegExp, RegExp])[] = [
  ["zero", /^(zero|0)$/, /^(শূন্য\S*|০)$/],
  ["nonzero", /^(nonzero|non-zero)$/, /^অশূন্য\S*$/],
  ["minimum", /^minim/, /^ন্যূনতম/],
  ["saddle", /^saddle/, /^স্যাডল/],
  ["stop", /^stop/, /^(থাম|থেম)/],
];
const EN_NOT = /^(not|no|never|none|neither)$|n't$/;
const BN_NOT = /^(না|নয়|নেই)$/;

function said(text: string, lang: "en" | "bn"): string[] {
  const out = new Set<string>();
  // A denial reaches no further than its clause.
  for (const clause of text.split(/(?<=[.?!।])\s+|[,;:]\s/)) sentenceSaid(clause, lang, out);
  return [...out].sort();
}

function sentenceSaid(text: string, lang: "en" | "bn", out: Set<string>) {
  const words = text
    .replace(/[(),;:?!।"“”]/g, " ")
    .replace(/(কি|কিনা) না/g, "কিনা") // "whether or not": a question, no denial
    .replace(/other than (0|zero)/g, "nonzero")
    .split(/\s+/)
    .map((w) => w.replace(/[.]$/, "").replace(/-এর$|-এ$|-ই$/, ""))
    .filter(Boolean);
  for (const [i, w] of words.entries()) {
    for (const [name, en, bn] of CONCEPTS) {
      if (!(lang === "en" ? en : bn).test(w.toLowerCase())) continue;
      const near = lang === "en" ? words.slice(Math.max(0, i - 3), i) : words.slice(i + 1, i + 4);
      const denied = near.some((n) => (lang === "en" ? EN_NOT : BN_NOT).test(n.toLowerCase()));
      // A Bangla verb is denied by its ending: থামেনি (did not stop).
      out.add(`${denied || (lang === "bn" && /নি$/.test(w)) ? "not " : ""}${name}`);
    }
  }
}

/** Every text of the engine for a set of runs: one of each kind of answer, on every surface. */
function corpus(): [string, string, string][] {
  const seen = new Set<string>();
  const pairs: [string, string, string][] = Object.entries(LABELS).map(([id, l]) => [
    `label ${id}`,
    l.en,
    l.bn,
  ]);
  for (const [surface, x0, y0, lr, steps, explanations] of reference.rows) {
    const answer = explanations.split(" ")[0];
    const kind = `${surface} ${answer}`;
    if (seen.has(kind)) continue;
    seen.add(kind);
    const snap = finished({ surface, x0, y0, lr, steps } as GradientDescentConfig);
    const [en, bn] = [buildMechanismChallenge(snap, "en"), buildMechanismChallenge(snap, "bn")];
    pairs.push([`${kind} prompt`, en.prompt, bn.prompt]);
    pairs.push([`${kind} reason`, en.correctFeedback, bn.correctFeedback]);
    pairs.push([`${kind} retry`, en.wrongFeedback, bn.wrongFeedback]);
    pairs.push([`${kind} run`, describeRun(snap, "en"), describeRun(snap, "bn")]);
    pairs.push([
      `${kind} solution`,
      buildScopedSolution(snap, "en"),
      buildScopedSolution(snap, "bn"),
    ]);
  }
  return pairs;
}

describe("English and Bangla say the same (N30-N34)", () => {
  const pairs = corpus();

  it("covers every surface and every kind of text", () => {
    assert.ok(pairs.length > 60, `${pairs.length} pairs`);
  });

  it("with the same formulas", () => {
    for (const [name, en, bn] of pairs) {
      assert.deepEqual(formulas(bn), formulas(en), `${name}:\n${en}\n${bn}`);
    }
  });

  it("asserting and denying the same things", () => {
    for (const [name, en, bn] of pairs) {
      assert.deepEqual(said(bn, "bn"), said(en, "en"), `${name}:\n${en}\n${bn}`);
    }
  });
});
