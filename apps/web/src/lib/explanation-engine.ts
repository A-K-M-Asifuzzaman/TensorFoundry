import type { GradientDescentConfig } from "@tensorfoundry/kernels";
import {
  type DataPoint,
  formatNumber,
  type Locale,
  toLocaleDigits,
} from "@tensorfoundry/ui/format";
import type { CompletedRunSnapshot } from "./attempt-machine.ts";

/**
 * Deterministic, evidence-grounded scientific explanation engine (Workstream B & D).
 *
 * Closes M2 (A4), M5 (drawn-prediction slider invariance), C2/R9 (complete Bangla error localization),
 * and eliminates all static rate-only assumptions that ignored x0, y0, near, and undecided behaviour.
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

export interface MechanismChoice {
  readonly id: string;
  readonly label: string;
}

export interface MechanismChallenge {
  readonly prompt: string;
  readonly choices: readonly MechanismChoice[];
  readonly correctId: string;
  /** Feedback body WITHOUT leading "Correct." prefix (prevents doubled "Correct. Correct." notice). */
  readonly correctFeedback: string;
  readonly wrongFeedback: string;
}

/**
 * Computes the EXACT maximum absolute gap between a learner's drawn prediction points and the
 * immutable full computed loss series (M5 + R13). Never depends on playback slider `view.step`.
 */
export function computeMaxDrawnGap(
  drawnSeries: readonly DataPoint[],
  fullLossSeries: readonly DataPoint[],
): DrawnGapResult | null {
  const byStep = new Map<number, number>();
  for (const pt of fullLossSeries) {
    if (typeof pt.y === "number" && Number.isFinite(pt.y)) {
      byStep.set(pt.x, pt.y);
    }
  }
  let worst: DrawnGapResult | null = null;
  for (const p of drawnSeries) {
    if (typeof p.y !== "number" || !Number.isFinite(p.y)) continue;
    const comp = byStep.get(p.x);
    if (comp === undefined) continue;
    const delta = Math.abs(p.y - comp);
    if (worst === null || delta > worst.delta) {
      worst = { step: p.x, delta, predicted: p.y, computed: comp };
    }
  }
  return worst;
}

/**
 * Evaluates the learner's immutable original prediction against the immutable completed run snapshot.
 * Explicitly separates supported, contradicted, insufficient_evidence (undecided), drawn_numeric,
 * ungraded_reflection, unsure, and exploration.
 */
export function evaluatePrediction(
  snap: CompletedRunSnapshot,
  behaviourLabel: string,
  locale: Locale,
): PredictionEvaluation {
  const orig = snap.originalPrediction;
  if (snap.mode === "exploration" || !orig) {
    return {
      kind: "exploration",
      noticeKind: "info",
      text:
        locale === "bn"
          ? "এই রানটি মুক্ত অনুসন্ধান মোডে অনুমান ছাড়াই চালানো হয়েছে।"
          : "This run was executed in Exploration mode without a pre-run prediction.",
    };
  }
  if (orig.unknown) {
    return {
      kind: "unsure",
      noticeKind: "info",
      text:
        locale === "bn"
          ? "চালানোর আগে আপনি ‘এখনো নিশ্চিত নই’ নির্বাচন করেছেন—এটি সৎ বৈজ্ঞানিক চর্চা। এখন নিচের হিসাবকৃত প্রমাণ দেখে মূল কারণটি শনাক্ত করুন।"
          : "You recorded “I don't know yet” before running—honest scientific practice. Inspect the computed evidence below and identify the underlying mechanism.",
    };
  }
  if (orig.mode === "choose") {
    // M2 FIX: If the kernel reports `undecided` (e.g. only 5 or 10 steps were run),
    // NEVER call a learner's prediction "differs"! Report insufficient_evidence honestly.
    if (snap.behaviour === "undecided") {
      return {
        kind: "insufficient_evidence",
        noticeKind: "info",
        text:
          locale === "bn"
            ? `এই রানে (${toLocaleDigits(String(snap.finalStep), "bn")} ধাপ) দীর্ঘমেয়াদি আচরণ নির্ণয়ের জন্য পর্যাপ্ত ধাপ নেই (“${behaviourLabel}”)। আপনার অনুমান (“${orig.summary}”) যাচাই করতে আরও বেশি ধাপ (যেমন ২০+ ধাপ) চালান।`
            : `Not enough steps (${snap.finalStep}) were observed to classify long-term behaviour (“${behaviourLabel}”). Your prediction (“${orig.summary}”) cannot be confirmed or refuted yet—try running more steps (e.g., 20+).`,
      };
    }
    const agreed = orig.choiceId === snap.behaviour;
    if (agreed) {
      return {
        kind: "supported",
        noticeKind: "success",
        text:
          locale === "bn"
            ? `আপনার মূল অনুমান হিসাবকৃত প্রমাণের সাথে মিলেছে: ${behaviourLabel}।`
            : `Your original prediction matched the computed outcome: ${behaviourLabel}.`,
      };
    }
    return {
      kind: "contradicted",
      noticeKind: "warning",
      text:
        locale === "bn"
          ? `আপনার মূল অনুমান (“${orig.summary}”) হিসাবকৃত প্রমাণের (“${behaviourLabel}”) সাথে অমিল—কোন বক্রতা বা স্থিতিশীলতার কারণে এমন হলো তা নিচে ব্যাখ্যা করুন।`
          : `Your original prediction (“${orig.summary}”) differs from the computed evidence (“${behaviourLabel}”). Use the mechanism question below to diagnose why.`,
    };
  }
  if (orig.mode === "draw") {
    const worst = orig.drawnSeries
      ? computeMaxDrawnGap(orig.drawnSeries, snap.fullLossSeries)
      : null;
    return {
      kind: "drawn_numeric",
      noticeKind: "info",
      drawnGap: worst,
      text: worst
        ? locale === "bn"
          ? `আঁকা অনুমান ও সম্পূর্ণ হিসাবকৃত ক্ষতির মধ্যে সর্বোচ্চ পার্থক্য ছিল ধাপ ${toLocaleDigits(String(worst.step), "bn")}-এ: Δ = ${formatNumber(worst.delta, { digits: 4, locale: "bn" })} (অনুমান ${formatNumber(worst.predicted, { digits: 2, locale: "bn" })} বনাম হিসাবকৃত ${formatNumber(worst.computed, { digits: 4, locale: "bn" })})।`
          : `Largest gap between your drawn curve and the completed computed loss was at step ${worst.step}: Δ = ${formatNumber(worst.delta, { digits: 4, locale })} (drawn ${formatNumber(worst.predicted, { digits: 2, locale })} vs. computed ${formatNumber(worst.computed, { digits: 4, locale })}).`
        : locale === "bn"
          ? "আঁকা অনুমানের সাথে হিসাবকৃত ক্ষতির বক্ররেখা পাশাপাশি দেখানো হয়েছে।"
          : "Your drawn prediction is plotted beside the computed loss curve for comparison.",
    };
  }
  // Typed prediction: never invent semantic grading (A4)
  return {
    kind: "ungraded_reflection",
    noticeKind: "info",
    text:
      locale === "bn"
        ? `আপনার লিখিত অনুমান (“${orig.summary}”) হুবহু সংরক্ষিত আছে (মুক্ত-লেখা স্বয়ংক্রিয়ভাবে নম্বর পায় না)। হিসাবকৃত ফলাফলের সাথে এটি মিলিয়ে নিচের কারণটি বেছে নিন।`
        : `Your written prediction (“${orig.summary}”) is preserved verbatim (free text is not auto-graded). Compare your reasoning with the computed evidence and select the mechanism below.`,
  };
}

