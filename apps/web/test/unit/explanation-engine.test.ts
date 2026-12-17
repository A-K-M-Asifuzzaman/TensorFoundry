import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type Behaviour,
  createStreams,
  type GradientDescentConfig,
  gradientDescent,
} from "@tensorfoundry/kernels";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import type { DataPoint } from "@tensorfoundry/ui/format";
import { LESSON_COPY } from "../../src/content/gradient-descent-lesson.ts";
import {
  type CompletedRunSnapshot,
  configKeyOf,
  hypothesisKeyOf,
  toRuntimePrediction,
} from "../../src/lib/attempt-machine.ts";
import {
  buildMechanismChallenge,
  buildScopedSolution,
  computeMaxDrawnGap,
  evaluatePrediction,
  localizeRuntimeError,
} from "../../src/lib/explanation-engine.ts";

/** Runs the REAL accepted PL-04 kernel and converts its output into a CompletedRunSnapshot. */
function runKernelSnapshot(
  config: GradientDescentConfig,
  origPred: PredictionSubmission | null = null,
): CompletedRunSnapshot {
  const checked = gradientDescent.parseConfig(config);
  const streams = createStreams(0);
  let state = gradientDescent.init(checked, streams);
  const fullLossSeries: DataPoint[] = [];
  const initM = gradientDescent.metrics(state, checked);
  fullLossSeries.push({
    x: 0,
    y: typeof initM.loss === "number" && Number.isFinite(initM.loss) ? initM.loss : null,
  });

  let failed = false;
  let lastFinite = state;
  for (let s = 1; s <= checked.steps; s++) {
    const out = gradientDescent.step(state, checked, streams);
    const m = gradientDescent.metrics(out.state, checked);
    if (
      typeof m.x !== "number" ||
      typeof m.y !== "number" ||
      typeof m.loss !== "number" ||
      !Number.isFinite(m.x) ||
      !Number.isFinite(m.y) ||
      !Number.isFinite(m.loss)
    ) {
      failed = true;
      fullLossSeries.push({ x: s, y: null });
      break;
    }
    state = out.state;
    lastFinite = state;
    fullLossSeries.push({ x: s, y: m.loss });
    if (out.done) break;
  }
  const summary = gradientDescent.summary(lastFinite, checked, failed);
  return {
    attemptId: "test-1",
    config: checked,
    seed: 0,
    hypKey: hypothesisKeyOf(checked),
    configKey: configKeyOf(checked, 0),
    mode: origPred ? "prediction" : "exploration",
    originalPrediction: origPred,
    runtimePrediction: origPred ? toRuntimePrediction(origPred) : null,
    end: failed ? "failed" : "completed",
    finalStep: lastFinite.step,
    finalLoss: typeof summary.loss === "number" ? summary.loss : null,
    finalX: typeof summary.x === "number" ? summary.x : null,
    finalY: typeof summary.y === "number" ? summary.y : null,
    behaviour: summary.behaviour as Behaviour,
    near: summary.near as "minimum" | "saddle" | "none",
    hiddenWarning: summary.hidden === "part-does-not-shrink",
    summary,
    fullLossSeries,
  };
}

