import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import { readRecord } from "@tensorfoundry/runtime";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import { LESSON_COPY } from "../../src/content/gradient-descent-lesson.ts";
import {
  buildMechanismChallenge,
  buildScopedSolution,
  computeMaxDrawnGap,
  describeRun,
  evaluatePrediction,
  LABELS,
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

  it("give the factors of one step from the formula: 1 - eta for x, 1 - 25 eta and 1 + eta for y", () => {
    for (const lr of [0.01, 0.07, 0.09]) {
      for (const locale of ["en", "bn"] as const) {
        const said = (config: GradientDescentConfig) =>
          numbers(buildMechanismChallenge(finished(config), locale).correctFeedback).map(Number);
        const close = (list: number[], v: number) => list.some((n) => Math.abs(n - v) < 6e-5);
        const bowl = said({ ...DEFAULT, lr });
        assert.ok(close(bowl, 1 - lr) && close(bowl, 1 - 25 * lr), `${locale} bowl ${lr}: ${bowl}`);
        const flat = said({ ...DEFAULT, y0: 0, lr });
        assert.ok(close(flat, 1 - lr), `${locale} y0 = 0, ${lr}: ${flat}`);
        const saddle = said({ ...DEFAULT, surface: "saddle", lr });
        assert.ok(
          close(saddle, 1 - lr) && close(saddle, 1 + lr),
          `${locale} saddle ${lr}: ${saddle}`,
        );
      }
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

  it("say that the run stopped on a number too large only when it did (R04-02)", () => {
    // Two minima from (5, 1) with eta 0.1: the steps grow; two steps end on schedule, ten overflow.
    const grows = { ...DEFAULT, surface: "two-minima", x0: 5, y0: 1, lr: 0.1 } as const;
    const stopped = { en: "and the run stopped there", bn: "রান সেখানেই থেমেছে" };
    const scheduled = { en: "This run ended after its steps", bn: "নির্ধারিত ধাপ শেষ করে থেমেছে" };
    for (const [steps, end] of [
      [2, "completed"],
      [10, "failed"],
    ] as const) {
      const snap = finished({ ...grows, steps });
      assert.equal(snap.end, end);
      for (const locale of ["en", "bn"] as const) {
        const text = buildMechanismChallenge(snap, locale).correctFeedback;
        assert.equal(
          text.includes(stopped[locale]),
          end === "failed",
          `${locale} ${steps}: ${text}`,
        );
        assert.equal(text.includes(scheduled[locale]), end === "completed", `${locale}: ${text}`);
      }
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
    // Step k moves by eta times the gradient at point k - 1, so the fifth step uses point 4: the
    // gradient at point 5 belongs to a sixth step that was not taken.
    const size = (n: number) => Math.hypot(5 * 0.93 ** n, 25 * 0.75 ** n);
    assert.ok(text.includes(`${Math.round((100 * size(4)) / size(0))}%`), text);
    assert.ok(!text.includes(`${Math.round((100 * size(5)) / size(0))}%`), text);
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

/** Every string of the lesson, with its path, in the order of the English copy. */
function* texts(value: unknown, path = ""): Generator<[string, string]> {
  if (typeof value === "string") yield [path, value];
  else if (value && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) yield* texts(inner, `${path}.${key}`);
  }
}

describe("Limits and numbers in the fixed texts", () => {
  it("every 1/L and 2/L is right for the L it is about, in both languages", () => {
    let checked = 0;
    for (const locale of ["en", "bn"] as const) {
      for (const [path, raw] of texts(LESSON_COPY[locale])) {
        const text = latin(raw);
        // The quadratic bowl is the only surface whose hints do not state L: there L = 25.
        const stated = text.match(/(?<![/\w])L [=≈] (\d+(?:\.\d+)?)/);
        const L = stated ? Number(stated[1]) : 25;
        for (const [, k, value] of text.matchAll(/([12])\/L [=≈] (\d+(?:\.\d+)?)/g)) {
          const shown = value as string;
          const half = 0.5 * 10 ** -(shown.split(".")[1]?.length ?? 0);
          assert.ok(
            Math.abs(Number(shown) - Number(k) / L) <= half + 1e-12,
            `${locale}${path}: ${k}/L = ${shown}, but L = ${L}`,
          );
          checked++;
        }
      }
    }
    assert.ok(checked >= 10, `${checked} limits checked`);
  });

  it("the limit 2/L of the bowl is where the steps start to grow, in both languages", () => {
    const hint = ([path]: [string, string]) => path.includes(".hints.");
    const en = [...texts(LESSON_COPY.en)].filter(hint).filter(([, t]) => t.includes("2/L = 0.08"));
    const bn = [...texts(LESSON_COPY.bn)].filter(hint).filter(([, t]) => t.includes("২/L = ০.০৮"));
    assert.ok(en.length > 0 && bn.length === en.length);
    for (const [, t] of en)
      assert.match(t, /2\/L = 0\.08[^.]*(diverg|grow)|(diverg|grow)[^.]*2\/L = 0\.08/);
    for (const [, t] of bn) assert.match(t, /২\/L = ০\.০৮ হলে মান বড়/);
  });

  it("English and Bangla texts state the same numbers", () => {
    const bn = new Map(texts(LESSON_COPY.bn));
    let compared = 0;
    for (const [path, en] of texts(LESSON_COPY.en)) {
      const other = bn.get(path);
      // The spoken form of a formula is written in words in Bangla, and so is "toward 0" (শূন্যের দিকে).
      if (other === undefined || /locale|spoken/.test(path)) continue;
      if (path === ".surfaces.saddle.hints.2") continue;
      const sorted = (t: string) =>
        numbers(t)
          .filter((n) => n !== "-")
          .sort();
      assert.deepEqual(sorted(other), sorted(en), path);
      compared++;
    }
    assert.ok(compared > 100, `${compared} texts compared`);
  });
});

/** The claims a sentence makes, by the words that make them in each language. */
const CLAIMS: readonly (readonly [string, RegExp, RegExp])[] = [
  ["keeps its sign", /keeps its sign|kept its sign/, /চিহ্ন একই থাকে|চিহ্ন বদলায়নি/],
  ["changes its sign", /changes its sign|to the other side/, /চিহ্ন বদলায়(?!নি)|অন্য পাশে/],
  ["smaller", /(?<!not )smaller|shorter|dies down/, /ছোট(?! হয়নি)|কমে আস/],
  ["not smaller", /not smaller/, /ছোট হয়নি/],
  ["larger", /larger|longer|grew/, /বড় হয়|লম্বা|বাড়তে/],
  ["same size", /keeps its size|same distance|zigzag keeps its size/, /আকার একই|একই মাপে|সমান দূরের/],
  ["zigzag", /zigzag/, /এপাশ-ওপাশ/],
  ["stays 0", /stays 0/, /শূন্যই থাকে/],
  ["saddle", /saddle/, /স্যাডল/],
  ["minimum", /minimum/, /ন্যূনতম/],
  ["nothing moves", /Nothing moves/, /কিছুই নড়/],
];
const claims = (text: string, lang: 1 | 2) =>
  CLAIMS.filter((c) => (c[lang] as RegExp).test(text)).map((c) => c[0]);

describe("English and Bangla make the same claims", () => {
  it("in every sentence of the explanation and every prediction choice", () => {
    const pairs: [string, string, string][] = Object.entries(LABELS).map(([id, l]) => [
      id,
      l.en,
      l.bn,
    ]);
    for (const c of LESSON_COPY.en.predictionChoices) {
      const bn = LESSON_COPY.bn.predictionChoices.find((b) => b.id === c.id)?.label ?? "";
      pairs.push([`prediction ${c.id}`, c.label, bn]);
    }
    for (const [id, en, bn] of pairs) {
      assert.deepEqual(claims(bn, 2), claims(en, 1), `${id}: "${en}" / "${bn}"`);
    }
  });

  it("in the message for each kind of problem with a record, each one different", () => {
    const problems = [
      "appears more than once",
      "is a reserved name",
      "is not a valid name",
      "is larger than 1 MB",
      "is nested too deeply",
      "is not valid JSON",
      "has too many fields",
      "is not expected",
      "is missing",
      "must be one of a, b",
      "must be an object",
      "must be a number from 0.001 to 0.1",
      "must be a finite number",
      "has a wrong type",
    ];
    const said = problems.map((p) => localizeRuntimeError(`x: ${p}`, "bn"));
    for (const [i, bn] of said.entries()) {
      assert.equal(said.indexOf(bn), i, `"${problems[i]}" reads like another: ${bn}`);
    }
    assert.match(localizeRuntimeError("x: is missing", "bn"), /নেই/);
  });
});