/**
 * Deterministic, evidence-grounded mechanism challenge derived from BOTH config (`surface`, `x0`, `y0`, `lr`)
 * AND observed outcome (`behaviour`, `near`, `finalStep`, `finalLoss`, `end`).
 *
 * Closes every M2 false-"Correct" case:
 * - Quadratic `y0 === 0` at `η = 0.07` or `0.09` -> shallow x-axis contraction (`λx = 1`), NEVER claims y flips/grows!
 * - Quadratic `ηL === 1` (`η = 0.04`) vs `ηL === 2` (`η = 0.08`) -> exact distinct classification (kills R3 & R4).
 * - Two minima `x0 === 0` -> descends along ridge into the SADDLE `(0, 0)` (loss `0.25`), NEVER minimum basin!
 * - Valley `η = 0.041` (`undecided`) -> explicitly explains undecided near/above `2/L ≈ 0.0394`, NEVER claims safely within bound!
 * - Saddle `y0 === 0` vs `y0 !== 0` -> exact stable-manifold vs unstable-manifold mechanism (kills R10).
 */
export function buildMechanismChallenge(
  snap: CompletedRunSnapshot,
  locale: Locale,
): MechanismChallenge {
  const { config, behaviour, near, finalStep, end } = snap;
  const bn = locale === "bn";
  const fmt = (n: number, d = 3) => formatNumber(n, { digits: d, locale });
  const fmtLr = toLocaleDigits(String(config.lr), locale);
  const fmtX0 = formatNumber(config.x0, { digits: 2, locale });
  const fmtY0 = formatNumber(config.y0, { digits: 2, locale });

  if (config.surface === "quadratic") {
    const etaL = 25 * config.lr;
    const multY = 1 - etaL;
    const multX = 1 - config.lr;
    const isStationary = behaviour === "stationary" || (config.x0 === 0 && config.y0 === 0);
    const yInactive = !isStationary && config.y0 === 0;
    const isUndecided = !isStationary && !yInactive && behaviour === "undecided";
    const isSmoothY = !isStationary && !yInactive && !isUndecided && etaL < 1;
    const isOneStepY = !isStationary && !yInactive && !isUndecided && Math.abs(etaL - 1) < 1e-12;
    const isAltShrink = !isStationary && !yInactive && !isUndecided && etaL > 1 && etaL < 2;
    const isCycle = !isStationary && !yInactive && !isUndecided && Math.abs(etaL - 2) < 1e-12;
    const isGrow = !isStationary && !yInactive && !isUndecided && etaL > 2;

    const correctId = isStationary
      ? "stationary"
      : yInactive
        ? "y-inactive"
        : isUndecided
          ? "undecided"
          : isSmoothY
            ? "smooth"
            : isOneStepY
              ? "one-step"
              : isAltShrink
                ? "alt-shrink"
                : isCycle
                  ? "cycle"
                  : "grow";

    const choices: MechanismChoice[] = bn
      ? [
          {
            id: "y-inactive",
            label:
              "y₀ = ০ হওয়ায় খাড়া অক্ষের গ্রেডিয়েন্ট ∂f/∂y = ০ থাকে; কেবল অগভীর x-অক্ষ (λₓ = ১) মসৃণভাবে (১ − η) গুণে সংকুচিত হয়",
          },
          {
            id: "smooth",
            label: "০ < ηL < ১, তাই (১ − ηL) > ০ এবং চিহ্ন না উল্টিয়েই y-অক্ষ সংকুচিত হয়",
          },
          {
            id: "one-step",
            label:
              "ηL = ১, তাই (১ − ηL) = ০ হওয়ায় এক ধাপেই y শূন্যে নেমে আসে এবং তারপর x মসৃণভাবে সংকুচিত হয়",
          },
          {
            id: "alt-shrink",
            label: "১ < ηL < ২, তাই (১ − ηL) ঋণাত্মক কিন্তু পরমমান ১-এর কম (চিহ্ন বদলে সংকোচন)",
          },
          {
            id: "cycle",
            label: "ηL = ২, তাই (১ − ηL) = −১ হওয়ায় y সমান বিস্তারে চিহ্ন বদলে চক্রে দুলতে থাকে",
          },
          {
            id: "grow",
            label: "ηL > ২, তাই |১ − ηL| > ১ হওয়ায় প্রতিটি ধাপে y-এর দোলন আরও বড় হয়ে বিচ্যুত হয়",
          },
          {
            id: "stationary",
            label: "শুরুর বিন্দুতে গ্রেডিয়েন্ট ঠিক শূন্য, তাই কোনো অবস্থান পরিবর্তন ঘটেনি",
          },
        ]
      : [
          {
            id: "y-inactive",
            label:
              "Because y₀ = 0, ∂f/∂y stays 0 on every step; only the shallow x-axis (λₓ = 1) contracts smoothly by (1 − η)",
          },
          {
            id: "smooth",
            label: "0 < ηL < 1, so (1 − ηL) > 0 contracts y smoothly without flipping its sign",
          },
          {
            id: "one-step",
            label: "ηL = 1, so (1 − ηL) = 0 eliminates y in one step while x contracts smoothly",
          },
          {
            id: "alt-shrink",
            label:
              "1 < ηL < 2, so (1 − ηL) is negative with magnitude below 1 (alternating contraction)",
          },
          {
            id: "cycle",
            label: "ηL = 2, so (1 − ηL) = −1 alternates y with constant amplitude (undamped cycle)",
          },
          {
            id: "grow",
            label: "ηL > 2, so |1 − ηL| > 1 amplifies the alternating error along y on every step",
          },
          {
            id: "stationary",
            label: "The gradient is exactly zero at the starting point, so every update is zero",
          },
        ];

    if (isUndecided) {
      choices.push({
        id: "undecided",
        label: bn
          ? `এই রানে কেবল ${toLocaleDigits(String(finalStep), "bn")}টি ধাপ চলায় পর্যবেক্ষিত প্রমাণ এখনো অমীমাংসিত (দীর্ঘমেয়াদি শ্রেণিবিন্যাসের জন্য আরও ধাপ প্রয়োজন)`
          : `Only ${finalStep} steps were observed, so empirical long-term classification is undecided (run more steps to confirm the analytic multiplier 1 − ηL = ${fmt(multY)})`,
      });
    }

    // Present 4 focused choices always containing the exact true mechanism + 3 scientifically distinct distractors
    const pickIds = (() => {
      if (isUndecided) return ["smooth", "alt-shrink", "grow", "undecided"];
      if (yInactive) return ["y-inactive", "alt-shrink", "grow", "stationary"];
      if (isOneStepY) return ["smooth", "one-step", "alt-shrink", "cycle"];
      if (isCycle) return ["one-step", "alt-shrink", "cycle", "grow"];
      if (isGrow) return ["smooth", "alt-shrink", "cycle", "grow"];
      if (isStationary) return ["smooth", "alt-shrink", "grow", "stationary"];
      return ["smooth", "one-step", "alt-shrink", "grow"];
    })();
    const filtered = choices.filter((c) => pickIds.includes(c.id));

    const correctFeedback = bn
      ? isStationary
        ? "শুরুর বিন্দু (০, ০)-এ ∇f = (০, ০), তাই প্রতিটি আপডেট শূন্য থাকে।"
        : yInactive
          ? `এখানে y₀ = ০ হওয়ায় প্রতিটি ধাপে ∂f/∂y = ০ থাকে, তাই খাড়া বক্রতা L = ২৫ সক্রিয় হয় না। কেবল x-অক্ষ প্রতিটি ধাপে (১ − η) = ${fmt(multX)} গুণে মসৃণভাবে সংকুচিত হয়।`
          : isUndecided
            ? `এখানে ${toLocaleDigits(String(finalStep), "bn")}টি ধাপ দীর্ঘমেয়াদি আচরণ নিশ্চিত করার জন্য যথেষ্ট নয়; যদিও তাত্ত্বিক গুণক ১ − ηL = ${fmt(multY)}, আরও ধাপ চালালে আচরণটি স্পষ্টভাবে পর্যবেক্ষণ করা যাবে।`
            : isOneStepY
              ? `এখানে ηL = ${fmt(etaL)} = ১ হওয়ায় গুণক ১ − ηL = ০; ফলে প্রথম ধাপেই y ঠিক শূন্যে পৌঁছায় এবং x প্রতিটি ধাপে ${fmt(multX)} গুণে সংকুচিত হয়।`
              : isSmoothY
                ? `এখানে ηL = ${fmt(etaL)} < ১ হওয়ায় গুণক ১ − ηL = ${fmt(multY)} > ০; তাই চিহ্ন না উল্টিয়েই y সংকুচিত হয়।`
                : isAltShrink
                  ? `এখানে ηL = ${fmt(etaL)} строго ১ ও ২-এর মাঝে হওয়ায় গুণক ${fmt(multY)} প্রতিটি ধাপে y-এর চিহ্ন উল্টায় কিন্তু মান ছোট করে।`.replace(
                      "строго ",
                      "",
                    )
                  : isCycle
                    ? `এখানে ηL = ${fmt(etaL)} = ২ হওয়ায় গুণক ১ − ηL = −১; ফলে y সমান বিস্তারে চিহ্ন বদলে দুলতে থাকে।`
                    : `এখানে ηL = ${fmt(etaL)} > ২ হওয়ায় গুণক ${fmt(multY)}-এর পরমমান ১-এর বেশি, তাই y-অক্ষে ত্রুটি প্রতিটি ধাপে বড় হতে থাকে।`
      : isStationary
        ? "At (0, 0) the gradient is identically (0, 0), so every update is zero."
        : yInactive
          ? `Because y₀ = 0, ∂f/∂y = 25y remains 0 on every step, so the steep curvature L = 25 is never excited. Only the shallow x-axis contracts by (1 − η) = ${fmt(multX)} per step.`
          : isUndecided
            ? `With only ${finalStep} observed steps, the trajectory is still undecided empirically; although the quadratic multiplier along y is 1 − ηL = ${fmt(multY)}, running more steps is needed to verify long-term behaviour.`
            : isOneStepY
              ? `Here ηL = ${fmt(etaL)} = 1 gives multiplier 1 − ηL = 0, eliminating y in a single step while x contracts smoothly by ${fmt(multX)}.`
              : isSmoothY
                ? `Here 0 < ηL = ${fmt(etaL)} < 1 gives positive multiplier 1 − ηL = ${fmt(multY)}, contracting y smoothly without sign flips.`
                : isAltShrink
                  ? `Here 1 < ηL = ${fmt(etaL)} < 2 gives multiplier ${fmt(multY)}, flipping the sign of y every step while shrinking its magnitude.`
                  : isCycle
                    ? `Here ηL = ${fmt(etaL)} = 2 gives multiplier 1 − ηL = −1, causing y to alternate sign with constant amplitude.`
                    : `Here ηL = ${fmt(etaL)} > 2 gives multiplier ${fmt(multY)} with |1 − ηL| > 1, so alternating errors along y grow on every step.`;

    const wrongFeedback = bn
      ? `আবার দেখুন: শুরু ছিল (${fmtX0}, ${fmtY0}), η = ${fmtLr} এবং পর্যবেক্ষিত ধাপ ${toLocaleDigits(String(finalStep), "bn")}। y₀ = ০ কি না এবং ηL = ${fmt(etaL)} কোন সীমায় পড়ে তা যাচাই করুন।`
      : `Re-check the start point (${fmtX0}, ${fmtY0}), η = ${fmtLr}, and the observed outcome after ${finalStep} steps: check whether y₀ = 0 and where ηL = ${fmt(etaL)} lies relative to 1 and 2.`;

    return {
      prompt: bn
        ? `দ্বিঘাত বাটিতে (শুরু (${fmtX0}, ${fmtY0}), L = ২৫, η = ${fmtLr}) পর্যবেক্ষিত গতিপথের সঠিক গাণিতিক ব্যাখ্যা কোনটি?`
        : `On the quadratic bowl (start (${fmtX0}, ${fmtY0}), steep curvature L = 25, η = ${fmtLr}), which mechanism explains the observed trajectory?`,
      choices: filtered,
      correctId,
      correctFeedback,
      wrongFeedback,
    };
  }

  if (config.surface === "saddle") {
    const isStationary = behaviour === "stationary" || (config.x0 === 0 && config.y0 === 0);
    const stableRidge = !isStationary && config.y0 === 0;
    const correctId = isStationary ? "stationary" : stableRidge ? "ridge-in" : "escape-y";
    return {
      prompt: bn
        ? `স্যাডল পৃষ্ঠে f(x, y) = (x² − y²)/২ (শুরু (${fmtX0}, ${fmtY0}), η = ${fmtLr}) কেন এই গতিপথ তৈরি হয়েছে?`
        : `On the saddle surface f(x, y) = (x² − y²)/2 (start (${fmtX0}, ${fmtY0}), η = ${fmtLr}), why did this trajectory occur?`,
      choices: bn
        ? [
            {
              id: "escape-y",
              label:
                "y-অক্ষে ঋণাত্মক বক্রতা থাকায় −η·∂f/∂y = +ηy হয়; ফলে প্রতিটি ধাপে y (১ + η) > ১ গুণে বেড়ে স্যাডল থেকে দূরে সরে যায়",
            },
            {
              id: "ridge-in",
              label:
                "y₀ = ০ হওয়ায় ∂f/∂y সবসময় ০ থাকে এবং x ধনাত্মক বক্রতা বরাবর (১ − η) গুণে স্যাডলের দিকে নামে",
            },
            {
              id: "stationary",
              label: "শুরুর বিন্দু (০, ০)-এ গ্রেডিয়েন্ট ঠিক শূন্য, তাই কোনো নড়াচড়া ঘটেনি",
            },
            {
              id: "both-shrink",
              label: "x এবং y উভয় অক্ষই ধনাত্মক বক্রতার কারণে (০, ০)-এর দিকে সংকুচিত হয়",
            },
          ]
        : [
            {
              id: "escape-y",
              label:
                "Negative curvature along y makes −η·∂f/∂y = +ηy, multiplying non-zero y by (1 + η) > 1 away from the saddle",
            },
            {
              id: "ridge-in",
              label:
                "With y₀ = 0, ∂f/∂y stays 0 identically while x contracts along the stable axis by (1 − η) into the saddle",
            },
            {
              id: "stationary",
              label: "Starting at (0, 0) gives zero gradient, so gradient descent stays stationary",
            },
            {
              id: "both-shrink",
              label: "Both x and y have positive curvature and contract smoothly toward (0, 0)",
            },
          ],
      correctId,
      correctFeedback: bn
        ? isStationary
          ? "(০, ০) বিন্দুতে ∇f = (০, ০), তাই কোনো ধাপ তৈরি হয় না।"
          : stableRidge
            ? "y₀ = ০ হওয়ায় ∂f/∂y = ০ থাকে এবং x প্রতিটি ধাপে (১ − η) গুণে স্যাডলের দিকে নামে।"
            : "y-অক্ষে ঋণাত্মক বক্রতার কারণে প্রতিটি ধাপে y (১ + η) গুণে বাড়ে এবং x সংকুচিত হলেও গতিপথ স্যাডল থেকে সরে যায়।"
        : isStationary
          ? "At (0, 0) the gradient is (0, 0), so no update occurs."
          : stableRidge
            ? "Because y₀ = 0, ∂f/∂y stays 0 and x descends along the stable manifold into the saddle."
            : "Negative curvature along y multiplies any non-zero y by (1 + η) > 1, escaping the saddle even as x contracts.",
      wrongFeedback: bn
        ? "∂f/∂x = x এবং ∂f/∂y = −y-এর চিহ্ন ও শুরুর মান y₀ পুনরায় যাচাই করুন।"
        : "Check the signs of ∂f/∂x = x and ∂f/∂y = −y together with your starting coordinate y₀.",
    };
  }

  if (config.surface === "two-minima") {
    const isStationary = behaviour === "stationary";
    const onSaddleRidge = !isStationary && (config.x0 === 0 || near === "saddle");
    const isDiverge =
      !isStationary && !onSaddleRidge && (behaviour === "grows" || end === "failed");
    const isUndecided = !isStationary && !onSaddleRidge && !isDiverge && behaviour === "undecided";
    const correctId = isStationary
      ? "tm-stationary"
      : onSaddleRidge
        ? "tm-saddle-ridge"
        : isDiverge
          ? "tm-diverge"
          : isUndecided
            ? "tm-undecided"
            : "tm-basin";

    return {
      prompt: bn
        ? `দুই ন্যূনতম পৃষ্ঠে (শুরু (${fmtX0}, ${fmtY0}), η = ${fmtLr}) পর্যবেক্ষিত গতিপথের সঠিক ব্যাখ্যা কোনটি?`
        : `On the two-minima surface (start (${fmtX0}, ${fmtY0}), η = ${fmtLr}), which explanation matches the observed trajectory?`,
      choices: bn
        ? [
            {
              id: "tm-saddle-ridge",
              label:
                "x₀ = ০-এ ∂f/∂x = x(x² − ১) = ০ থাকায় x শূন্যেই স্থির থাকে এবং y নেমে এসে স্যাডল বিন্দু (০, ০)-এ (ক্ষতি ০.২৫) থামে—কোনো ন্যূনতম অববাহিকায় নয়",
            },
            {
              id: "tm-basin",
              label:
                "ঘন গ্রেডিয়েন্ট ∂f/∂x = x(x² − ১) সীমিত ধাপে x = ±১ ন্যূনতম অববাহিকার দিকে নামতে সাহায্য করেছে",
            },
            {
              id: "tm-diverge",
              label: "ঘন গ্রেডিয়েন্ট x(x² − ১) বড় মানের জন্য দ্রুত বেড়ে স্থিতিশীলতার সীমা ছাড়িয়ে বিচ্যুত হয়েছে",
            },
            {
              id: isUndecided ? "tm-undecided" : "tm-stationary",
              label: isUndecided
                ? "পর্যবেক্ষিত ধাপগুলো এখনো কোনো অববাহিকায় স্থির হয়েছে কি না তা নির্ণয়ের জন্য পর্যাপ্ত নয় (অমীমাংসিত)"
                : "শুরুর বিন্দুতে উভয় আংশিক অন্তরজ ঠিক শূন্য হওয়ায় কোনো নড়াচড়া ঘটেনি",
            },
          ]
        : [
            {
              id: "tm-saddle-ridge",
              label:
                "At x₀ = 0, ∂f/∂x = x(x² − 1) stays 0 identically while y contracts into the saddle point (0, 0) at loss 0.25—not a minimum basin",
            },
            {
              id: "tm-basin",
              label:
                "With bounded updates off the x = 0 ridge, the trajectory descended into a local minimum basin near (±1, 0)",
            },
            {
              id: "tm-diverge",
              label:
                "The cubic gradient x(x² − 1) grew rapidly and exceeded local stability, causing divergence or overflow",
            },
            {
              id: isUndecided ? "tm-undecided" : "tm-stationary",
              label: isUndecided
                ? "The observed steps are still undecided and not enough to claim convergence to a minimum"
                : "Both partial derivatives vanish at the exact starting point, so every update is zero",
            },
          ],
      correctId,
      correctFeedback: bn
        ? isStationary
          ? "শুরুর বিন্দুতে উভয় আংশিক অন্তরজ ঠিক শূন্য হওয়ায় কোনো আপডেট হয়নি।"
          : onSaddleRidge
            ? "x₀ = ০ হওয়ায় ∂f/∂x = ০ থাকে; ফলে গতিপথ কখনো x = ±১ ন্যূনতম বিন্দুতে না গিয়ে স্যাডল বিন্দু (০, ০)-এ (ক্ষতি ০.২৫) নামে।"
            : isDiverge
              ? "বড় x বা বড় η-এর জন্য ঘন গ্রেডিয়েন্ট x(x² − ১) দ্রুত বেড়ে স্থিতিশীলতার সীমা ছাড়িয়ে যায়।"
              : isUndecided
                ? "পর্যবেক্ষিত ধাপগুলো এখনো দীর্ঘমেয়াদি স্থিতিশীলতা নিশ্চিত করেনি; আরও ধাপ চালিয়ে যাচাই করুন।"
                : "x = ০ রেখার বাইরে থেকে সীমিত ধাপে গতিপথটি একটি স্থানীয় ন্যূনতম অববাহিকার (±১, ০) দিকে নেমেছে।"
        : isStationary
          ? "Both partial derivatives vanish at that exact critical point."
          : onSaddleRidge
            ? "Because x₀ = 0, ∂f/∂x = x(x² − 1) stays 0 identically; y shrinks toward 0, landing on the saddle point (0, 0) at loss 0.25 rather than a minimum."
            : isDiverge
              ? "The cubic gradient x(x² − 1) grows sharply at large |x| or large η and diverges."
              : isUndecided
                ? "The observed steps are undecided; run more steps before claiming it has settled into a basin."
                : "Starting off the x = 0 ridge with bounded updates, the trajectory progressed into a local minimum basin near (±1, 0).",
      wrongFeedback: bn
        ? "শুরুর বিন্দু x₀ = ০ কি না, শেষ বিন্দুটি স্যাডল না ন্যূনতম, এবং ক্ষতি কমেছে না বেড়েছে তা মিলিয়ে দেখুন।"
        : "Check whether x₀ = 0, whether the final state is near the saddle (0, 0) or a minimum (±1, 0), and whether loss shrank or grew.",
    };
  }

  // Narrow curved valley: f(x, y) = (1 - x)^2 + 10(y - x^2)^2 (local 2/L ≈ 0.0394 at (1, 1))
  const isStationary = behaviour === "stationary";
  const isDiverge = !isStationary && (behaviour === "grows" || end === "failed");
  const isUndecided = !isStationary && !isDiverge && behaviour === "undecided";
  const isOsc = !isStationary && !isDiverge && !isUndecided && behaviour === "oscillates-shrinks";
  const correctId = isStationary
    ? "val-stationary"
    : isDiverge
      ? "val-diverge"
      : isUndecided
        ? "val-undecided"
        : isOsc
          ? "val-osc"
          : "val-smooth";

  return {
    prompt: bn
      ? `সরু বাঁকা উপত্যকায় (শুরু (${fmtX0}, ${fmtY0}), η = ${fmtLr}; (১, ১)-এ স্থানীয় ২/L ≈ ০.০৩৯৪) পর্যবেক্ষিত আচরণের সঠিক ব্যাখ্যা কোনটি?`
      : `In the narrow curved valley (start (${fmtX0}, ${fmtY0}), η = ${fmtLr}; local 2/L ≈ 0.0394 at (1, 1)), which explanation matches the observed run?`,
    choices: bn
      ? [
          {
            id: "val-smooth",
            label:
              "ছোট লার্নিং রেটে খাড়া প্রাচীরের বক্রতার নিচে থাকায় বারবার চিহ্ন না উল্টিয়েই ধাপগুলো উপত্যকা বরাবর সংকুচিত হয়েছে",
          },
          {
            id: "val-osc",
            label:
              "y = x² খাড়া প্রাচীরের বক্রতা (২/L ≈ ০.০৩৯৪) বড় হওয়ায় ধাপগুলো প্রাচীরের দুই পাশে চিহ্ন বদলে দুলতে দুলতে ছোট হয়েছে",
          },
          {
            id: "val-undecided",
            label:
              "পর্যবেক্ষিত ধাপগুলো এখনো দীর্ঘমেয়াদি স্থিতিশীলতা নির্ণয় করেনি (অমীমাংসিত); স্থানীয় সীমা ২/L ≈ ০.০৩৯৪-এর কাছে বা ওপরে থাকায় একে নিরাপদ বলা যায় না",
          },
          {
            id: isStationary ? "val-stationary" : "val-diverge",
            label: isStationary
              ? "শুরুর বিন্দু (১, ১)-এ গ্রেডিয়েন্ট ঠিক শূন্য হওয়ায় কোনো পরিবর্তন ঘটেনি"
              : "অরৈখিক খাড়া বক্রতা স্থানীয় স্থিতিশীলতার সীমা ছাড়িয়ে যাওয়ায় ক্ষতি বা গ্রেডিয়েন্ট বেড়ে বিচ্যুত হয়েছে",
          },
        ]
      : [
          {
            id: "val-smooth",
            label:
              "With a small learning rate well below the wall curvature limit, steps shrank smoothly along the valley without repeated sign flips",
          },
          {
            id: "val-osc",
            label:
              "Steep parabolic walls (local 2/L ≈ 0.0394 at (1, 1)) caused alternating sign flips across the trough while step size shrank",
          },
          {
            id: "val-undecided",
            label:
              "Observed steps are undecided (not yet settled); near or above the local curvature bound 2/L ≈ 0.0394, the run cannot be claimed safely within stability limits",
          },
          {
            id: isStationary ? "val-stationary" : "val-diverge",
            label: isStationary
              ? "The gradient vanishes identically at (1, 1), so no update occurred"
              : "Strong nonlinear wall curvature exceeded local stability limits, causing loss or gradient to grow or overflow",
          },
        ],
    correctId,
    correctFeedback: bn
      ? isStationary
        ? "(১, ১) ন্যূনতম বিন্দুতে ∇f = (০, ০) হওয়ায় কোনো ধাপ হয়নি।"
        : isDiverge
          ? "খাড়া প্রাচীরের অরৈখিক বক্রতা স্থানীয় স্থিতিশীলতার সীমা ছাড়িয়ে যাওয়ায় গতিপথ বিচ্যুত হয়েছে।"
          : isUndecided
            ? "পর্যবেক্ষিত ধাপগুলো অমীমাংসিত; (১, ১)-এর কাছে ২/L ≈ ০.০৩৯৪ হওয়ায় η = " +
              fmtLr +
              "-কে নিরাপদভাবে সীমার ভেতরে বলা যায় না।"
            : isOsc
              ? "খাড়া প্রাচীর বরাবর বড় বক্রতার কারণে ধাপগুলো দুই পাশে চিহ্ন বদলে দুলতে দুলতে (১, ১)-এর দিকে এগিয়েছে।"
              : "ছোট η-তে প্রতিটি ধাপ স্থানীয় প্রাচীরের বক্রতার অনেক নিচে থাকায় চিহ্ন না উল্টিয়েই উপত্যকা বরাবর কমেছে।"
      : isStationary
        ? "At (1, 1) the gradient is identically zero, so no step occurred."
        : isDiverge
          ? "Steep nonlinear wall curvature exceeded the local stability bound, causing divergence."
          : isUndecided
            ? `Observed steps remain undecided; because the local stability bound near (1, 1) is 2/L ≈ 0.0394, η = ${config.lr} cannot be claimed safely within that bound.`
            : isOsc
              ? "Large transverse wall curvature caused alternating sign flips across the parabolic trough while shrinking toward (1, 1)."
              : "With small η well below the local wall curvature bound, steps contracted along the valley without repeated sign flips.",
    wrongFeedback: bn
      ? "পর্যবেক্ষিত আচরণ (সংকোচন, দোলন, অমীমাংসিত, নাকি বৃদ্ধি) এবং স্থানীয় সীমা ২/L ≈ ০.০৩৯৪ পুনরায় মিলিয়ে দেখুন।"
      : "Compare the observed behaviour (shrinking, oscillating, undecided, or growing) against the local valley bound 2/L ≈ 0.0394.",
  };
}

