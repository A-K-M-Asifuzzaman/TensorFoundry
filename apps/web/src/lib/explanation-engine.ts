import type { GradientDescentConfig } from "@tensorfoundry/kernels";
import {
  type DataPoint,
  formatNumber,
  formatTick,
  type Locale,
  toLocaleDigits,
} from "@tensorfoundry/ui/format";
import type { CompletedRunSnapshot } from "./attempt-machine.ts";
import {
  choicesFor,
  floorCrossings,
  judge,
  PREDICTIONS,
  type PredictionId,
  type Run,
  type StatementId,
  steepest,
} from "./truth-model.ts";

/**
 * Texts about a finished run. What is true is decided in truth-model.ts; nothing here decides it.
 *
 * Three things are kept apart, because learners mix them up: what the steps did (computed), why the
 * formula makes them do it (theory), and what later steps would do (not claimed).
 */

export type PredictionVerdictKind =
  | "supported"
  | "contradicted"
  | "insufficient_evidence"
  | "drawn_numeric"
  | "ungraded_reflection"
  | "unsure"
  | "exploration";

export interface DrawnGapResult {
  readonly step: number;
  readonly delta: number;
  readonly predicted: number;
  readonly computed: number;
}

export interface PredictionEvaluation {
  readonly kind: PredictionVerdictKind;
  readonly noticeKind: "success" | "warning" | "info";
  readonly text: string;
  readonly drawnGap?: DrawnGapResult | null;
}

export interface MechanismChallenge {
  readonly prompt: string;
  readonly choices: readonly { readonly id: StatementId; readonly label: string }[];
  readonly correctId: StatementId;
  readonly correctFeedback: string;
  readonly wrongFeedback: string;
}

export const runOf = (snap: CompletedRunSnapshot): Run => ({
  config: snap.config,
  path: snap.path,
  overflow: snap.end === "failed",
});

const percent = (v: number, locale: Locale) =>
  toLocaleDigits(v >= 0.1 ? String(Math.round(100 * v)) : (100 * v).toPrecision(2), locale);

/** The largest gap between drawn points and the complete computed loss, at steps that both have. */
export function computeMaxDrawnGap(
  drawnSeries: readonly DataPoint[],
  fullLossSeries: readonly DataPoint[],
): DrawnGapResult | null {
  const computed = new Map(fullLossSeries.map((p) => [p.x, p.y]));
  let worst: DrawnGapResult | null = null;
  for (const { x, y } of drawnSeries) {
    const c = computed.get(x);
    if (typeof y !== "number" || typeof c !== "number") continue;
    if (!Number.isFinite(y) || !Number.isFinite(c)) continue;
    const delta = Math.abs(y - c);
    if (worst === null || delta > worst.delta) {
      worst = { step: x, delta, predicted: y, computed: c };
    }
  }
  return worst;
}

/**
 * Compares a saved choice with the executed steps (truth-model.ts, stepEvidence). A choice is only
 * called wrong if these steps refute it, and only fitting if they show it. Two can both fit: a run
 * can get longer and then keep swinging.
 */
function choiceVerdict(
  choice: string | undefined,
  snap: CompletedRunSnapshot,
): "supported" | "contradicted" | "insufficient_evidence" {
  if (!PREDICTIONS.includes(choice as PredictionId)) return "insufficient_evidence";
  const holds = snap.evidence.truth[choice as PredictionId];
  return holds === true ? "supported" : holds === false ? "contradicted" : "insufficient_evidence";
}