describe("Scientific explanation engine — M2 (A4), M5, R2, R3/R4/R6/R7/R9-R13 invariants", () => {
  it("M2.1 & M2.2: Quadratic y0 = 0 at lr = 0.09 (loss ≈ 0.0002) and lr = 0.07 NEVER accepts steep-y cycling/flipping claims", () => {
    for (const [lr, steps] of [
      [0.09, 60],
      [0.07, 60],
      [0.09, 20],
    ] as const) {
      const snap = runKernelSnapshot({ surface: "quadratic", x0: 5, y0: 0, lr, steps });
      assert.ok((snap.finalLoss ?? 999) < 0.5);
      for (const locale of ["en", "bn"] as const) {
        const ch = buildMechanismChallenge(snap, locale);
        assert.equal(ch.correctId, "y-inactive");
        assert.notEqual(ch.correctId, "grow");
        assert.notEqual(ch.correctId, "cycle");
        assert.notEqual(ch.correctId, "alt-shrink");
        // Feedback must NEVER double "Correct. Correct."
        assert.ok(!ch.correctFeedback.startsWith("Correct."));
        assert.ok(!ch.correctFeedback.startsWith("সঠিক!"));
        // Scoped solution must honestly state y0 = 0 (not that y flipped or diverged!)
        const sol = buildScopedSolution(
          snap,
          LESSON_COPY[locale].behaviours[snap.behaviour],
          locale,
        );
        assert.match(sol, /y₀ = [0০]/);
      }
    }
  });

  it("M2.3 (kills R4 & R10): Two-minima (0, 1), lr = 0.1 lands on saddle (0, 0) — NEVER accepts minimum-basin explanation", () => {
    const snap = runKernelSnapshot({ surface: "two-minima", x0: 0, y0: 1, lr: 0.1, steps: 60 });
    assert.equal(snap.near, "saddle");
    assert.ok(Math.abs((snap.finalLoss ?? 0) - 0.25) < 1e-4);
    for (const locale of ["en", "bn"] as const) {
      const ch = buildMechanismChallenge(snap, locale);
      assert.equal(ch.correctId, "tm-saddle-ridge");
      assert.notEqual(ch.correctId, "nonlinear-settle");
      const sol = buildScopedSolution(snap, LESSON_COPY[locale].behaviours[snap.behaviour], locale);
      assert.match(sol, locale === "en" ? /saddle/i : /স্যাডল/);
    }
  });

  it("M2.4: Valley undecided AND growing runs NEVER accept 'stayed within local curvature bound'", () => {
    const snapUnd = runKernelSnapshot({
      surface: "valley",
      x0: 1.05,
      y0: 1.05,
      lr: 0.041,
      steps: 500,
    });
    assert.equal(snapUnd.behaviour, "undecided");
    for (const locale of ["en", "bn"] as const) {
      const ch = buildMechanismChallenge(snapUnd, locale);
      assert.equal(ch.correctId, "val-undecided");
      assert.notEqual(ch.correctId, "val-settle");
    }

    const snapGrow = runKernelSnapshot({
      surface: "valley",
      x0: 1.05,
      y0: 1.05,
      lr: 0.041,
      steps: 20,
    });
    assert.equal(snapGrow.behaviour, "grows");
    for (const locale of ["en", "bn"] as const) {
      const ch = buildMechanismChallenge(snapGrow, locale);
      assert.equal(ch.correctId, "val-diverge");
      assert.notEqual(ch.correctId, "val-settle");
    }
  });

  it("M2.5: Short undecided runs (5 or 10 steps at lr = 0.07) report insufficient_evidence, NEVER 'differs'", () => {
    const pred: PredictionSubmission = {
      mode: "choose",
      choiceId: "oscillates-shrinks",
      confidence: 4,
      unknown: false,
      summary: "Oscillates across the valley while steps shrink",
    };
    for (const steps of [5, 10]) {
      const snap = runKernelSnapshot({ surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps }, pred);
      if (snap.behaviour === "undecided") {
        for (const locale of ["en", "bn"] as const) {
          const ev = evaluatePrediction(
            snap,
            LESSON_COPY[locale].behaviours[snap.behaviour],
            locale,
          );
          assert.equal(ev.kind, "insufficient_evidence");
          assert.equal(ev.noticeKind, "info");
          assert.doesNotMatch(ev.text, /differs|অমিল/i);
        }
      }
    }
  });

  it("Kills R3 & R12: Exact quadratic Hessian regime boundaries (ηL < 1, = 1, ∈ (1,2), = 2, > 2) in EN & BN", () => {
    const cases: ReadonlyArray<{ lr: number; steps: number; expected: string }> = [
      { lr: 0.02, steps: 40, expected: "smooth" },
      { lr: 0.04, steps: 20, expected: "one-step" }, // exact ηL = 1 boundary (kills R3 `< 1` mutation!)
      { lr: 0.041, steps: 20, expected: "alt-shrink" },
      { lr: 0.07, steps: 20, expected: "alt-shrink" },
      { lr: 0.079, steps: 120, expected: "alt-shrink" },
      { lr: 0.08, steps: 20, expected: "cycle" }, // exact ηL = 2 cycle boundary
      { lr: 0.085, steps: 20, expected: "grow" },
    ];
    for (const { lr, steps, expected } of cases) {
      const snap = runKernelSnapshot({ surface: "quadratic", x0: 5, y0: 1, lr, steps });
      const chEn = buildMechanismChallenge(snap, "en");
      const chBn = buildMechanismChallenge(snap, "bn");
      assert.equal(chEn.correctId, expected, `EN mismatch at lr=${lr} (beh=${snap.behaviour})`);
      assert.equal(chBn.correctId, expected, `BN mismatch at lr=${lr} (beh=${snap.behaviour})`);
      assert.deepEqual(
        chEn.choices.map((c) => c.id),
        chBn.choices.map((c) => c.id),
        `EN/BN choice ID parity mismatch at lr=${lr}`,
      );
    }
  });

  it("Kills M5 & R13: computeMaxDrawnGap and evaluatePrediction use immutable full series & true max(Δ)", () => {
    const fullSeries: DataPoint[] = [
      { x: 0, y: 25 },
      { x: 5, y: 8 },
      { x: 10, y: 3 },
      { x: 15, y: 1.4 },
      { x: 20, y: 0.686 },
    ];
    const drawn: DataPoint[] = [
      { x: 0, y: 25 }, // Δ = 0
      { x: 5, y: 12 }, // Δ = 4
      { x: 10, y: 19 }, // Δ = 16 (TRUE MAX!)
      { x: 15, y: 10 }, // Δ = 8.6
      { x: 20, y: 5 }, // Δ = 4.314
    ];
    const gap = computeMaxDrawnGap(drawn, fullSeries);
    assert.ok(gap);
    assert.equal(gap.step, 10);
    assert.ok(Math.abs(gap.delta - 16) < 1e-12);

    const snap = runKernelSnapshot(
      { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 },
      {
        mode: "draw",
        drawnSeries: drawn,
        confidence: 3,
        unknown: false,
        summary: "Drawn curve",
      },
    );
    const ev = evaluatePrediction(snap, LESSON_COPY.en.behaviours[snap.behaviour], "en");
    assert.equal(ev.kind, "drawn_numeric");
    assert.equal(ev.drawnGap?.step, 10);
    assert.ok((ev.drawnGap?.delta ?? 0) > 10);
    assert.match(ev.text, /step 10/);
  });

  it("Kills R2, R6, R7, R9, R11: Non-spoiler pre-run copy, qualified Valley hint 2, and EN/BN scientific parity", () => {
    for (const locale of ["en", "bn"] as const) {
      const c = LESSON_COPY[locale];
      const freshSurfaceText = [c.misconceptionBody, ...c.surfaces.quadratic.preRunHints].join(" ");
      for (const forbidden of ["0.04", "0.08", "০.০৪", "০.০৮", "1/L", "2/L", "১/L", "২/L"]) {
        assert.ok(
          !freshSurfaceText.includes(forbidden),
          `Fresh pre-run ${locale} text leaked threshold ${forbidden}`,
        );
      }

      assert.match(
        c.surfaces.quadratic.hints[2],
        locale === "en" ? /2\/L = 0\.08\./ : /২\/L = ০\.০৮/,
      );
      if (locale === "bn") {
        assert.match(c.surfaces.quadratic.hints[2], /বড় হতে শুরু করে/);
        assert.match(c.advancedParagraphs[1] ?? "", /বড় হতে থাকে/);
      }

      assert.match(c.surfaces.valley.hints[1], locale === "en" ? /0\.01/ : /০\.০১/);
      assert.match(c.surfaces["two-minima"].hints[1], locale === "en" ? /1\.5/ : /১\.৫/);
      assert.match(c.surfaces["two-minima"].hints[1], locale === "en" ? /0\.1/ : /০\.১/);

      const q1 = c.transferQuestions[0];
      assert.ok(q1);
      assert.equal(q1.correctId, "b");
      assert.match(q1.explanation, locale === "en" ? /1\/L = 0\.010/ : /১\/L = ০\.০১০/);
      assert.match(q1.explanation, locale === "en" ? /2\/L = 0\.020/ : /২\/L = ০\.০২০/);

      const q2 = c.transferQuestions[1];
      assert.ok(q2);
      assert.equal(q2.correctId, "b");
      assert.match(q2.explanation, locale === "en" ? /−1\.25/ : /−১\.২৫/);
      assert.match(q2.explanation, locale === "en" ? /0\.08/ : /০\.০৮/);
    }
  });

  it("Kills R8, R10, R12: Contradicted choice verdict, saddle stable vs unstable manifold, and exact scoped-solution factor (1 - 25η)", () => {
    // R8: Wrong choice prediction MUST be contradicted (never called a match)
    const snapQ = runKernelSnapshot(
      { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 },
      {
        mode: "choose",
        choiceId: "shrinks",
        confidence: 4,
        unknown: false,
        summary: "Steps shrink without oscillating",
      },
    );
    for (const locale of ["en", "bn"] as const) {
      const ev = evaluatePrediction(snapQ, LESSON_COPY[locale].behaviours[snapQ.behaviour], locale);
      assert.equal(ev.kind, "contradicted");
      assert.equal(ev.noticeKind, "warning");
      // R12: Scoped solution must print exact multiplier 1 - 25*0.07 = -0.7500
      const sol = buildScopedSolution(
        snapQ,
        LESSON_COPY[locale].behaviours[snapQ.behaviour],
        locale,
      );
      assert.match(sol, locale === "en" ? /−0\.7500/ : /−০\.৭৫০০/);
    }

    // R10: Saddle y0 != 0 vs y0 == 0 must classify distinctly
    const snapEsc = runKernelSnapshot({
      surface: "saddle",
      x0: 5,
      y0: 0.001,
      lr: 0.07,
      steps: 150,
    });
    const snapRidge = runKernelSnapshot({ surface: "saddle", x0: 5, y0: 0, lr: 0.07, steps: 60 });
    for (const locale of ["en", "bn"] as const) {
      assert.equal(buildMechanismChallenge(snapEsc, locale).correctId, "escape-y");
      assert.equal(buildMechanismChallenge(snapRidge, locale).correctId, "ridge-in");
    }
  });

  it("R9 (C2): localizeRuntimeError emits pure Bangla with zero English sentence leakage", () => {
    const rawErrors = [
      "file: is not valid JSON",
      "foo: is not expected",
      "mode: must be one of prediction, exploration",
      "config.lr: appears more than once",
      "__proto__: is a reserved name",
      "file: exceeds 1 MB limit",
      "file: is nested too deeply",
      "seed: is missing",
      "config.lr: must be a number from 0.0001 to 2",
      "non-finite value at step 12",
      "file: unexpected structure",
    ];
    for (const msg of rawErrors) {
      const bn = localizeRuntimeError(msg, "bn");
      assert.doesNotMatch(
        bn,
        /is not valid JSON|is not expected|must be one of|appears more than once|reserved name|exceeds 1 MB|must be a number/i,
      );
      assert.match(bn, /[\u0980-\u09FF]/, `Expected Bangla characters in: ${bn}`);
    }
  });
});
