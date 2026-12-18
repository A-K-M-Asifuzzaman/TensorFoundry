import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gradientDescent } from "@tensorfoundry/kernels";
import { readRecord } from "@tensorfoundry/runtime";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import { LESSON_COPY } from "../../src/content/gradient-descent-lesson.ts";
import {
  buildMechanismChallenge,
  buildScopedSolution,
  computeMaxDrawnGap,
  describeRun,
  evaluatePrediction,
  localizeRuntimeError,
} from "../../src/lib/explanation-engine.ts";
import { choice, DEFAULT, finished, unsure } from "./helpers.ts";

const latin = (text: string) =>
  text.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replaceAll("−", "-");
const numbers = (text: string) => latin(text).match(/-?\d+(?:\.\d+)?/g) ?? [];

/** Truth is checked in truth.test.ts. These tests are about what the texts say. */
describe("Texts about a finished run", () => {
  it("print the numbers of this run, the same in both languages", () => {
    const snap = finished(DEFAULT);
    // Document 09 publishes the last position; the first loss is (25 + 25) / 2.
    for (const locale of ["en", "bn"] as const) {
      const said = latin(describeRun(snap, locale));
      for (const value of ["20", "1.1712", "0.0032", "25.0000", "0.6860"]) {
        assert.ok(said.includes(value), `${locale}: ${value} in ${said}`);
      }
      assert.match(latin(buildMechanismChallenge(snap, locale).correctFeedback), /= -0\.75/);
      assert.ok(latin(buildScopedSolution(snap, locale)).startsWith(said));
    }
    for (const config of [
      DEFAULT,
      { ...DEFAULT, y0: 0 },
      { ...DEFAULT, surface: "saddle" },
      { ...DEFAULT, surface: "two-minima", x0: 3 },
      { ...DEFAULT, surface: "valley", x0: 1.05, y0: 1.05, lr: 0.041 },
    ] as const) {
      const of = (l: "en" | "bn") => buildMechanismChallenge(finished(config), l);
      const sorted = (text: string) => numbers(text).sort();
      assert.deepEqual(sorted(of("bn").correctFeedback), sorted(of("en").correctFeedback));
      assert.deepEqual(sorted(of("bn").prompt), sorted(of("en").prompt));
    }
  });

  it("never call a limit exact that is only near", () => {
    const near = finished({ ...DEFAULT, lr: 0.0799999 });
    assert.match(latin(buildMechanismChallenge(near, "en").correctFeedback), /-0\.9999975/);
  });

  it("say how often the loss rose, counted from the run", () => {
    assert.match(describeRun(finished({ ...DEFAULT, lr: 0.1 }), "en"), /rose in (every step|\d+)/);
    assert.match(describeRun(finished(DEFAULT), "en"), /did not rise in any step/);
    const still = finished({ ...DEFAULT, x0: 0, y0: 0 });
    assert.match(describeRun(still, "en"), /did not change/);
  });

  it("claim nothing about later steps", () => {
    for (const steps of [2, 5, 20, 500]) {
      for (const lr of [0.03, 0.041, 0.055]) {
        const run = finished({ surface: "valley", x0: 1.05, y0: 1.05, lr, steps });
        assert.doesNotMatch(
          buildScopedSolution(run, "en"),
          /will (?:converge|reach|diverge)|converges|diverges|for ever|forever/,
        );
      }
    }
  });

  it("give a wrong answer a way to find out, not the answer", () => {
    for (const locale of ["en", "bn"] as const) {
      const { wrongFeedback, choices, correctId } = buildMechanismChallenge(
        finished(DEFAULT),
        locale,
      );
      const answer = choices.find((c) => c.id === correctId)?.label as string;
      assert.ok(!wrongFeedback.includes(answer));
      assert.doesNotMatch(latin(wrongFeedback), /0\.75|alternat|flip/);
    }
  });
});

describe("Comparison with the prediction", () => {
  const drawn = (points: [number, number][]): PredictionSubmission => ({
    mode: "draw",
    confidence: 3,
    unknown: false,
    summary: "curve",
    drawnSeries: points.map(([x, y]) => ({ x, y })),
  });

  it("finds the largest gap over all steps, above and below the curve", () => {
    const snap = finished(DEFAULT);
    const loss = (step: number) => {
      // Closed form, independent of the kernel: x shrinks by 0.93, y is multiplied by -0.75.
      const x = 5 * 0.93 ** step;
      const y = (-0.75) ** step;
      return (x * x + 25 * y * y) / 2;
    };
    for (const points of [
      [
        [0, 25],
        [5, 12],
        [10, 19],
        [15, 10],
      ],
      [
        [0, 1],
        [5, 4.6],
        [20, 0.7],
      ],
    ] as [number, number][][]) {
      const gaps = points.map(([x, y]) => Math.abs(y - loss(x)));
      const worst = gaps.indexOf(Math.max(...gaps));
      const { drawnGap, kind, text } = evaluatePrediction(
        { ...snap, originalPrediction: drawn(points) },
        "",
        "en",
      );
      assert.equal(kind, "drawn_numeric");
      assert.equal(drawnGap?.step, points[worst]?.[0]);
      assert.ok(Math.abs((drawnGap?.delta ?? 0) - (gaps[worst] as number)) < 1e-9);
      assert.ok(text.includes((gaps[worst] as number).toFixed(4)), text);
    }
  });

  it("says so if no drawn point meets a step that ran", () => {
    const snap = { ...finished({ ...DEFAULT, steps: 3 }), originalPrediction: drawn([[10, 4]]) };
    assert.equal(evaluatePrediction(snap, "", "en").drawnGap, null);
    assert.equal(computeMaxDrawnGap([], []), null);
  });

  it("does not grade a written answer, an honest 'I do not know' or an exploration", () => {
    const kind = (p: PredictionSubmission | null) =>
      evaluatePrediction(finished(DEFAULT, p), "", "en").kind;
    assert.equal(kind(unsure), "unsure");
    assert.equal(kind({ ...choice(""), mode: "type" }), "ungraded_reflection");
    assert.equal(kind(null), "exploration");
  });

  it("names the number that keeps a short run undecided", () => {
    const short = finished({ ...DEFAULT, steps: 5 }, choice("oscillates-shrinks"));
    const { text } = evaluatePrediction(short, "", "en");
    const size = (n: number) => Math.hypot(5 * 0.93 ** n, 25 * 0.75 ** n);
    assert.ok(text.includes(`${Math.round((100 * size(5)) / size(0))}%`), text);
  });
});