export function evaluatePrediction(
  snap: CompletedRunSnapshot,
  behaviourLabel: string,
  locale: Locale,
): PredictionEvaluation {
  const orig = snap.originalPrediction;
  const bn = locale === "bn";
  const steps = toLocaleDigits(String(snap.finalStep), locale);
  if (!orig) {
    return {
      kind: "exploration",
      noticeKind: "info",
      text: bn
        ? "এই রানের আগে কোনো অনুমান দেওয়া হয়নি (মুক্ত অনুসন্ধান)।"
        : "No prediction was made before this run (free exploration).",
    };
  }
  if (orig.unknown) {
    return {
      kind: "unsure",
      noticeKind: "info",
      text: bn
        ? "রানের আগে আপনি লিখেছিলেন যে আপনি এখনো নিশ্চিত নন। ফলাফল দেখে নিচের প্রশ্নের উত্তর দিন।"
        : "Before the run you said that you did not know yet. Use the result to answer the question below.",
    };
  }
  if (orig.mode === "choose") {
    const kind = choiceVerdict(orig.choiceId, snap);
    if (kind === "supported") {
      return {
        kind,
        noticeKind: "success",
        text: bn
          ? `আপনার অনুমান এই ${steps} ধাপের সাথে মেলে: “${orig.summary}”।`
          : `Your prediction fits these ${steps} steps: “${orig.summary}”.`,
      };
    }
    if (kind === "contradicted") {
      return {
        kind,
        noticeKind: "warning",
        text: bn
          ? `আপনার অনুমান ছিল “${orig.summary}”। এই ${steps} ধাপে দেখা গেছে: “${behaviourLabel}”। কেন এমন হলো, নিচের প্রশ্নে খুঁজুন।`
          : `You predicted “${orig.summary}”. These ${steps} steps show: “${behaviourLabel}”. The question below is about the reason.`,
      };
    }
    const ratio = percent(snap.evidence.ratio ?? 0, locale);
    const why = snap.evidence.hidden
      ? bn
        ? "ধাপগুলো ছোট হয়েছে, কিন্তু এই η-তে পরের ধাপের একটি অংশ ছোট হয় না।"
        : "The steps became short, but at this η one part of the next steps does not shrink."
      : bn
        ? `শেষ ধাপের দৈর্ঘ্য ছিল প্রথম ধাপের ${ratio}%; “অনেক ছোট” বলতে ১০% বা তার কম বোঝায়।`
        : `The last step was ${ratio}% as long as the first; “much shorter” means 10% or less.`;
    const next =
      snap.finalStep < 500
        ? bn
          ? "আরও ধাপ চালালে এর মীমাংসা হতে পারে; আপনার অনুমান থেকে যাবে।"
          : "More steps may settle it, and your prediction stays."
        : bn
          ? "এই ল্যাবে ৫০০-এর বেশি ধাপ চালানো যায় না।"
          : "This laboratory runs at most 500 steps.";
    return {
      kind,
      noticeKind: "info",
      text: bn
        ? `এই ${steps} ধাপ আপনার অনুমানের (“${orig.summary}”) পক্ষে বা বিপক্ষে যথেষ্ট প্রমাণ নয়। ${why} ${next}`
        : `These ${steps} steps neither confirm nor refute your prediction (“${orig.summary}”). ${why} ${next}`,
    };
  }
  if (orig.mode === "draw") {
    const drawn = orig.drawnSeries ?? [];
    const gap = computeMaxDrawnGap(drawn, snap.fullLossSeries);
    const fmt = (v: number, digits = 4) => formatNumber(v, { digits, locale });
    return {
      kind: "drawn_numeric",
      noticeKind: "info",
      drawnGap: gap,
      text: gap
        ? bn
          ? `আঁকা বিন্দু ও হিসাবকৃত ক্ষতির সবচেয়ে বড় পার্থক্য ধাপ ${toLocaleDigits(String(gap.step), locale)}-এ: Δ = ${fmt(gap.delta)} (আঁকা ${fmt(gap.predicted, 2)}, হিসাবকৃত ${fmt(gap.computed)})।`
          : `The largest gap between your points and the computed loss is at step ${gap.step}: Δ = ${fmt(gap.delta)} (drawn ${fmt(gap.predicted, 2)}, computed ${fmt(gap.computed)}).`
        : bn
          ? "আপনার আঁকা কোনো বিন্দু এই রানের কোনো ধাপে পড়েনি, তাই তুলনা করার কিছু নেই।"
          : "None of the points that you drew is at a step that ran, so there is nothing to compare.",
    };
  }
  return {
    kind: "ungraded_reflection",
    noticeKind: "info",
    text: bn
      ? `আপনি লিখেছিলেন: “${orig.summary}”। লেখা উত্তর স্বয়ংক্রিয়ভাবে যাচাই হয় না; ফলাফলের সাথে নিজে মিলিয়ে দেখুন।`
      : `You wrote: “${orig.summary}”. Written answers are not graded; compare it with the result yourself.`,
  };
}