/**
 * Run-scoped scientific solution strictly derived from the active completed snapshot (A2, M2, R12).
 * Never mentions untested learning rates and never makes false y-axis claims when y0 === 0.
 */
export function buildScopedSolution(
  snap: CompletedRunSnapshot,
  behaviourLabel: string,
  locale: Locale,
): string {
  const { config, finalStep, finalX, finalY, finalLoss, near } = snap;
  const bn = locale === "bn";
  const fmt = (n: number | null, d = 4) => formatNumber(n, { digits: d, locale });
  const fmtStep = toLocaleDigits(String(finalStep), locale);
  const fmtLr = toLocaleDigits(String(config.lr), locale);
  const fmtX0 = formatNumber(config.x0, { digits: 2, locale });
  const fmtY0 = formatNumber(config.y0, { digits: 2, locale });

  if (config.surface === "quadratic") {
    const factorX = 1 - config.lr;
    const factorY = 1 - 25 * config.lr;
    if (config.y0 === 0 && config.x0 !== 0) {
      return bn
        ? `এই রানে ((${fmtX0}, ${fmtY0}) থেকে η = ${fmtLr}-এ ${fmtStep} ধাপ) y₀ = ০ হওয়ায় প্রতিটি ধাপে ∂f/∂y = ০ থাকে এবং y ঠিক ০-ই থাকে; কেবল x প্রতিটি ধাপে ${fmt(factorX)} গুণে সংকুচিত হয়। শেষ অবস্থান: (${fmt(finalX)}, ${fmt(finalY)}), ক্ষতি ${fmt(finalLoss)}।`
        : `In this run (${finalStep} steps from (${config.x0}, 0) at η = ${config.lr}), y₀ = 0 keeps ∂f/∂y = 0 so y remains 0 throughout; only x contracts by ${fmt(factorX)} per step. Final state: (${fmt(finalX)}, ${fmt(finalY)}), loss ${fmt(finalLoss)}.`;
    }
    const regimeEn =
      25 * config.lr < 1
        ? "Because 0 < 25η < 1, both x and y contract without flipping sign."
        : Math.abs(25 * config.lr - 1) < 1e-12
          ? "Because 25η = 1 (1 − 25η = 0), y drops to 0 in one step while x contracts smoothly."
          : 25 * config.lr < 2
            ? "Because 1 < 25η < 2 (−1 < 1 − 25η < 0), y flips sign every step while its magnitude shrinks."
            : Math.abs(25 * config.lr - 2) < 1e-12
              ? "Because 25η = 2 (1 − 25η = −1), y alternates sign with constant amplitude."
              : "Because 25η > 2 (|1 − 25η| > 1), y flips sign and grows in magnitude on every step.";
    const regimeBn =
      25 * config.lr < 1
        ? "যেহেতু ০ < ২৫η < ১, তাই চিহ্ন না উল্টিয়েই x ও y উভয়ই সংকুচিত হয়।"
        : Math.abs(25 * config.lr - 1) < 1e-12
          ? "যেহেতু ২৫η = ১ (১ − ২৫η = ০), তাই প্রথম ধাপেই y শূন্যে নেমে আসে এবং x মসৃণভাবে সংকুচিত হয়।"
          : 25 * config.lr < 2
            ? "যেহেতু ১ < ২৫η < ২ (−১ < ১ − ২৫η < ০), তাই প্রতিটি ধাপে y-এর চিহ্ন উল্টায় কিন্তু মান ছোট হয়।"
            : Math.abs(25 * config.lr - 2) < 1e-12
              ? "যেহেতু ২৫η = ২ (১ − ২৫η = −১), তাই y সমান বিস্তারে দুই পাশে দুলতে থাকে।"
              : "যেহেতু ২৫η > ২ (|১ − ২৫η| > ১), তাই প্রতিটি ধাপে y-এর চিহ্ন উল্টে মান আরও বড় হতে থাকে।";
    return bn
      ? `এই রানে ((${fmtX0}, ${fmtY0}) থেকে η = ${fmtLr}-এ ${fmtStep} ধাপ) প্রতিটি ধাপে x গুণ হয় ${fmt(factorX)} দিয়ে এবং y গুণ হয় ${fmt(factorY)} দিয়ে। ${regimeBn} শেষ অবস্থান: (${fmt(finalX)}, ${fmt(finalY)}), ক্ষতি ${fmt(finalLoss)}।`
      : `In this run (${finalStep} steps from (${config.x0}, ${config.y0}) at η = ${config.lr}), x is multiplied by ${fmt(factorX)} and y by ${fmt(factorY)} each step. ${regimeEn} Final state: (${fmt(finalX)}, ${fmt(finalY)}), loss ${fmt(finalLoss)}.`;
  }

  if (config.surface === "saddle") {
    const fX = 1 - config.lr;
    const fY = 1 + config.lr;
    return bn
      ? `স্যাডল পৃষ্ঠে ((${fmtX0}, ${fmtY0}) থেকে η = ${fmtLr}-এ ${fmtStep} ধাপ) প্রতিটি ধাপে x গুণ হয় ${fmt(fX)} দিয়ে (০-এর দিকে) এবং অ-শূন্য y গুণ হয় ${fmt(fY)} দিয়ে (০ থেকে দূরে)। শেষ অবস্থান: (${fmt(finalX)}, ${fmt(finalY)}), ক্ষতি ${fmt(finalLoss)}।`
      : `On the saddle surface (${finalStep} steps from (${config.x0}, ${config.y0}) at η = ${config.lr}), x multiplies by ${fmt(fX)} toward 0 while any non-zero y multiplies by ${fmt(fY)} > 1 away from 0. Final state: (${fmt(finalX)}, ${fmt(finalY)}), loss ${fmt(finalLoss)}.`;
  }

  if (config.surface === "two-minima") {
    const ridgeNoteEn =
      config.x0 === 0 || near === "saddle"
        ? " Because x₀ = 0 keeps ∂f/∂x = 0, the run approached the saddle point (0, 0) at loss 0.25 rather than a minimum."
        : "";
    const ridgeNoteBn =
      config.x0 === 0 || near === "saddle"
        ? " x₀ = ০ হওয়ায় ∂f/∂x = ০ থাকে এবং গতিপথ ন্যূনতম অববাহিকায় না গিয়ে স্যাডল বিন্দু (০, ০)-এর (ক্ষতি ০.২৫) দিকে নেমেছে।"
        : "";
    return bn
      ? `দুই ন্যূনতম পৃষ্ঠে ((${fmtX0}, ${fmtY0}) থেকে η = ${fmtLr}-এ ${fmtStep} ধাপ) আনুভূমিক গ্রেডিয়েন্ট gx = x(x² − ১)।${ridgeNoteBn} পর্যবেক্ষিত আচরণ: ${behaviourLabel}। শেষ অবস্থান: (${fmt(finalX)}, ${fmt(finalY)}), ক্ষতি ${fmt(finalLoss)}।`
      : `On the two-minima surface (${finalStep} steps from (${config.x0}, ${config.y0}) at η = ${config.lr}), the horizontal gradient is gx = x(x² − 1).${ridgeNoteEn} Observed behaviour: ${behaviourLabel}. Final state: (${fmt(finalX)}, ${fmt(finalY)}), loss ${fmt(finalLoss)}.`;
  }

  return bn
    ? `সরু বাঁকা উপত্যকায় ((${fmtX0}, ${fmtY0}) থেকে η = ${fmtLr}-এ ${fmtStep} ধাপ) পর্যবেক্ষিত আচরণ: ${behaviourLabel}। (১, ১)-এর কাছে স্থানীয় প্রাচীর বক্রতার সীমা ২/L ≈ ০.০৩৯৪। শেষ অবস্থান: (${fmt(finalX)}, ${fmt(finalY)}), ক্ষতি ${fmt(finalLoss)}।`
    : `In the curved valley (${finalStep} steps from (${config.x0}, ${config.y0}) at η = ${config.lr}), observed behaviour is: ${behaviourLabel}. Near (1, 1), the local parabolic wall curvature sets 2/L ≈ 0.0394. Final state: (${fmt(finalX)}, ${fmt(finalY)}), loss ${fmt(finalLoss)}.`;
}