describe("Texts that are fixed", () => {
  it("do not give the limits away before a run", () => {
    for (const locale of ["en", "bn"] as const) {
      const c = LESSON_COPY[locale];
      const before = latin(
        [
          c.misconceptionBody,
          c.predictionNote,
          c.predictionPrompt("", "5", "1", "0.07"),
          ...c.predictionChoices.map((p) => p.label),
          ...Object.values(c.surfaces).flatMap((s) => s.preRunHints),
        ].join(" "),
      );
      assert.doesNotMatch(before, /0\.04|0\.08|[12] ?\/ ?L|0\.75/);
    }
  });

  it("the exercises have the same correct answers in both languages, worked out here", () => {
    for (const locale of ["en", "bn"] as const) {
      const [first, second] = LESSON_COPY[locale].transferQuestions;
      assert.ok(first && second);
      assert.equal(first.correctId, "b");
      assert.equal(second.correctId, "b");
      // L = 100 gives the limits 0.01 and 0.02; 1 - 25 * 0.09 = -1.25.
      assert.match(latin(first.explanation), /0\.010.*0\.020/s);
      assert.match(latin(second.explanation), /-1\.25/);
      for (const q of [first, second]) assert.ok(!q.tryAgain.includes(q.explanation));
    }
  });
});

describe("Messages of the record reader", () => {
  const record = {
    schema: "tf-experiment/1",
    lab: gradientDescent.id,
    kernelVersion: gradientDescent.version,
    seed: 1,
    config: DEFAULT,
    dataset: { kind: "none", id: "quadratic" },
    prediction: null,
    mode: "exploration",
    result: { label: "computed", end: "completed", steps: 20, summary: {} },
    environment: { userAgentFamily: "chromium" },
  };
  /** Real messages: a broken file is given to the real reader. */
  const reason = (text: string) => {
    try {
      const read = readRecord(text, [gradientDescent]);
      if (read.reason) return read.reason;
    } catch (e) {
      return (e as Error).message;
    }
    return assert.fail("the file was accepted");
  };
  const change = (more: object) => reason(JSON.stringify({ ...record, ...more }));

  it("accept the unchanged record", () => {
    assert.ok(readRecord(JSON.stringify(record), [gradientDescent]));
  });

  it("are in the language of the page and name the field", () => {
    const { seed: _, ...noSeed } = record;
    const cases: [string, string | null][] = [
      [reason("{"), null],
      [reason(" ".repeat(1_100_000)), null],
      [reason("[".repeat(60) + "]".repeat(60)), null],
      [reason(JSON.stringify(noSeed)), "seed"],
      [change({ foo: 1 }), "foo"],
      [change({ mode: "exam" }), "mode"],
      [change({ kernelVersion: "9.9.9" }), null],
      [change({ lab: "PL-99" }), null],
      [change({ config: { ...DEFAULT, lr: 7 } }), "config.lr"],
      [change({ config: { ...DEFAULT, steps: 2.5 } }), "config.steps"],
      [reason(JSON.stringify(record).replace('"seed":1', '"seed":1,"seed":2')), "seed"],
      [reason(JSON.stringify(record).replace('"seed":1', '"seed":1,"__proto__":{}')), "__proto__"],
    ];
    for (const [raw, field] of cases) {
      const bn = localizeRuntimeError(raw, "bn");
      const en = localizeRuntimeError(raw, "en");
      assert.match(bn, /[ঀ-৿]/, raw);
      const rest = bn.replace(/config\.\w+|__proto__|prediction|exploration|PL-\d+|JSON|\w+:/g, "");
      assert.doesNotMatch(rest, /[A-Za-z]{3,}/, `English in the Bangla text for "${raw}": ${bn}`);
      if (field) {
        assert.ok(bn.includes(field), `${raw} -> ${bn}`);
        assert.ok(en.includes(field), `${raw} -> ${en}`);
      }
      assert.ok(en.endsWith(".") && bn.endsWith("।"), en);
    }
  });
});