export const LABELS: Record<StatementId, { readonly en: string; readonly bn: string }> = {
  still: {
    en: "Nothing moves, because the gradient at the start is exactly zero",
    bn: "কিছুই নড়ে না, কারণ শুরুর বিন্দুতে গ্রেডিয়েন্ট ঠিক শূন্য",
  },
  "y-idle": {
    en: "y₀ = 0, so y stays 0 and only x changes",
    bn: "y₀ = ০, তাই y শূন্যই থাকে এবং কেবল x বদলায়",
  },
  "y-smooth": {
    en: "1 − 25η is between 0 and 1: y gets smaller in every step and keeps its sign",
    bn: "১ − ২৫η হলো ০ ও ১-এর মাঝে: প্রতি ধাপে y ছোট হয়, চিহ্ন একই থাকে",
  },
  "y-once": {
    en: "1 − 25η is 0: a single step takes y to 0 (up to rounding)",
    bn: "১ − ২৫η হলো ০: এক ধাপেই y শূন্য হয় (রাউন্ডিং বাদে)",
  },
  "y-flip-shrink": {
    en: "1 − 25η is between −1 and 0: y changes its sign in every step and gets smaller",
    bn: "১ − ২৫η হলো −১ ও ০-এর মাঝে: প্রতি ধাপে y-এর চিহ্ন বদলায় এবং y ছোট হয়",
  },
  "y-flip-keep": {
    en: "1 − 25η is −1: y changes its sign in every step and keeps its size",
    bn: "১ − ২৫η হলো −১: প্রতি ধাপে y-এর চিহ্ন বদলায়, আকার একই থাকে",
  },
  "y-flip-grow": {
    en: "1 − 25η is below −1: y changes its sign in every step and gets larger",
    bn: "১ − ২৫η হলো −১-এর নিচে: প্রতি ধাপে y-এর চিহ্ন বদলায় এবং y বড় হয়",
  },
  "ridge-in": {
    en: "y₀ = 0, so y stays 0, and x gets smaller in every step",
    bn: "y₀ = ০, তাই y শূন্যই থাকে, আর প্রতি ধাপে x ছোট হয়",
  },
  away: {
    en: "y₀ is not 0, so the size of y gets larger in every step",
    bn: "y₀ শূন্য নয়, তাই প্রতি ধাপে y-এর আকার বড় হয়",
  },
  "both-shrink": {
    en: "The surface curves upward along x and along y, so both get smaller",
    bn: "পৃষ্ঠটি x ও y দুই দিকেই ওপরের দিকে বাঁকানো, তাই দুটিই ছোট হয়",
  },
  "x-flip": {
    en: "η is too large for the curvature along x, so x changes its sign in every step",
    bn: "x বরাবর বক্রতার তুলনায় η বেশি বড়, তাই প্রতি ধাপে x-এর চিহ্ন বদলায়",
  },
  ridge: {
    en: "x₀ = 0, so x stays 0, and the path runs toward the saddle point (0, 0), not to a minimum",
    bn: "x₀ = ০, তাই x শূন্যই থাকে, আর পথটি কোনো ন্যূনতমের দিকে নয়, স্যাডল বিন্দু (০, ০)-এর দিকে যায়",
  },
  "same-side": {
    en: "x₀ is not 0 and the factor is positive in every step, so x keeps its sign and the path stays on the side where it started",
    bn: "x₀ শূন্য নয় এবং প্রতি ধাপে গুণকটি ধনাত্মক, তাই x-এর চিহ্ন একই থাকে এবং পথটি যে পাশে শুরু সেই পাশেই থাকে",
  },
  lands: {
    en: "The first factor is exactly 0: the step puts x on 0, and from there the path runs toward the saddle point",
    bn: "প্রথম গুণকটি ঠিক ০: ধাপটি x-কে শূন্যে বসায়, সেখান থেকে পথটি স্যাডল বিন্দুর দিকে যায়",
  },
  "jump-over": {
    en: "The first factor is between −1 and 0, so the first step takes x to the other side and makes it smaller",
    bn: "প্রথম গুণকটি −১ ও ০-এর মাঝে, তাই প্রথম ধাপেই x অন্য পাশে যায় এবং ছোট হয়",
  },
  "jump-keep": {
    en: "The factor is −1 in every step, so x jumps between two places of the same distance from 0",
    bn: "প্রতি ধাপে গুণকটি −১, তাই x শূন্য থেকে সমান দূরের দুটি জায়গার মধ্যে লাফায়",
  },
  "jump-grow": {
    en: "The factor is below −1 and falls as x grows, so x changes its sign and gets larger in every step",
    bn: "গুণকটি −১-এর নিচে এবং x যত বড় হয় তত কমে, তাই প্রতি ধাপে x-এর চিহ্ন বদলায় এবং x বড় হয়",
  },
  "one-side": {
    en: "The path stayed on one side of the floor: ∂f/∂y kept its sign",
    bn: "পথটি তলদেশের এক পাশেই ছিল: ∂f/∂y-এর চিহ্ন বদলায়নি",
  },
  floor: {
    en: "At one or more of these points the path was on the floor itself: ∂f/∂y was 0 there",
    bn: "এই বিন্দুগুলোর অন্তত একটিতে পথটি ঠিক তলদেশের ওপর ছিল: সেখানে ∂f/∂y শূন্য ছিল",
  },
  "cross-shrink": {
    en: "Every one of these steps crossed the floor, and |∂f/∂y| was smaller after them than before",
    bn: "এই ধাপগুলোর প্রতিটি তলদেশ পার হয়েছে, এবং শেষে |∂f/∂y| আগের চেয়ে ছোট ছিল",
  },
  "cross-keep": {
    en: "Every one of these steps crossed the floor, and |∂f/∂y| was not smaller after them",
    bn: "এই ধাপগুলোর প্রতিটি তলদেশ পার হয়েছে, কিন্তু শেষে |∂f/∂y| আগের চেয়ে ছোট হয়নি",
  },
  "cross-some": {
    en: "Some of these steps crossed the floor, but not all",
    bn: "এই ধাপগুলোর কয়েকটি তলদেশ পার হয়েছে, সব কটি নয়",
  },
  overflow: {
    en: "The steps grew until a number became too large for the computer, and the run stopped",
    bn: "ধাপগুলো বাড়তে বাড়তে একটি সংখ্যা কম্পিউটারের সীমা ছাড়িয়ে যায়, এবং রান থেমে যায়",
  },
};