/**
 * Fully localizes ALL runtime/import/validation error messages into Bangla with zero English sentence leaks (C2, R9).
 */
export function localizeRuntimeError(raw: string, locale: Locale): string {
  if (locale === "en") return raw;
  const low = raw.toLowerCase();
  if (low.includes("duplicate")) {
    return "আমদানিকৃত JSON-এ একই নামের পুনরাবৃত্তি (ডুপ্লিকেট কী) পাওয়া গেছে এবং তা প্রত্যাখ্যান করা হয়েছে।";
  }
  if (
    low.includes("forbidden") ||
    low.includes("__proto__") ||
    low.includes("prototype") ||
    low.includes("constructor")
  ) {
    return "আমদানিকৃত JSON-এ নিষিদ্ধ প্রোপার্টি নাম পাওয়া গেছে এবং তা প্রত্যাখ্যান করা হয়েছে।";
  }
  if (
    low.includes("exceeds") ||
    low.includes("too large") ||
    low.includes("1 mb") ||
    low.includes("size") ||
    low.includes("limit")
  ) {
    return "আমদানিকৃত ফাইলটি সর্বোচ্চ ১ মেগাবাইট আকারের সীমা অতিক্রম করেছে।";
  }
  if (
    low.includes("not valid json") ||
    low.includes("unexpected token") ||
    low.includes("json") ||
    low.includes("parse")
  ) {
    return "আমদানিকৃত লেখাটি বৈধ JSON নয়।";
  }
  if (low.includes("depth") || low.includes("nested")) {
    return "আমদানিকৃত JSON অতিরিক্ত গভীরে নেস্ট করা হয়েছে এবং তা প্রত্যাখ্যান করা হয়েছে।";
  }
  if (
    low.includes("not expected") ||
    low.includes("unknown field") ||
    low.includes("unexpected key")
  ) {
    return "আমদানিকৃত রেকর্ডে অপ্রত্যাশিত অতিরিক্ত ক্ষেত্র রয়েছে এবং তা প্রত্যাখ্যান করা হয়েছে।";
  }
  if (low.includes("must be one of") || low.includes("surface")) {
    return "পৃষ্ঠের নাম বৈধ নয় (দ্বিঘাত বাটি, সরু বাঁকা উপত্যকা, স্যাডল বা দুই ন্যূনতম হতে হবে)।";
  }
  if (low.includes("schema") || low.includes("version")) {
    return "আমদানিকৃত রেকর্ডের স্কিমা বা কার্নেল সংস্করণ সমর্থিত নয়।";
  }
  if (low.includes("missing") || low.includes("required")) {
    return "আমদানিকৃত রেকর্ডে একটি প্রয়োজনীয় ক্ষেত্র অনুপস্থিত।";
  }
  if (
    low.includes("range") ||
    low.includes("between") ||
    low.includes("from ") ||
    low.includes("must be a number") ||
    low.includes("integer")
  ) {
    return "প্যারামিটারের মান নির্ধারিত বৈধ সীমার বাইরে রয়েছে।";
  }
  if (
    low.includes("non-finite") ||
    low.includes("overflow") ||
    low.includes("infinity") ||
    low.includes("nan")
  ) {
    return "সংখ্যাগত ওভারফ্লো বা অসীম মান তৈরি হওয়ায় কার্নেল শেষ সসীম ধাপে গণনা থামিয়ে দিয়েছে।";
  }
  if (low.includes("timed out") || low.includes("timeout") || low.includes("hung")) {
    return "ওয়েব ওয়ার্কারের সময়সীমা পূর্ণ হওয়ায় গণনা থামানো হয়েছে। পুনরায় চেষ্টা করুন।";
  }
  if (low.includes("worker") || low.includes("load") || low.includes("network")) {
    return "ওয়েব ওয়ার্কার চালু করা যায়নি। পুনরায় চেষ্টা করুন বা পূর্ব-হিসাবকৃত উদাহরণ দেখুন।";
  }
  return "আমদানিকৃত রেকর্ড বা রানটাইম ইনপুট বৈধ নয় এবং তা প্রত্যাখ্যান করা হয়েছে।";
}

export function isConfigEqual(a: GradientDescentConfig, b: GradientDescentConfig): boolean {
  return (
    a.surface === b.surface &&
    a.x0 === b.x0 &&
    a.y0 === b.y0 &&
    a.lr === b.lr &&
    a.steps === b.steps
  );
}