const start = (config: GradientDescentConfig, locale: Locale) =>
  `(${formatTick(config.x0, locale)}, ${formatTick(config.y0, locale)})`;

function promptFor(run: Run, locale: Locale): string {
  const bn = locale === "bn";
  const { config } = run;
  const lead = bn
    ? `শুরু ${start(config, locale)}, η = ${formatTick(config.lr, locale)}।`
    : `Start ${start(config, locale)}, η = ${formatTick(config.lr, locale)}.`;
  switch (config.surface) {
    case "quadratic":
      return bn
        ? `${lead} এক ধাপে x গুণ হয় ১ − η দিয়ে এবং y গুণ হয় ১ − ২৫η দিয়ে। এই রানে y-এর কী হয়?`
        : `${lead} One step multiplies x by 1 − η and y by 1 − 25η. What happens to y in this run?`;
    case "saddle":
      return bn
        ? `${lead} এক ধাপে x গুণ হয় ১ − η দিয়ে এবং y গুণ হয় ১ + η দিয়ে। এই রানে কী হয়?`
        : `${lead} One step multiplies x by 1 − η and y by 1 + η. What happens in this run?`;
    case "two-minima":
      return bn
        ? `${lead} ∂f/∂x = x(x² − ১), তাই এক ধাপে x গুণ হয় ১ − η(x² − ১) দিয়ে। এই রানে x-এর কী হয়?`
        : `${lead} ∂f/∂x = x(x² − 1), so one step multiplies x by 1 − η(x² − 1). What happens to x in this run?`;
    case "valley": {
      const { from, to } = floorCrossings(run);
      const a = toLocaleDigits(String(from), locale);
      const b = toLocaleDigits(String(to), locale);
      const steps = bn
        ? from === to
          ? `ধাপ ${a}-এ`
          : `ধাপ ${a} থেকে ${b}-এ`
        : from === to
          ? `step ${a}`
          : `steps ${a} to ${b}`;
      return bn
        ? `${lead} তলদেশ y = x²-এ ∂f/∂y = ১০(y − x²) শূন্য, আর তার দুই পাশে চিহ্ন বিপরীত। ${steps} কী ঘটেছে?`
        : `${lead} ∂f/∂y = 10(y − x²) is zero on the valley floor y = x² and has opposite signs on its two sides. What happened in ${steps}?`;
    }
  }
}

/** Why the answer is right, with the numbers of this run. */
function reasonFor(run: Run, locale: Locale): string {
  const bn = locale === "bn";
  const { config, path } = run;
  const { answer } = judge(run);
  // Four digits, unless that would show a value next to -1, 0 or 1 as if it were exactly that.
  const num = (v: number) => {
    const short = Number(v.toPrecision(4));
    const exact = Number(v.toPrecision(12));
    return formatTick(Number.isInteger(short) && short !== exact ? exact : short, locale);
  };
  const { x0, y0, lr } = config;
  if (answer === "still") {
    return bn
      ? `${start(config, locale)}-এ দুটি আংশিক অন্তরজই শূন্য। ধাপের দৈর্ঘ্য η গুণ গ্রেডিয়েন্ট, তাই প্রতিটি ধাপের দৈর্ঘ্য শূন্য।`
      : `At ${start(config, locale)} both partial derivatives are zero. A step has the length η times the gradient, so every step has length zero.`;
  }
  const always = bn
    ? "এই পৃষ্ঠের বক্রতা সব জায়গায় সমান, তাই কত ধাপই চালান, প্রতি ধাপেই এটি ঘটে।"
    : "The curvature of this surface is the same everywhere, so this holds in every step, however many you run.";
  switch (config.surface) {
    case "quadratic": {
      const fx = num(1 - lr);
      if (y0 === 0) {
        return bn
          ? `y = ০ হলে ∂f/∂y = ২৫y-ও শূন্য, তাই খাড়া দিকটি কোনো ভূমিকা রাখে না। প্রতি ধাপে x গুণ হয় ${fx} দিয়ে। ${always}`
          : `With y = 0, ∂f/∂y = 25y is zero as well, so the steep direction plays no part. Each step multiplies x by ${fx}. ${always}`;
      }
      const other =
        x0 === 0
          ? bn
            ? "x শূন্যই থাকে।"
            : "x stays 0."
          : bn
            ? `x গুণ হয় ${fx} দিয়ে।`
            : `x is multiplied by ${fx}.`;
      const factor = Math.abs(1 - 25 * lr) < 1e-12 ? 0 : 1 - 25 * lr;
      return bn
        ? `১ − ২৫η = ১ − ২৫ · ${formatTick(lr, locale)} = ${num(factor)}, তাই ${LABELS[answer].bn.split(": ")[1]}। ${other} ${always}`
        : `1 − 25η = 1 − 25 · ${formatTick(lr, locale)} = ${num(factor)}, so ${LABELS[answer].en.split(": ")[1]}. ${other} ${always}`;
    }
    case "saddle": {
      if (y0 === 0) {
        return bn
          ? `y = ০ হলে ∂f/∂y = −y-ও শূন্য। x গুণ হয় ${num(1 - lr)} দিয়ে, তাই পথটি x-অক্ষ ধরে স্যাডল বিন্দুর দিকে যায়। সামান্য অশূন্য y₀ থাকলেও সেটি বাড়ত।`
          : `With y = 0, ∂f/∂y = −y is zero as well. x is multiplied by ${num(1 - lr)}, so the path runs along the x axis toward the saddle point. Any y₀ other than 0, however small, would grow.`;
      }
      const other =
        x0 === 0
          ? bn
            ? "x শূন্যই থাকে।"
            : "x stays 0."
          : bn
            ? `x গুণ হয় ${num(1 - lr)} দিয়ে, তাই শুরুতে পথটি স্যাডল বিন্দুর কাছে আসতে পারে, যদিও y বাড়ছে।`
            : `x is multiplied by ${num(1 - lr)}, so at first the path can come closer to the saddle point although y grows.`;
      return bn
        ? `y বরাবর পৃষ্ঠটি নিচের দিকে বাঁকানো, তাই প্রতি ধাপে y গুণ হয় ${num(1 + lr)} দিয়ে। ${other} ${always}`
        : `Along y the surface curves downward, so each step multiplies y by ${num(1 + lr)}. ${other} ${always}`;
    }
    case "two-minima": {
      if (x0 === 0) {
        return bn
          ? "x = ০ হলে ∂f/∂x = x(x² − ১) শূন্য, তাই x নড়ে না। y প্রতি ধাপে ছোট হয়। স্যাডল বিন্দু (০, ০)-এ ক্ষতি ০.২৫, ন্যূনতমে ০।"
          : "At x = 0, ∂f/∂x = x(x² − 1) is zero, so x does not move. y gets smaller in every step. At the saddle point (0, 0) the loss is 0.25, at a minimum it is 0.";
      }
      const m = 1 - lr * (x0 * x0 - 1);
      const size = Math.abs(x0);
      const detail: Partial<Record<StatementId, { en: string; bn: string }>> = {
        "same-side":
          size < 1
            ? {
                en: "Here |x| < 1, so the factor is above 1: x moves away from 0, toward the minimum on its side. Close to 0 this starts slowly.",
                bn: "এখানে |x| < ১, তাই গুণকটি ১-এর বেশি: x শূন্য থেকে সরে নিজের পাশের ন্যূনতমের দিকে যায়। শূন্যের কাছে শুরুটা ধীর।",
              }
            : size === 1
              ? {
                  en: "Here |x| = 1, so ∂f/∂x is zero, x does not move, and only y changes.",
                  bn: "এখানে |x| = ১, তাই ∂f/∂x শূন্য, x নড়ে না, কেবল y বদলায়।",
                }
              : {
                  en: "The factor can only reach 0 for a larger |x|, and |x| never gets larger than at the start, so it stays positive.",
                  bn: "|x| আরও বড় হলেই কেবল গুণকটি ০ হতে পারত, আর |x| কখনো শুরুর চেয়ে বড় হয় না, তাই গুণকটি ধনাত্মকই থাকে।",
                },
        lands: {
          en: "At x = 0, ∂f/∂x is zero, so x stays there. Any other x₀ nearby would miss this point; y₀ plays no part, because x moves independently of y.",
          bn: "x = ০ হলে ∂f/∂x শূন্য, তাই x সেখানেই থাকে। কাছাকাছি অন্য কোনো x₀ এই বিন্দুতে পড়ত না; y₀-এর কোনো ভূমিকা নেই, কারণ x-এর চলন y-এর ওপর নির্ভর করে না।",
        },
        "jump-over": {
          en: "Far from the minima the gradient grows like x³, so the step is longer than the way to x = 0.",
          bn: "ন্যূনতম থেকে দূরে গ্রেডিয়েন্ট x³-এর মতো বাড়ে, তাই ধাপটি x = ০ পর্যন্ত দূরত্বের চেয়ে বড়।",
        },
        "jump-keep": {
          en: "The next step starts at the same distance from 0, so it has the same factor. The smallest change of x₀ would end this; a change of y₀ would not, because x moves independently of y.",
          bn: "পরের ধাপ শূন্য থেকে একই দূরত্বে শুরু হয়, তাই গুণকও একই। x₀-এর সামান্যতম পরিবর্তনেই এটি ভেঙে যেত; y₀ বদলালে যেত না, কারণ x-এর চলন y-এর ওপর নির্ভর করে না।",
        },
        "jump-grow": run.overflow
          ? {
              en: "After each step |x| is larger and the factor lower still, so the steps grew until a number became too large for the computer, and the run stopped there.",
              bn: "প্রতি ধাপের পর |x| আরও বড় এবং গুণক আরও কম হয়, তাই ধাপগুলো বাড়তে বাড়তে একটি সংখ্যা কম্পিউটারের সীমা ছাড়িয়ে যায়, এবং রান সেখানেই থেমেছে।",
            }
          : {
              en: "After each step |x| is larger and the factor lower still. This run ended after its steps; if it went on, a number would at some point become too large for the computer and the run would stop.",
              bn: "প্রতি ধাপের পর |x| আরও বড় এবং গুণক আরও কম হয়। এই রান তার নির্ধারিত ধাপ শেষ করে থেমেছে; আরও চললে একসময় কোনো সংখ্যা কম্পিউটারের সীমা ছাড়িয়ে যেত এবং রান থামত।",
            },
      };
      return bn
        ? `প্রথম ধাপে গুণকটি ১ − η(x₀² − ১) = ${num(m)}। ${detail[answer]?.bn}`
        : `In the first step the factor is 1 − η(x₀² − 1) = ${num(m)}. ${detail[answer]?.en}`;
    }
    case "valley": {
      const seen = floorCrossings(run);
      const count = toLocaleDigits(String(seen.crossings), locale);
      const all = toLocaleDigits(String(seen.to - seen.from + 1), locale);
      const last = path.at(-1) as Run["path"][number];
      const L = steepest("valley", last.x, last.y);
      const zero = toLocaleDigits(String(seen.touches), locale);
      const touched =
        seen.touches === 0
          ? ""
          : bn
            ? ` এবং ${zero}টি বিন্দুতে ∂f/∂y শূন্য ছিল, অর্থাৎ পথটি সেখানে তলদেশের ওপর ছিল`
            : ` and was 0 at ${zero} of their points, where the path was on the floor itself`;
      const did = bn
        ? `এই ${all}টি ধাপের ${count}টিতে ∂f/∂y-এর চিহ্ন বদলেছে${touched}; |∂f/∂y| ছিল ${num(seen.before)}, পরে ${num(seen.after)}।`
        : `∂f/∂y changed its sign in ${count} of these ${all} steps${touched}; |∂f/∂y| was ${num(seen.before)} before them and ${num(seen.after)} after them.`;
      if (run.overflow || !Number.isFinite(lr * L)) {
        return bn
          ? `${did} দেয়ালের বক্রতা x²-এর সাথে বাড়ে। তাই দূরে গিয়ে পড়া ধাপের পরের ধাপ আরও বড় হয়, যতক্ষণ না সংখ্যা সীমা ছাড়ায়।`
          : `${did} The curvature of the walls grows with x², so a step that lands further out is followed by a longer one, until the numbers run out of range.`;
      }
      return bn
        ? `${did} শেষ বিন্দুতে সবচেয়ে বড় দ্বিতীয় অন্তরজ L = ${num(L)}, তাই ηL = ${num(lr * L)}। ন্যূনতমের কাছে ধাপের আড়াআড়ি অংশটি প্রায় ১ − ηL দিয়ে গুণ হয়: ০ ও ১-এর মাঝে হলে এক পাশে থাকে, −১ ও ০-এর মাঝে হলে পার হয়ে ছোট হয়, −১-এর নিচে হলে পার হয়ে বড় হয়। এটি কাছাকাছি হিসাব, এই রানের প্রমাণ নয়: তলদেশের বাঁক আলাদা একটি ধীর সরণ যোগ করে।`
        : `${did} At the last point the largest second derivative is L = ${num(L)}, so ηL = ${num(lr * L)}. Near the minimum, a step multiplies the part across the valley by about 1 − ηL: between 0 and 1 it stays on one side, between −1 and 0 it crosses and shrinks, below −1 it crosses and grows. This is an approximation and not a proof for this run: the bend of the floor adds a slow drift of its own.`;
    }
  }
}

const RETRY: Record<
  GradientDescentConfig["surface"],
  { readonly en: string; readonly bn: string }
> = {
  quadratic: {
    en: "Work out 1 − 25η with your η and check whether y₀ is 0. Then step through the run and watch the sign and the size of y.",
    bn: "আপনার η দিয়ে ১ − ২৫η হিসাব করুন এবং y₀ শূন্য কি না দেখুন। তারপর ধাপে ধাপে y-এর চিহ্ন ও আকার লক্ষ্য করুন।",
  },
  saddle: {
    en: "Look at ∂f/∂x = x and ∂f/∂y = −y: which one pushes away from 0? Then check whether y₀ is exactly 0.",
    bn: "∂f/∂x = x ও ∂f/∂y = −y দেখুন: কোনটি শূন্য থেকে দূরে ঠেলে? তারপর দেখুন y₀ ঠিক শূন্য কি না।",
  },
  "two-minima": {
    en: "Put your x₀ and η into 1 − η(x² − 1). Is the result positive, 0, between −1 and 0, or lower? Compare with x after step 1.",
    bn: "১ − η(x² − ১)-এ আপনার x₀ ও η বসান। ফল কি ধনাত্মক, ০, −১ ও ০-এর মাঝে, নাকি আরও কম? ধাপ ১-এর x-এর সাথে মেলান।",
  },
  valley: {
    en: "Step through the named steps and watch ∂f/∂y in the table of computed values: does its sign change each time, and does its size fall?",
    bn: "উল্লেখ করা ধাপগুলো একে একে দেখুন এবং হিসাবকৃত মানের সারণিতে ∂f/∂y লক্ষ্য করুন: প্রতিবার কি চিহ্ন বদলায়, আকার কি কমে?",
  },
};

export function buildMechanismChallenge(
  snap: CompletedRunSnapshot,
  locale: Locale,
): MechanismChallenge {
  const run = runOf(snap);
  const { answer, shown } = choicesFor(run);
  return {
    prompt: promptFor(run, locale),
    choices: shown.map((id) => ({ id, label: LABELS[id][locale] })),
    correctId: answer,
    correctFeedback: reasonFor(run, locale),
    wrongFeedback: RETRY[snap.config.surface][locale],
  };
}

/** What the steps did to the loss. A fall or rise smaller than rounding is not counted. */
export function lossSteps(series: readonly DataPoint[]) {
  const values = series.map((p) => p.y).filter((y) => typeof y === "number");
  const unit = 1e-12 * Math.max(...values.slice(0, 1).map(Math.abs), 0);
  let rose = 0;
  for (let i = 1; i < values.length; i++) {
    if ((values[i] as number) - (values[i - 1] as number) > unit) rose++;
  }
  return { steps: values.length - 1, rose };
}

/** One sentence of computed facts: where the run ended and how the loss got there. */
export function describeRun(snap: CompletedRunSnapshot, locale: Locale): string {
  const bn = locale === "bn";
  const fmt = (v: number | null) => formatNumber(v, { digits: 4, locale });
  const n = toLocaleDigits(String(snap.finalStep), locale);
  const first = fmt(snap.fullLossSeries[0]?.y ?? null);
  const { rose, steps } = lossSteps(snap.fullLossSeries);
  const r = toLocaleDigits(String(rose), locale);
  const trend =
    snap.evidence.observed === "stationary"
      ? bn
        ? "ক্ষতি বদলায়নি।"
        : "The loss did not change."
      : rose === 0
        ? bn
          ? "কোনো ধাপে ক্ষতি বাড়েনি।"
          : "The loss did not rise in any step."
        : rose === steps
          ? bn
            ? "প্রতি ধাপে ক্ষতি বেড়েছে।"
            : "The loss rose in every step."
          : bn
            ? `${n}টি ধাপের ${r}টিতে ক্ষতি বেড়েছে।`
            : `The loss rose in ${r} of the ${n} steps.`;
  const stop =
    snap.end === "failed"
      ? bn
        ? " পরের ধাপে একটি সংখ্যা সীমা ছাড়িয়ে যায়, তাই রান থেমেছে।"
        : " In the next step a number became too large, so the run stopped."
      : "";
  return bn
    ? `${n} ধাপ পরে অবস্থান (${fmt(snap.finalX)}, ${fmt(snap.finalY)}); ক্ষতি ${first} থেকে ${fmt(snap.finalLoss)}। ${trend}${stop}`
    : `After ${n} ${snap.finalStep === 1 ? "step" : "steps"} the position is (${fmt(snap.finalX)}, ${fmt(snap.finalY)}); the loss went from ${first} to ${fmt(snap.finalLoss)}. ${trend}${stop}`;
}

/** The solution is the same two parts as the panel: what was computed, then why. */
export function buildScopedSolution(snap: CompletedRunSnapshot, locale: Locale): string {
  return `${describeRun(snap, locale)} ${reasonFor(runOf(snap), locale)}`;
}

/** Problems that the runtime and the record reader report, with the Bangla text for each. */
const PROBLEMS: readonly (readonly [RegExp, (m: RegExpMatchArray) => string])[] = [
  [/^appears more than once/, () => "একাধিকবার এসেছে"],
  [/^is a reserved name/, () => "একটি সংরক্ষিত নাম"],
  [/^is not a valid name/, () => "বৈধ নাম নয়"],
  [/^is larger than 1 MB/, () => "১ মেগাবাইটের চেয়ে বড়"],
  [/^is nested too deeply/, () => "অতিরিক্ত গভীর স্তরে সাজানো"],
  [/^is not valid JSON/, () => "বৈধ JSON নয়"],
  [/^has too many fields/, () => "ঘরের সংখ্যা বেশি"],
  [/^(?:is not expected|is not a known field)/, () => "এখানে থাকার কথা নয়"],
  [/^is missing/, () => "নেই"],
  [/^must be one of (.+)/, (m) => `এর একটি হতে হবে: ${m[1]}`],
  [/^must be (?:an object)/, () => "একটি অবজেক্ট হতে হবে"],
  [
    /^must be a (whole )?number(?: from (\S+) to (\S+))?/,
    (m) =>
      `একটি ${m[1] ? "পূর্ণ " : ""}সংখ্যা হতে হবে${m[2] ? `, ${toLocaleDigits(`${m[2]} থেকে ${m[3]}`, "bn")}-এর মধ্যে` : ""}`,
  ],
  [/^must be a finite number/, () => "একটি সসীম সংখ্যা হতে হবে"],
  [/^must be (tf-\S+)/, (m) => `${m[1]} হতে হবে`],
  [/^has (?:an unexpected form|a wrong type)/, () => "ভুল ধরনের মান"],
  [/^version (\S+) of (\S+) is not available here/, (m) => `${m[2]}-এর সংস্করণ ${m[1]} এখানে নেই`],
  [/^(\S+) is not available here/, (m) => `${m[1]} এখানে নেই`],
  [/is not finite/, () => "একটি সংখ্যা কম্পিউটারের সীমা ছাড়িয়ে গেছে, তাই গণনা শেষ সসীম ধাপে থেমেছে"],
  [/^the run reached/, () => "রান নির্ধারিত সীমায় পৌঁছে থেমেছে"],
  [/not start|could not|did not answer|worker/i, () => "গণনা চালু করা যায়নি বা সাড়া দেয়নি"],
];

/**
 * A message of the runtime or the record reader in the language of the page. The path of the field
 * is kept in both languages, because it tells the learner what to correct.
 */
export function localizeRuntimeError(raw: string, locale: Locale): string {
  // "config.lr: lr: must be ..." names the field twice.
  const [, path, rest = raw] = raw.match(/^([\w.]+): (.+)$/s) ?? [];
  const problem = rest.replace(/^\w+: (?=must|is|has)/, "");
  const overflow = /is not finite/.test(problem);
  const field = path === undefined || path === "file" ? "" : path;
  if (locale === "en") {
    if (overflow) {
      return "A number became too large for the computer, so the run stopped at the last finite step.";
    }
    const text = path === undefined ? problem : `${field || "the file"} ${problem}`;
    return `${field ? text : text.charAt(0).toUpperCase() + text.slice(1)}.`;
  }
  for (const [shape, say] of PROBLEMS) {
    const m = problem.match(shape);
    if (!m) continue;
    const text = say(m);
    if (overflow) return `${text}।`;
    return field ? `${field}: ${text}।` : path === "file" ? `ফাইলটি ${text}।` : `${text}।`;
  }
  return field ? `${field}: এই মানটি গ্রহণযোগ্য নয়।` : "এই রেকর্ড বা ইনপুট গ্রহণ করা যায়নি।";
}
