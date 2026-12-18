import type { Behaviour, GradientDescentConfig, Surface } from "@tensorfoundry/kernels";
import type { PredictionChoice } from "@tensorfoundry/ui";
import { type Locale, toLocaleDigits } from "@tensorfoundry/ui/format";

export interface SurfaceCodeLines {
  readonly init: number;
  readonly grad: number;
  readonly update: number;
  readonly loss: number;
}

export interface SurfaceMetadata {
  readonly id: Surface;
  readonly name: string;
  readonly latex: string;
  readonly spoken: string;
  readonly summary: string;
  /** Non-spoiler observation hints shown before running an experiment (R2). */
  readonly preRunHints: readonly [string, string];
  /** The rules behind the result. Shown after the steps were seen. */
  readonly hints: readonly [string, string, string];
  readonly stationaryPoints: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly kind: "minimum" | "saddle";
    readonly label: string;
  }>;
  readonly pythonCode: string;
  readonly codeLines: SurfaceCodeLines;
}

export interface NeutralPreset {
  readonly id: string;
  readonly label: string;
  readonly config: GradientDescentConfig;
}

export interface PrecomputedLogRow {
  readonly step: number;
  readonly y: string;
  readonly loss: string;
}

export interface TransferQuestion {
  readonly id: string;
  readonly prompt: string;
  readonly contextTable?: {
    readonly provenance: "precomputed";
    readonly provenanceLabel: string;
    readonly provenanceSource: string;
    readonly headers: readonly string[];
    readonly rows: readonly (readonly string[])[];
  };
  readonly options: ReadonlyArray<{ readonly id: string; readonly label: string }>;
  readonly correctId: string;
  readonly explanation: string;
  /** A way to check a wrong answer, without giving the right one. */
  readonly tryAgain: string;
}

export interface LessonCopy {
  readonly locale: Locale;
  readonly pageTitle: string;
  readonly metaDescription: string;
  readonly lessonCode: string;
  readonly heading: string;
  readonly switchHref: string;
  readonly switchLabel: string;
  readonly statusHref: string;
  readonly briefSummary: string;
  readonly objectiveTitle: string;
  readonly objectiveBody: string;
  readonly misconceptionTitle: string;
  readonly misconceptionBody: string;
  readonly readingSummary: string;
  readonly theorySummary: string;
  readonly readingParagraphs: readonly string[];
  readonly advancedParagraphs: readonly string[];
  readonly surfaces: Readonly<Record<Surface, SurfaceMetadata>>;
  readonly presets: readonly NeutralPreset[];
  readonly predictionPrompt: (surface: string, x0: string, y0: string, lr: string) => string;
  /** What can be predicted. The ids are behaviours of the kernel. */
  readonly predictionChoices: readonly PredictionChoice[];
  readonly predictionNote: string;
  readonly behaviours: Readonly<Record<Behaviour, string>>;
  readonly hiddenWarning: string;
  readonly nearLabels: Readonly<Record<"minimum" | "saddle" | "none", string>>;
  readonly transferHeading: string;
  readonly transferIntro: string;
  readonly transferLockedNote: string;
  readonly transferQuestions: readonly TransferQuestion[];
  readonly labels: {
    readonly computedBadge: string;
    readonly computedNote: string;
    readonly surfaceLegend: string;
    readonly presetsLegend: string;
    readonly lrLabel: string;
    readonly x0Label: string;
    readonly y0Label: string;
    readonly stepsLabel: string;
    readonly seekLabel: string;
    readonly cancelBtn: string;
    readonly retryWorkerBtn: string;
    readonly precomputedFallbackTitle: string;
    readonly precomputedFallbackNote: string;
    readonly lossChartTitle: string;
    readonly freeExploreLabel: string;
    readonly freeExploreHelp: string;
    readonly transferCheckBtn: string;
    readonly transferCorrect: string;
    readonly transferIncorrect: string;
    readonly explainCorrectTitle: string;
    readonly explainIncorrectTitle: string;
    readonly recordSectionTitle: string;
    readonly exportJsonBtn: string;
    readonly importJsonLabel: string;
    readonly importPasteLabel: string;
    readonly importPastePlaceholder: string;
    readonly importApplyBtn: string;
    readonly importedClaimHeading: string;
    readonly compareTitle: string;
    readonly compareWaitNote: string;
    readonly comparePredictionRow: string;
    readonly compareBehaviourRow: string;
    readonly compareModeRow: string;
    readonly modePredictionLabel: string;
    readonly hintTitle: string;
    readonly hintLockedReason: string;
    readonly stepUnit: string;
    readonly lossUnit: string;
    readonly codeTitle: string;
    readonly inspectorPrefix: string;
    readonly behaviourLabel: string;
    readonly nearLabel: string;
    readonly lockedAfterObsNote: string;
    readonly newAttemptBtn: string;
    readonly noPredictionNote: string;
    readonly explainHeading: string;
    readonly explainCompareTitle: string;
    readonly explainObservedLabel: string;
    readonly explainCheckBtn: string;
    readonly explainReflectionLabel: string;
    readonly explainReflectionPlaceholder: string;
    readonly explainReflectionNote: string;
    readonly stageLabels: readonly [string, string, string, string, string];
    readonly stageCompletedSr: string;
    readonly workerStoppedTitle: string;
    readonly workerInterruptedMsg: string;
    readonly workerLoadFailedMsg: string;
    readonly hiddenWarningTitle: string;
    readonly importRejectedTitle: string;
    readonly stageGroup: string;
    readonly stageLocked: string;
    readonly pathChartTitle: string;
    readonly chartChoice: string;
    readonly moveStart: string;
    readonly moveHelp: string;
    readonly moveKeeps: string;
    readonly moveApply: string;
    readonly moveCancel: string;
    readonly moveHandle: string;
    readonly settingsTitle: string;
    readonly seedLabel: string;
    readonly seedNote: string;
    readonly readyNote: string;
    readonly predictFirst: string;
    readonly computingNote: string;
    readonly pausedNote: string;
    readonly toExplain: string;
    readonly toTransfer: string;
    readonly runAgain: string;
    readonly rewind: string;
    readonly explainWait: string;
    readonly oneStepNote: string;
    readonly behaviourHidden: string;
    readonly runsTitle: string;
    readonly runsNote: string;
    readonly currentAttempt: string;
    readonly modeExplorationLabel: string;
    readonly recordTitle: string;
    readonly recordHidden: string;
    readonly recordOtherVersion: string;
    readonly recordStart: string;
    readonly recordStarted: string;
    readonly recordClose: string;
    readonly claimSame: string;
    readonly claimDiffers: string;
    /** Names of the fields of a record that can differ from the run computed here. */
    readonly claimFields: Readonly<Record<"end" | "steps" | "dataset" | "summary", string>>;
    readonly claimRecordWord: string;
    readonly claimComputedWord: string;
    readonly restoringTitle: string;
    readonly restoringNote: string;
    readonly restoreReportTitle: string;
    readonly restoreUncomputed: (n: number) => string;
    readonly restoreRefused: (n: number) => string;
    readonly unsavedNote: string;
    readonly retentionNote: string;
    readonly settledElsewhereTitle: string;
    readonly settledElsewherePredicted: string;
    readonly settledElsewhereExplore: string;
    readonly exercisesNotSaved: string;
  };
}

/**
 * Exact precomputed training log for Transfer Exercise 2 (`quadratic`, start `(5, 1)`, `lr = 0.09`,
 * steps `0..4`, `PL-04 v1.1.0`, seed `0`). Verified against `@tensorfoundry/kernels` by
 * `scripts/verify_lesson_examples.py`.
 */
export const PRECOMPUTED_EXERCISE2_CONFIG = {
  surface: "quadratic" as const,
  x0: 5,
  y0: 1,
  lr: 0.09,
  steps: 4,
  seed: 0,
};

export const PRECOMPUTED_EXERCISE2_LOG: readonly PrecomputedLogRow[] = [
  { step: 0, y: "1.0000", loss: "25.0000" },
  { step: 1, y: "−1.2500", loss: "29.8825" },
  { step: 2, y: "+1.5625", loss: "39.0894" },
  { step: 3, y: "−1.9531", loss: "54.7821" },
  { step: 4, y: "+2.4414", loss: "80.3840" },
];

/**
 * Compact Python reference snippets (<= 32 characters per line so no line clips horizontally even
 * in a 320 px landscape column), paired with exact per-surface line numbers for B6 event highlighting.
 */
const PY_CODE: Readonly<Record<Surface, { code: string; lines: SurfaceCodeLines }>> = {
  quadratic: {
    code: `def step_gd(x, y, eta):
    # (x**2 + 25*y**2) / 2
    gx, gy = x, 25.0 * y
    x1 = x - eta * gx
    y1 = y - eta * gy
    loss = 0.5 * (
        x1**2 + 25.0 * y1**2
    )
    return x1, y1, loss`,
    lines: { init: 2, grad: 3, update: 4, loss: 6 },
  },
  valley: {
    code: `def step_gd(x, y, eta):
    # ((1-x)^2 + 10(y-x^2)^2)/2
    a, b = 1.0 - x, y - x * x
    gx = -a - 20.0 * x * b
    gy = 10.0 * b
    x1 = x - eta * gx
    y1 = y - eta * gy
    loss = 0.5 * (
        (1.0 - x1)**2
        + 10 * (y1 - x1**2)**2
    )
    return x1, y1, loss`,
    lines: { init: 2, grad: 4, update: 6, loss: 8 },
  },
  saddle: {
    code: `def step_gd(x, y, eta):
    # (x**2 - y**2) / 2
    gx, gy = x, -y
    x1 = x - eta * gx
    y1 = y - eta * gy
    loss = 0.5 * (x1**2 - y1**2)
    return x1, y1, loss`,
    lines: { init: 2, grad: 3, update: 4, loss: 6 },
  },
  "two-minima": {
    code: `def step_gd(x, y, eta):
    # (x**2 - 1)**2/4 + y**2/2
    a = x * x - 1.0
    gx, gy = x * a, y
    x1 = x - eta * gx
    y1 = y - eta * gy
    loss = (
        0.25 * (x1**2 - 1)**2
        + 0.5 * y1**2
    )
    return x1, y1, loss`,
    lines: { init: 2, grad: 4, update: 5, loss: 7 },
  },
};

function bnLogRows(): readonly (readonly string[])[] {
  return PRECOMPUTED_EXERCISE2_LOG.map((r) => [
    toLocaleDigits(String(r.step), "bn"),
    toLocaleDigits(r.y, "bn"),
    toLocaleDigits(r.loss, "bn"),
  ]);
}

function enLogRows(): readonly (readonly string[])[] {
  return PRECOMPUTED_EXERCISE2_LOG.map((r) => [String(r.step), r.y, r.loss]);
}

export const LESSON_COPY: Readonly<Record<Locale, LessonCopy>> = {
  en: {
    locale: "en",
    pageTitle: "L05 · Gradient descent | TensorFoundry",
    metaDescription:
      "Interactive gradient descent laboratory: predict what the steps do, compute them in the browser, and explain the result on four surfaces.",
    lessonCode: "L05 · PL-04",
    heading: "Gradient descent on surfaces",
    switchHref: "/bn/lessons/gradient-descent/",
    switchLabel: "বাংলা",
    statusHref: "/",
    briefSummary: "About this lesson: goal, question, method",
    objectiveTitle: "What you will be able to do",
    objectiveBody:
      "Predict what fixed-size steps do on a surface, and explain it from the learning rate and the curvature of the surface (MA-05).",
    misconceptionTitle: "A claim to test",
    misconceptionBody:
      "“A larger learning rate always trains faster.” Test it: predict, run, and compare two learning rates on the same surface.",
    readingSummary:
      "Save a prediction, then run the experiment or go step by step. Your browser computes every number on this page while you watch. Then compare your prediction with the result and explain the difference. That opens two exercises.",
    theorySummary: "Theory: curvature decides (read it after your first run)",
    readingParagraphs: [
      "Gradient descent moves a point against its gradient: pₜ₊₁ = pₜ − η ∇f(pₜ). The gradient points uphill, so a small enough step goes downhill. How long a step is depends on two things: the learning rate η and how steep the surface is at that point.",
      "The first chart shows the path of the point over the contour lines of the surface. The second shows the loss at each step. To start somewhere else, use “Move start point” under the path chart or type x₀ and y₀.",
    ],
    advancedParagraphs: [
      "Near a smooth minimum the surface looks like a quadratic bowl, described by the matrix H of second derivatives. Along a direction in which the curvature is λ, one step multiplies the distance to the minimum by 1 − ηλ.",
      "For λ > 0 there are five cases. If 0 < ηλ < 1, the distance shrinks and keeps its sign. If ηλ = 1, one step removes it. If 1 < ηλ < 2, it changes its sign in every step and still shrinks. If ηλ = 2, it changes its sign and keeps its size. If ηλ > 2, it changes its sign and grows. With L the largest curvature, all directions shrink for η < 2/L.",
      "On the curved valley and on the surface with two minima the curvature changes from place to place. There the limit 2/L is a statement about points near a minimum. It does not say what happens from a start far away.",
    ],
    surfaces: {
      quadratic: {
        id: "quadratic",
        name: "Quadratic bowl",
        latex: "f(x, y) = \\frac{x^2 + 25y^2}{2}",
        spoken: "f of x and y equals x squared plus 25 y squared, all divided by 2.",
        summary: "Unique minimum at (0, 0); 25× steeper along y than along x.",
        preRunHints: [
          "Look at the contour spacing along x versus y: the bowl is 25 times steeper vertically than horizontally.",
          "Think about how a single fixed step size η scales gx = x compared with gy = 25y from the starting point.",
        ],
        hints: [
          "Compare the two second derivatives: ∂²f/∂x² = 1 while ∂²f/∂y² = 25—so y responds 25 times as strongly to η as x does.",
          "Each step multiplies y by (1 − 25η). Check whether 25η is below 1, equal to 1, between 1 and 2, equal to 2, or above 2.",
          "When y₀ ≠ 0, sign flips begin once η > 1/L = 0.04, while divergence begins once η > 2/L = 0.08.",
        ],
        stationaryPoints: [{ x: 0, y: 0, kind: "minimum", label: "Minimum (0, 0)" }],
        pythonCode: PY_CODE.quadratic.code,
        codeLines: PY_CODE.quadratic.lines,
      },
      valley: {
        id: "valley",
        name: "Narrow curved valley",
        latex: "f(x, y) = \\frac{(1 - x)^2 + 10(y - x^2)^2}{2}",
        spoken:
          "f of x and y equals one minus x quantity squared plus 10 times y minus x squared quantity squared, all divided by 2.",
        summary:
          "Nonlinear banana-shaped valley with minimum at (1, 1), where the floor curves along y = x².",
        preRunHints: [
          "Notice how the valley floor curves along y = x² while the walls rise steeply on both sides.",
          "Observe whether the −∇f arrow points directly toward (1, 1) or mostly across the steep valley wall.",
        ],
        hints: [
          "The valley floor curves along y = x², with steep walls perpendicular to the curve and a gentle slope along the floor.",
          "From the example start (1.05, 1.05), a rate of 0.039 makes the steps cross the floor again and again while they get shorter. With 0.01 they stay on one side of the floor.",
          "At (1, 1) the largest Hessian eigenvalue is approximately L ≈ 50.8, giving a local stability limit near 2/L ≈ 0.0394; nonlinear curvature varies elsewhere.",
        ],
        stationaryPoints: [{ x: 1, y: 1, kind: "minimum", label: "Minimum (1, 1)" }],
        pythonCode: PY_CODE.valley.code,
        codeLines: PY_CODE.valley.lines,
      },
      saddle: {
        id: "saddle",
        name: "Saddle surface",
        latex: "f(x, y) = \\frac{x^2 - y^2}{2}",
        spoken: "f of x and y equals x squared minus y squared, all divided by 2.",
        summary:
          "Stationary saddle at (0, 0): curves upward along x (λx = +1) and downward along y (λy = −1).",
        preRunHints: [
          "Check the sign of the curvature along x (upward) versus y (downward) on the contour map.",
          "Notice whether the starting point has y₀ = 0 exactly or a tiny non-zero offset along the downward axis.",
        ],
        hints: [
          "Compute both partial derivatives: gx = x pulls x toward 0, while gy = −y pushes y away from 0 whenever y ≠ 0.",
          "At (0, 0) itself, ∇f(0, 0) = (0, 0), so fixed-step gradient descent stays stationary there; any non-zero y₀ activates negative curvature along y.",
          "With y₀ ≠ 0, each update multiplies y by (1 + η) > 1, so |y| grows geometrically even while x shrinks toward 0.",
        ],
        stationaryPoints: [{ x: 0, y: 0, kind: "saddle", label: "Saddle (0, 0)" }],
        pythonCode: PY_CODE.saddle.code,
        codeLines: PY_CODE.saddle.lines,
      },
      "two-minima": {
        id: "two-minima",
        name: "Two minima",
        latex: "f(x, y) = \\frac{(x^2 - 1)^2}{4} + \\frac{y^2}{2}",
        spoken:
          "f of x and y equals x squared minus 1 quantity squared divided by 4, plus y squared divided by 2.",
        summary:
          "Non-convex double well with symmetric minima at (−1, 0) and (+1, 0), separated by a saddle ridge at (0, 0).",
        preRunHints: [
          "Check where the starting point lies relative to the saddle ridge at x = 0 and the two wells at (−1, 0) and (+1, 0).",
          "Watch how the steepness of gx = x(x² − 1) changes near x = 0 versus far outside |x| > 1.",
        ],
        hints: [
          "The gradient along x is gx = x(x² − 1), which vanishes at x = −1, x = 0, and x = +1. Starting on x₀ = 0 keeps x = 0 forever and descends only along y into the saddle (0, 0).",
          "For small learning rates and moderate starts (0 < |x₀| ≤ 1.5, |y₀| ≤ 1.5, η ≤ 0.1), starts with x₀ < 0 stay in the (−1, 0) basin and x₀ > 0 stay in the (+1, 0) basin.",
          "Because gx grows cubically as x³, large starts (such as x₀ = 3.5 with η = 0.1) can overshoot across x = 0 into the opposite basin or overflow.",
        ],
        stationaryPoints: [
          { x: -1, y: 0, kind: "minimum", label: "Minimum (−1, 0)" },
          { x: 0, y: 0, kind: "saddle", label: "Saddle (0, 0)" },
          { x: 1, y: 0, kind: "minimum", label: "Minimum (1, 0)" },
        ],
        pythonCode: PY_CODE["two-minima"].code,
        codeLines: PY_CODE["two-minima"].lines,
      },
    },
    presets: [
      {
        id: "q-004",
        label: "Quadratic · η = 0.04",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.04, steps: 20 },
      },
      {
        id: "q-007",
        label: "Quadratic · η = 0.07",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 },
      },
      {
        id: "q-0085",
        label: "Quadratic · η = 0.085",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.085, steps: 20 },
      },
      {
        id: "v-039",
        label: "Valley · η = 0.039 (500)",
        config: { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.039, steps: 500 },
      },
      {
        id: "s-007",
        label: "Saddle · (5, 0.001)",
        config: { surface: "saddle", x0: 5, y0: 0.001, lr: 0.07, steps: 150 },
      },
      {
        id: "m-neg",
        label: "Two minima · (−0.2, 1)",
        config: { surface: "two-minima", x0: -0.2, y0: 1, lr: 0.08, steps: 60 },
      },
    ],
    predictionPrompt: (surface, x0, y0, lr) =>
      `${surface}, start (${x0}, ${y0}), learning rate η = ${lr}. What will the steps do?`,
    predictionChoices: [
      { id: "shrinks", label: "The steps get much shorter, without a zigzag" },
      { id: "oscillates-shrinks", label: "The steps zigzag, and the zigzag dies down" },
      { id: "cycles", label: "The steps zigzag, and the zigzag keeps its size" },
      { id: "grows", label: "The steps get longer" },
      { id: "stationary", label: "Nothing moves" },
    ],
    predictionNote:
      "Much shorter: the last step of the run is at most a tenth as long as the first. Zigzag: the x or the y part of the step changes its sign three times in a row.",
    behaviours: {
      shrinks: "The steps got much shorter, without a zigzag",
      "oscillates-shrinks": "The steps zigzagged, and the zigzag died down",
      cycles: "The steps zigzagged, and the zigzag kept its size",
      grows: "The steps got longer",
      stationary: "Nothing moved",
      undecided: "These steps do not settle it",
    },
    hiddenWarning:
      "At the last point one direction does not shrink at this learning rate. The steps so far do not show it, but later steps can grow.",
    nearLabels: {
      minimum: "Near a local minimum",
      saddle: "Near a saddle point",
      none: "Not within 0.1 of a stationary point",
    },
    transferHeading: "Exercises",
    transferIntro: "Use what you found on two problems that are new to you. No run is needed.",
    transferLockedNote:
      "Opens after one full cycle: save a prediction, run at least two steps, and explain the result correctly.",
    transferQuestions: [
      {
        id: "q-unscaled-feature",
        prompt:
          "A linear model has one unscaled feature whose quadratic loss is f(w₁, w₂) = (w₁² + 100 w₂²)/2 (largest curvature L = 100 along w₂). Which learning rate causes w₂ to alternate sign on every step while still shrinking toward 0?",
        options: [
          { id: "a", label: "η = 0.005" },
          { id: "b", label: "η = 0.015" },
          { id: "c", label: "η = 0.020" },
          { id: "d", label: "η = 0.030" },
        ],
        correctId: "b",
        explanation:
          "With L = 100, sign flips begin above 1/L = 0.010 and divergence begins above 2/L = 0.020. At η = 0.015 (1 < ηL = 1.5 < 2), the factor 1 − 100(0.015) = −0.5 flips sign every step while halving the amplitude. By contrast, η = 0.005 contracts without flipping sign, η = 0.020 cycles with factor −1, and η = 0.030 diverges with factor −2.",
        tryAgain:
          "Work out 1 − 100η for your answer. Is it negative, so that the sign changes? Is its size below 1, so that w₂ shrinks?",
      },
      {
        id: "q-diagnose-log",
        prompt:
          "Inspect this precomputed training log from a steep quadratic loss f(x, y) = (x² + 25y²)/2 starting at (5, 1) with η = 0.09. What is the best first engineering fix?",
        contextTable: {
          provenance: "precomputed",
          provenanceLabel: "Precomputed",
          provenanceSource:
            "PL-04 v1.1.0, quadratic bowl, start (5, 1), η = 0.09, 4 steps, seed 0 (nothing is random). Written 2026-12-17; scripts/verify_lesson_examples.py recomputes it with the 60-digit reference on every check.",
          headers: ["Step", "y coordinate", "Loss f(x, y)"],
          rows: enLogRows(),
        },
        options: [
          { id: "a", label: "Train for 500 more steps so the optimizer has time to settle" },
          {
            id: "b",
            label:
              "Lower the learning rate below 2/L because the step is overshooting the steep curvature",
          },
          { id: "c", label: "Increase the learning rate so the step jumps past the oscillation" },
          { id: "d", label: "Change only the random seed" },
        ],
        correctId: "b",
        explanation:
          "Each step multiplies y by 1 − 25(0.09) = −1.25, so y both flips sign and grows by 25% per step. More steps only drive overflow faster, and PL-04 is deterministic (uses no randomness), so changing the seed changes nothing. Lowering η below 2/L = 0.08 restores |1 − ηL| < 1.",
        tryAgain:
          "Divide each y in the table by the one before. What does that factor do to y if the run goes on, and which of the four fixes changes the factor?",
      },
    ],
    labels: {
      computedBadge: "Computed",
      computedNote: "Computed in your browser in float64 by the PL-04 kernel v1.1.0.",
      surfaceLegend: "Surface",
      presetsLegend: "Examples",
      lrLabel: "Learning rate (η)",
      x0Label: "Start x₀",
      y0Label: "Start y₀",
      stepsLabel: "Number of steps",
      seekLabel: "Look at step",
      cancelBtn: "Cancel run",
      retryWorkerBtn: "Try again",
      precomputedFallbackTitle: "An example that was computed earlier",
      precomputedFallbackNote:
        "Precomputed (PL-04 v1.1.0, quadratic bowl, start (5, 1), η = 0.09, seed 0, written 2026-12-17; checked by scripts/verify_lesson_examples.py). Loss at steps 0 to 4: 25.0000 → 29.8825 → 39.0894 → 54.7821 → 80.3840.",
      lossChartTitle: "Loss by step",
      freeExploreLabel: "Free exploration",
      freeExploreHelp:
        "New runs start without a prediction and are marked “Exploration”. Runs that have a prediction keep it.",
      transferCheckBtn: "Check answer",
      transferCorrect: "Correct",
      transferIncorrect: "Not yet",
      explainCorrectTitle: "Yes, that explains it",
      explainIncorrectTitle: "That does not fit this run",
      recordSectionTitle: "Save or load an experiment",
      exportJsonBtn: "Export this run (JSON)",
      importJsonLabel: "Load a JSON file",
      importPasteLabel: "or paste its text",
      importPastePlaceholder: '{"schema":"tf-experiment/1",...}',
      importApplyBtn: "Read record",
      importedClaimHeading: "Your run and the loaded record",
      compareTitle: "Compare the last two runs",
      compareWaitNote: "Run a second experiment to compare the two here.",
      comparePredictionRow: "Prediction",
      compareBehaviourRow: "What the steps did",
      compareModeRow: "Kind of run",
      modePredictionLabel: "With a prediction",
      hintTitle: "Hints",
      hintLockedReason: "The full explanation opens after a run of at least two steps.",
      stepUnit: "Step (t)",
      lossUnit: "Loss f(x, y)",
      codeTitle: "Reference step (Python)",
      inspectorPrefix: "Values at step",
      behaviourLabel: "What the steps did",
      nearLabel: "Where the run ended",
      lockedAfterObsNote:
        "You have seen a result for this surface, start and learning rate, so this prediction stays. For a new one, change one of them.",
      newAttemptBtn: "Go to the settings",
      noPredictionNote:
        "You saw a result for this surface, start and learning rate without a prediction, so these runs count as exploration. Change one of the three to make a prediction.",
      explainHeading: "Compare and explain",
      explainCompareTitle: "Your prediction and the result",
      explainObservedLabel: "Result",
      explainCheckBtn: "Check explanation",
      explainReflectionLabel: "What did you learn? (optional)",
      explainReflectionPlaceholder: "In your own words",
      explainReflectionNote: "Not graded, and not saved when you leave the page.",
      stageLabels: ["Predict", "Run", "Observe", "Explain", "Transfer"],
      stageCompletedSr: "Completed",
      workerStoppedTitle: "The computation stopped",
      workerInterruptedMsg:
        "The computation did not answer and was stopped. The steps you see were computed before.",
      workerLoadFailedMsg: "The computation could not start in this browser.",
      hiddenWarningTitle: "This may not stay so",
      importRejectedTitle: "This record cannot be read",
      stageGroup: "Steps of this lesson",
      stageLocked: "not open yet",
      pathChartTitle: "Path (x, y)",
      chartChoice: "Show",
      moveStart: "Move start point",
      moveHelp:
        "Tap or click a place, drag the ring, or move it with the arrow keys (Shift for larger moves). Nothing changes until you press “Use this start”.",
      moveKeeps: "This starts a new attempt. Your finished run stays in the list.",
      moveApply: "Use this start",
      moveCancel: "Cancel",
      moveHandle: "Start point. Arrow keys move it, Enter uses it, Escape cancels.",
      settingsTitle: "Set up the experiment",
      seedLabel: "Seed",
      seedNote:
        "Stored with the record. Gradient descent here uses no random numbers, so the seed does not change the result.",
      readyNote: "Ready to run.",
      predictFirst: "Save a prediction first. Then you can run.",
      computingNote: "Computing…",
      pausedNote: "Paused. Run the remaining steps to finish.",
      toExplain: "Explain the result",
      toTransfer: "Go to the exercises",
      runAgain: "Run again",
      rewind: "Back to step 0",
      explainWait:
        "After a run of at least two steps, your prediction is compared with the result here, and you explain why the steps did what they did.",
      oneStepNote:
        "One step is not enough to say what the steps do. Set the number of steps to 2 or more and run again.",
      behaviourHidden: "Shown when the run ends",
      runsTitle: "Your runs",
      runsNote: "Finished runs are kept as they are. Open one to look at it again.",
      currentAttempt: "Current attempt (not finished)",
      modeExplorationLabel: "Exploration",
      recordTitle: "Record of an earlier run",
      recordHidden:
        "The record also holds a result and perhaps a prediction. They are not shown, because they could give the answer away. Your current attempt has not changed.",
      recordOtherVersion: "This page cannot run it again, so it can only be read.",
      recordStart: "Try these settings myself",
      recordStarted:
        "The settings of the record are loaded. Your own prediction comes first, then your run.",
      recordClose: "Close record",
      claimSame:
        "The record gives the same result as your run: the same end, number of steps, surface and summary values.",
      claimDiffers:
        "The record gives a different result from your run. Your run was computed here, so use that one. These parts differ:",
      claimFields: {
        end: "how the run ended",
        steps: "number of steps",
        dataset: "surface named in the record",
        summary: "summary value",
      },
      claimRecordWord: "record",
      claimComputedWord: "computed here",
      restoringTitle: "Putting back your saved work",
      restoringNote:
        "The runs saved in this browser are being computed again. The laboratory is ready in a moment.",
      restoreReportTitle: "Some saved work is not shown",
      restoreUncomputed: (n) =>
        `${n} saved ${n === 1 ? "run" : "runs"} could not be computed again, because the computation did not start. ${n === 1 ? "It stays" : "They stay"} saved and ${n === 1 ? "comes" : "come"} back when the page can compute again.`,
      restoreRefused: (n) =>
        `${n} saved ${n === 1 ? "run was" : "runs were"} left out, because ${n === 1 ? "it contradicts" : "they contradict"} earlier work, such as a second prediction for settings whose result had already been seen.`,
      unsavedNote: "This browser did not keep your work, so a reload starts from the beginning.",
      retentionNote:
        "This browser keeps your newest 12 runs and your first complete cycle. Older runs are dropped, but what you predicted for their settings stays locked.",
      settledElsewhereTitle: "Already run in another tab",
      settledElsewherePredicted:
        "These settings were run first in another tab of this browser. The prediction made there before that run is kept and cannot be changed; the one from this tab was not used.",
      settledElsewhereExplore:
        "These settings were run first in another tab of this browser, without a prediction. A run of them here is exploration.",
      exercisesNotSaved:
        "Your answers to the exercises are not saved: they start empty after a reload.",
    },
  },
  bn: {
    locale: "bn",
    pageTitle: "L05 · গ্রেডিয়েন্ট ডিসেন্ট | TensorFoundry",
    metaDescription:
      "গ্রেডিয়েন্ট ডিসেন্টের পরীক্ষাগার: ধাপগুলো কী করবে অনুমান করুন, ব্রাউজারেই গণনা চালান, আর চারটি পৃষ্ঠে ফলাফলের কারণ ব্যাখ্যা করুন।",
    lessonCode: "L05 · PL-04",
    heading: "পৃষ্ঠের ওপর গ্রেডিয়েন্ট ডিসেন্ট",
    switchHref: "/en/lessons/gradient-descent/",
    switchLabel: "English",
    statusHref: "/",
    briefSummary: "এই পাঠ: উদ্দেশ্য, প্রশ্ন ও পদ্ধতি",
    objectiveTitle: "যা করতে পারবেন",
    objectiveBody:
      "নির্দিষ্ট লার্নিং রেটে ধাপগুলো একটি পৃষ্ঠে কী করবে তা অনুমান করা, এবং লার্নিং রেট ও পৃষ্ঠের বক্রতা দিয়ে তার কারণ ব্যাখ্যা করা (MA-05)।",
    misconceptionTitle: "যে দাবি যাচাই করবেন",
    misconceptionBody:
      "“বড় লার্নিং রেট মানেই দ্রুত শেখা।” যাচাই করুন: অনুমান করুন, চালান, আর একই পৃষ্ঠে দুটি লার্নিং রেট তুলনা করুন।",
    readingSummary:
      "আগে একটি অনুমান সংরক্ষণ করুন, তারপর পরীক্ষাটি চালান বা এক ধাপ করে এগোন। এই পৃষ্ঠার প্রতিটি সংখ্যা আপনার ব্রাউজার তখনই হিসাব করে। এরপর অনুমানের সাথে ফলাফল মেলান এবং পার্থক্যের কারণ ব্যাখ্যা করুন। তাতে দুটি অনুশীলন খুলবে।",
    theorySummary: "তত্ত্ব: বক্রতাই ঠিক করে (প্রথম রানের পরে পড়ুন)",
    readingParagraphs: [
      "গ্রেডিয়েন্ট ডিসেন্ট একটি বিন্দুকে তার গ্রেডিয়েন্টের বিপরীত দিকে সরায়: pₜ₊₁ = pₜ − η ∇f(pₜ)। গ্রেডিয়েন্ট ওপরের দিক দেখায়, তাই যথেষ্ট ছোট ধাপ নিচের দিকে যায়। একটি ধাপ কত লম্বা হবে তা দুটি বিষয়ের ওপর নির্ভর করে: লার্নিং রেট η এবং সেই বিন্দুতে পৃষ্ঠটি কত খাড়া।",
      "প্রথম চার্টে পৃষ্ঠের সমোন্নতি রেখার ওপর বিন্দুটির পথ দেখা যায়, দ্বিতীয়টিতে প্রতি ধাপের ক্ষতি। অন্য জায়গা থেকে শুরু করতে পথের চার্টের নিচে “শুরুর বিন্দু সরান” ব্যবহার করুন, অথবা x₀ ও y₀ লিখুন।",
    ],
    advancedParagraphs: [
      "মসৃণ ন্যূনতম বিন্দুর কাছে পৃষ্ঠটি দ্বিঘাত বাটির মতো দেখায়; দ্বিতীয় অন্তরজের ম্যাট্রিক্স H তা বর্ণনা করে। যে দিকে বক্রতা λ, সেই দিকে প্রতি ধাপে ন্যূনতম থেকে দূরত্ব ১ − ηλ দিয়ে গুণ হয়।",
      "λ > ০ হলে পাঁচটি ঘটনা সম্ভব। ০ < ηλ < ১ হলে দূরত্ব কমে এবং চিহ্ন একই থাকে। ηλ = ১ হলে এক ধাপেই তা শূন্য হয়। ১ < ηλ < ২ হলে প্রতি ধাপে চিহ্ন বদলায়, তবু কমে। ηλ = ২ হলে চিহ্ন বদলায় কিন্তু মাপ একই থাকে। ηλ > ২ হলে চিহ্ন বদলায় এবং বাড়ে। সবচেয়ে বড় বক্রতা L হলে, η < ২/L হলে সব দিকেই দূরত্ব কমে।",
      "বাঁকানো উপত্যকা ও দুই ন্যূনতমের পৃষ্ঠে বক্রতা জায়গাভেদে বদলায়। সেখানে ২/L সীমাটি কেবল ন্যূনতমের কাছের বিন্দুর কথা বলে; দূরের কোনো শুরু থেকে কী হবে তা বলে না।",
    ],
    surfaces: {
      quadratic: {
        id: "quadratic",
        name: "দ্বিঘাত বাটি",
        latex: "f(x, y) = \\frac{x^2 + 25y^2}{2}",
        spoken: "এফ অফ এক্স এবং ওয়াই সমান এক্স স্কয়ার যোগ পঁচিশ ওয়াই স্কয়ার, ভাগ দুই।",
        summary: "একক ন্যূনতম বিন্দু (০, ০)-এ; x অক্ষের তুলনায় y অক্ষ বরাবর ২৫ গুণ বেশি খাড়া।",
        preRunHints: [
          "x ও y অক্ষ বরাবর সমোন্নতি রেখার ব্যবধান তুলনা করুন: বাটিটি অনুভূমিক দিকের চেয়ে উল্লম্ব দিকে ২৫ গুণ খাড়া।",
          "একটি স্থির লার্নিং রেট η কীভাবে gx = x বনাম gy = ২৫y-কে প্রভাবিত করবে তা ভেবে দেখুন।",
        ],
        hints: [
          "দুই অক্ষের দ্বিতীয় অন্তরজ তুলনা করুন: ∂²f/∂x² = ১ কিন্তু ∂²f/∂y² = ২৫—তাই y অক্ষ η-এর প্রতি ২৫ গুণ বেশি সংবেদনশীল।",
          "প্রতি ধাপে y-কে (১ − ২৫η) দিয়ে গুণ করা হয়। ২৫η মানটি ১-এর কম, ১-এর সমান, ১ ও ২-এর মাঝে, ২-এর সমান, নাকি ২-এর বেশি তা পরীক্ষা করুন।",
          "y₀ ≠ ০ হলে η > ১/L = ০.০৪ হলেই চিহ্ন উল্টাতে শুরু করে, আর η > ২/L = ০.০৮ হলে মান বড় হতে শুরু করে।",
        ],
        stationaryPoints: [{ x: 0, y: 0, kind: "minimum", label: "ন্যূনতম (০, ০)" }],
        pythonCode: PY_CODE.quadratic.code,
        codeLines: PY_CODE.quadratic.lines,
      },
      valley: {
        id: "valley",
        name: "সরু বাঁকানো উপত্যকা",
        latex: "f(x, y) = \\frac{(1 - x)^2 + 10(y - x^2)^2}{2}",
        spoken:
          "এফ অফ এক্স এবং ওয়াই সমান এক বিয়োগ এক্স-এর বর্গ যোগ দশ গুণ ওয়াই বিয়োগ এক্স স্কয়ার-এর বর্গ, ভাগ দুই।",
        summary: "বাঁকানো অরৈখিক উপত্যকা যার ন্যূনতম বিন্দু (১, ১)-এ এবং তলদেশ y = x² বক্ররেখা বরাবর গেছে।",
        preRunHints: [
          "উপত্যকার তলদেশ y = x² বরাবর বাঁকানো এবং এর দুপাশে খাড়া দেয়াল রয়েছে।",
          "−∇f তীরটি সরাসরি (১, ১)-এর দিকে নির্দেশ করছে নাকি খাড়া দেয়ালের আড়াআড়ি দিকে—তা লক্ষ্য করুন।",
        ],
        hints: [
          "উপত্যকার তলদেশ y = x² বরাবর বাঁকানো; তলদেশের লম্ব দিকে দেয়াল খুব খাড়া কিন্তু তলদেশ বরাবর ঢাল মৃদু।",
          "উদাহরণের শুরু (১.০৫, ১.০৫) থেকে ০.০৩৯ হারে ধাপগুলো বারবার তলদেশ পেরোয় এবং ছোট হতে থাকে। ০.০১ হারে সেগুলো তলদেশের এক পাশেই থাকে।",
          "(১, ১) বিন্দুতে সর্বোচ্চ হেসিয়ান আইগেনমান L ≈ ৫০.৮, ফলে স্থানীয় স্থিতিশীলতার সীমা প্রায় ২/L ≈ ০.০৩৯৪; অন্য বিন্দুতে অরৈখিক বক্রতা ভিন্ন হয়।",
        ],
        stationaryPoints: [{ x: 1, y: 1, kind: "minimum", label: "ন্যূনতম (১, ১)" }],
        pythonCode: PY_CODE.valley.code,
        codeLines: PY_CODE.valley.lines,
      },
      saddle: {
        id: "saddle",
        name: "স্যাডল পৃষ্ঠ",
        latex: "f(x, y) = \\frac{x^2 - y^2}{2}",
        spoken: "এফ অফ এক্স এবং ওয়াই সমান এক্স স্কয়ার বিয়োগ ওয়াই স্কয়ার, ভাগ দুই।",
        summary:
          "(০, ০)-এ স্থির স্যাডল বিন্দু: x বরাবর ওপরের দিকে বাঁকানো (λx = +১) এবং y বরাবর নিচের দিকে বাঁকানো (λy = −১)।",
        preRunHints: [
          "সমোন্নতি মানচিত্রে x বরাবর ওপরের ঢাল বনাম y বরাবর নিচের ঢালের চিহ্ন লক্ষ্য করুন।",
          "শুরুর বিন্দুতে y₀ = ০ নাকি ঋণাত্মক বক্রতার অক্ষে সামান্য অশূন্য মান আছে তা যাচাই করুন।",
        ],
        hints: [
          "আংশিক অন্তরজ দেখুন: gx = x মান x-কে ০-এর দিকে টানে, কিন্তু y ≠ ০ হলে gy = −y মান y-কে ০ থেকে দূরে ঠেলে দেয়।",
          "শুধু (০, ০) বিন্দুতেই ∇f(০, ০) = (০, ০) হওয়ায় সেখানে গতি থেমে থাকে; যেকোনো অশূন্য y₀-তে y বরাবর ঋণাত্মক বক্রতা সক্রিয় হয়।",
          "y₀ ≠ ০ হলে প্রতি ধাপে y-কে (১ + η) > ১ দিয়ে গুণ করা হয়, ফলে x শূন্যের দিকে গেলেও |y| দ্রুত বাড়তে থাকে।",
        ],
        stationaryPoints: [{ x: 0, y: 0, kind: "saddle", label: "স্যাডল (০, ০)" }],
        pythonCode: PY_CODE.saddle.code,
        codeLines: PY_CODE.saddle.lines,
      },
      "two-minima": {
        id: "two-minima",
        name: "দুই ন্যূনতম পৃষ্ঠ",
        latex: "f(x, y) = \\frac{(x^2 - 1)^2}{4} + \\frac{y^2}{2}",
        spoken: "এফ অফ এক্স এবং ওয়াই সমান এক্স স্কয়ার বিয়োগ এক-এর বর্গ ভাগ চার যোগ ওয়াই স্কয়ার ভাগ দুই।",
        summary:
          "অ-উত্তল দুই গর্তের পৃষ্ঠ: প্রতিসম ন্যূনতম (−১, ০) ও (+১, ০)-এ এবং মাঝে (০, ০)-এ স্যাডল শৈলশিরা।",
        preRunHints: [
          "শুরুর বিন্দুটি x = ০ স্যাডল শৈলশিরা এবং (−১, ০) ও (+১, ০) গর্ত দুটির সাপেক্ষে কোথায় আছে তা দেখুন।",
          "x = ০-এর কাছে বনাম |x| > ১-এর বাইরে gx = x(x² − ১)-এর ঢাল কত দ্রুত বাড়ে তা খেয়াল করুন।",
        ],
        hints: [
          "x বরাবর গ্রেডিয়েন্ট gx = x(x² − ১), যা x = −১, x = ০ এবং x = +১ বিন্দুতে শূন্য হয়। x₀ = ০ থেকে শুরু করলে x চিরকাল ০ থাকে এবং গতিপথ কেবল y বরাবর নেমে স্যাডল (০, ০)-এ পৌঁছায়।",
          "ছোট লার্নিং রেট ও মাঝারি শুরুর বিন্দুতে (০ < |x₀| ≤ ১.৫, |y₀| ≤ ১.৫, η ≤ ০.১), x₀ < ০ হলে (−১, ০) উপত্যকায় এবং x₀ > ০ হলে (+১, ০) উপত্যকায় নামে।",
          "gx ঘনকাকারে x³ অনুপাতে বাড়ে বলে বড় শুরুর বিন্দু (যেমন x₀ = ৩.৫, η = ০.১) x = ০ পেরিয়ে বিপরীত উপত্যকায় চলে যেতে বা ওভারফ্লো হতে পারে।",
        ],
        stationaryPoints: [
          { x: -1, y: 0, kind: "minimum", label: "ন্যূনতম (−১, ০)" },
          { x: 0, y: 0, kind: "saddle", label: "স্যাডল (০, ০)" },
          { x: 1, y: 0, kind: "minimum", label: "ন্যূনতম (+১, ০)" },
        ],
        pythonCode: PY_CODE["two-minima"].code,
        codeLines: PY_CODE["two-minima"].lines,
      },
    },
    presets: [
      {
        id: "q-004",
        label: "দ্বিঘাত · η = ০.০৪",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.04, steps: 20 },
      },
      {
        id: "q-007",
        label: "দ্বিঘাত · η = ০.০৭",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 },
      },
      {
        id: "q-0085",
        label: "দ্বিঘাত · η = ০.০৮৫",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.085, steps: 20 },
      },
      {
        id: "v-039",
        label: "উপত্যকা · η = ০.০৩৯ (৫০০)",
        config: { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.039, steps: 500 },
      },
      {
        id: "s-007",
        label: "স্যাডল · (৫, ০.০০১)",
        config: { surface: "saddle", x0: 5, y0: 0.001, lr: 0.07, steps: 150 },
      },
      {
        id: "m-neg",
        label: "দুই ন্যূনতম · (−০.২, ১)",
        config: { surface: "two-minima", x0: -0.2, y0: 1, lr: 0.08, steps: 60 },
      },
    ],
    predictionPrompt: (surface, x0, y0, lr) =>
      `${surface}, শুরু (${x0}, ${y0}), লার্নিং রেট η = ${lr}। ধাপগুলো কী করবে?`,
    predictionChoices: [
      { id: "shrinks", label: "ধাপগুলো অনেক ছোট হয়ে আসবে, এপাশ-ওপাশ না দুলে" },
      { id: "oscillates-shrinks", label: "ধাপগুলো এপাশ-ওপাশ দুলবে, আর দোলন কমে আসবে" },
      { id: "cycles", label: "ধাপগুলো এপাশ-ওপাশ দুলবে, আর দোলন একই মাপে থাকবে" },
      { id: "grows", label: "ধাপগুলো আরও লম্বা হবে" },
      { id: "stationary", label: "কিছুই নড়বে না" },
    ],
    predictionNote:
      "অনেক ছোট: রানের শেষ ধাপের দৈর্ঘ্য প্রথম ধাপের দশ ভাগের এক ভাগ বা তার কম। এপাশ-ওপাশ দোলা: ধাপের x বা y অংশের চিহ্ন পরপর তিনবার বদলায়।",
    behaviours: {
      shrinks: "ধাপগুলো অনেক ছোট হয়ে এসেছে, এপাশ-ওপাশ না দুলে",
      "oscillates-shrinks": "ধাপগুলো এপাশ-ওপাশ দুলেছে, আর দোলন কমে এসেছে",
      cycles: "ধাপগুলো এপাশ-ওপাশ দুলেছে, আর দোলন একই মাপে থেকেছে",
      grows: "ধাপগুলো আরও লম্বা হয়েছে",
      stationary: "কিছুই নড়েনি",
      undecided: "এই ধাপগুলো থেকে নিশ্চিত বলা যায় না",
    },
    hiddenWarning:
      "শেষ বিন্দুতে একটি দিক এই লার্নিং রেটে ছোট হয় না। এ পর্যন্ত ধাপগুলোতে তা দেখা যায়নি, তবে পরের ধাপগুলো বড় হতে পারে।",
    nearLabels: {
      minimum: "স্থানীয় ন্যূনতমের কাছাকাছি",
      saddle: "স্যাডল বিন্দুর কাছাকাছি",
      none: "কোনো স্থির বিন্দুর ০.১-এর মধ্যে নয়",
    },
    transferHeading: "অনুশীলন",
    transferIntro: "যা জানলেন তা দুটি নতুন সমস্যায় প্রয়োগ করুন। কোনো রান লাগবে না।",
    transferLockedNote:
      "একটি পূর্ণ চক্রের পরে খুলবে: অনুমান সংরক্ষণ করুন, অন্তত দুই ধাপ চালান, এবং ফলাফলের সঠিক ব্যাখ্যা দিন।",
    transferQuestions: [
      {
        id: "q-unscaled-feature",
        prompt:
          "একটি রৈখিক মডেলের একটি আনস্কেল্ড ফিচারের কারণে দ্বিঘাত ক্ষতি f(w₁, w₂) = (w₁² + ১০০ w₂²)/২ (w₂ বরাবর সর্বোচ্চ বক্রতা L = ১০০)। কোন লার্নিং রেটে w₂ প্রতিটি ধাপে চিহ্ন বদলে ০-এর দিকে ছোট হতে থাকবে?",
        options: [
          { id: "a", label: "η = ০.০০৫" },
          { id: "b", label: "η = ০.০১৫" },
          { id: "c", label: "η = ০.০২০" },
          { id: "d", label: "η = ০.০৩০" },
        ],
        correctId: "b",
        explanation:
          "L = ১০০ হলে ১/L = ০.০১০-এর ওপরে চিহ্ন উল্টানো শুরু হয় এবং ২/L = ০.০২০-এর ওপরে অপসারণ শুরু হয়। η = ০.০১৫-এ (১ < ηL = ১.৫ < ২) গুণক ১ − ১০০(০.০১৫) = −০.৫ হওয়ায় প্রতি ধাপে চিহ্ন বদলে বিস্তার অর্ধেক হয়। η = ০.০০৫-এ চিহ্ন না বদলেই কমে, η = ০.০২০-এ গুণক −১ বলে চক্রে থাকে, আর η = ০.০৩০-এ গুণক −২ বলে দ্রুত বাড়ে।",
        tryAgain:
          "আপনার উত্তরের জন্য ১ − ১০০η হিসাব করুন। মানটি কি ঋণাত্মক, অর্থাৎ চিহ্ন বদলায়? এর মাপ কি ১-এর কম, অর্থাৎ w₂ ছোট হয়?",
      },
      {
        id: "q-diagnose-log",
        prompt:
          "f(x, y) = (x² + ২৫y²)/২ পৃষ্ঠে (৫, ১) থেকে η = ০.০৯ দিয়ে এই পূর্ব-হিসাবকৃত প্রশিক্ষণ লগটি দেখুন। প্রথম প্রকৌশলগত সমাধান কী?",
        contextTable: {
          provenance: "precomputed",
          provenanceLabel: "পূর্ব-হিসাবকৃত",
          provenanceSource:
            "PL-04 v1.1.0, দ্বিঘাত বাটি, শুরু (৫, ১), η = ০.০৯, ৪ ধাপ, বীজ ০ (দৈব কিছু নেই)। লেখা হয়েছে ২০২৬-১২-১৭; প্রতিটি যাচাইয়ে scripts/verify_lesson_examples.py ৬০ অঙ্কের রেফারেন্স দিয়ে এটি আবার হিসাব করে।",
          headers: ["ধাপ", "y স্থানাঙ্ক", "ক্ষতি f(x, y)"],
          rows: bnLogRows(),
        },
        options: [
          { id: "a", label: "অপ্টিমাইজার স্থির হতে আরও ৫০০ ধাপ চালান" },
          { id: "b", label: "খাড়া বক্রতা ছাড়িয়ে যাওয়ায় লার্নিং রেট ২/L-এর নিচে কমান" },
          { id: "c", label: "দোলন পেরিয়ে যেতে লার্নিং রেট আরও বাড়ান" },
          { id: "d", label: "কেবল র‍্যান্ডম বীজ পরিবর্তন করুন" },
        ],
        correctId: "b",
        explanation:
          "প্রতি ধাপে y-কে ১ − ২৫(০.০৯) = −১.২৫ দিয়ে গুণ করা হচ্ছে, ফলে চিহ্ন বদলে বিস্তার প্রতি ধাপে ২৫% বাড়ছে। বেশি ধাপ চালালে দ্রুত ওভারফ্লো হবে, আর PL-04 সম্পূর্ণ নির্ধারিত (কোনো দৈব সংখ্যা ব্যবহার করে না) বলে বীজ বদলালে কিছুই বদলায় না। η-কে ২/L = ০.০৮-এর নিচে নামালে |১ − ηL| < ১ হয়।",
        tryAgain:
          "সারণির প্রতিটি y-কে আগেরটি দিয়ে ভাগ করুন। রান চলতে থাকলে এই গুণক y-এর কী করবে, আর চারটি সমাধানের কোনটি গুণকটিকে বদলায়?",
      },
    ],
    labels: {
      computedBadge: "হিসাবকৃত",
      computedNote: "আপনার ব্রাউজারে PL-04 কার্নেল v1.1.0 দিয়ে float64-এ হিসাবকৃত।",
      surfaceLegend: "পৃষ্ঠ",
      presetsLegend: "উদাহরণ",
      lrLabel: "লার্নিং রেট (η)",
      x0Label: "শুরু x₀",
      y0Label: "শুরু y₀",
      stepsLabel: "ধাপের সংখ্যা",
      seekLabel: "যে ধাপ দেখছেন",
      cancelBtn: "রান বাতিল",
      retryWorkerBtn: "আবার চেষ্টা করুন",
      precomputedFallbackTitle: "আগে হিসাব করা একটি উদাহরণ",
      precomputedFallbackNote:
        "পূর্ব-হিসাবকৃত (PL-04 v1.1.0, দ্বিঘাত বাটি, শুরু (৫, ১), η = ০.০৯, বীজ ০, লেখা হয়েছে ২০২৬-১২-১৭; scripts/verify_lesson_examples.py দিয়ে যাচাই করা)। ০ থেকে ৪ ধাপে ক্ষতি: ২৫.০০০০ → ২৯.৮৮২৫ → ৩৯.০৮৯৪ → ৫৪.৭৮২১ → ৮০.৩৮৪০।",
      lossChartTitle: "ধাপে ধাপে ক্ষতি",
      freeExploreLabel: "মুক্ত অনুসন্ধান",
      freeExploreHelp:
        "নতুন রান অনুমান ছাড়াই শুরু হবে এবং “মুক্ত অনুসন্ধান” হিসেবে চিহ্নিত থাকবে। যেসব রানে অনুমান আছে সেগুলোর অনুমান থেকে যাবে।",
      transferCheckBtn: "উত্তর যাচাই করুন",
      transferCorrect: "সঠিক",
      transferIncorrect: "এখনো নয়",
      explainCorrectTitle: "হ্যাঁ, এটিই কারণ",
      explainIncorrectTitle: "এই রানের সাথে এটি মেলে না",
      recordSectionTitle: "পরীক্ষা সংরক্ষণ বা লোড করুন",
      exportJsonBtn: "এই রান রপ্তানি করুন (JSON)",
      importJsonLabel: "JSON ফাইল লোড করুন",
      importPasteLabel: "অথবা লেখাটি পেস্ট করুন",
      importPastePlaceholder: '{"schema":"tf-experiment/1",...}',
      importApplyBtn: "রেকর্ড পড়ুন",
      importedClaimHeading: "আপনার রান ও লোড করা রেকর্ড",
      compareTitle: "শেষ দুটি রানের তুলনা",
      compareWaitNote: "আরেকটি পরীক্ষা চালালে দুটি এখানে পাশাপাশি দেখা যাবে।",
      comparePredictionRow: "অনুমান",
      compareBehaviourRow: "ধাপগুলো যা করেছে",
      compareModeRow: "রানের ধরন",
      modePredictionLabel: "অনুমানসহ",
      hintTitle: "ইঙ্গিত",
      hintLockedReason: "অন্তত দুই ধাপের একটি রানের পরে সম্পূর্ণ ব্যাখ্যা খুলবে।",
      stepUnit: "ধাপ (t)",
      lossUnit: "ক্ষতি f(x, y)",
      codeTitle: "রেফারেন্স ধাপ (পাইথন)",
      inspectorPrefix: "মান, ধাপ",
      behaviourLabel: "ধাপগুলো যা করেছে",
      nearLabel: "রান যেখানে শেষ হয়েছে",
      lockedAfterObsNote:
        "এই পৃষ্ঠ, শুরু ও লার্নিং রেটের ফলাফল আপনি দেখেছেন, তাই এই অনুমান আর বদলানো যাবে না। নতুন অনুমানের জন্য এর একটি বদলান।",
      newAttemptBtn: "সেটিংসে যান",
      noPredictionNote:
        "এই পৃষ্ঠ, শুরু ও লার্নিং রেটের ফলাফল আপনি অনুমান ছাড়াই দেখেছেন, তাই এই রানগুলো অনুসন্ধান হিসেবে গণ্য। অনুমান করতে চাইলে তিনটির একটি বদলান।",
      explainHeading: "তুলনা ও ব্যাখ্যা",
      explainCompareTitle: "আপনার অনুমান ও ফলাফল",
      explainObservedLabel: "ফলাফল",
      explainCheckBtn: "ব্যাখ্যা যাচাই করুন",
      explainReflectionLabel: "কী শিখলেন? (ঐচ্ছিক)",
      explainReflectionPlaceholder: "নিজের ভাষায়",
      explainReflectionNote: "এটি মূল্যায়ন করা হয় না, এবং পৃষ্ঠা ছাড়লে সংরক্ষিত থাকে না।",
      stageLabels: ["অনুমান", "চালানো", "পর্যবেক্ষণ", "ব্যাখ্যা", "প্রয়োগ"],
      stageCompletedSr: "সম্পন্ন",
      workerStoppedTitle: "গণনা থেমে গেছে",
      workerInterruptedMsg: "গণনা সাড়া দেয়নি, তাই থামানো হয়েছে। যে ধাপগুলো দেখছেন সেগুলো আগেই হিসাব করা।",
      workerLoadFailedMsg: "এই ব্রাউজারে গণনা চালু করা যায়নি।",
      hiddenWarningTitle: "এটি এমন না-ও থাকতে পারে",
      importRejectedTitle: "রেকর্ডটি পড়া যায়নি",
      stageGroup: "এই পাঠের ধাপ",
      stageLocked: "এখনো খোলেনি",
      pathChartTitle: "পথ (x, y)",
      chartChoice: "দেখান",
      moveStart: "শুরুর বিন্দু সরান",
      moveHelp:
        "কোনো জায়গায় ট্যাপ বা ক্লিক করুন, বৃত্তটি টানুন, অথবা তীর-চিহ্ন দিয়ে সরান (বেশি সরাতে Shift)। “এই শুরু ব্যবহার করুন” না চাপা পর্যন্ত কিছু বদলাবে না।",
      moveKeeps: "এতে একটি নতুন চেষ্টা শুরু হবে। আপনার শেষ করা রান তালিকায় থাকবে।",
      moveApply: "এই শুরু ব্যবহার করুন",
      moveCancel: "বাতিল",
      moveHandle: "শুরুর বিন্দু। তীর-চিহ্ন দিয়ে সরান, Enter চাপলে ব্যবহার হবে, Escape চাপলে বাতিল।",
      settingsTitle: "পরীক্ষা সাজান",
      seedLabel: "বীজ",
      seedNote:
        "রেকর্ডের সাথে থাকে। এখানে গ্রেডিয়েন্ট ডিসেন্ট কোনো দৈব সংখ্যা ব্যবহার করে না, তাই বীজ ফলাফল বদলায় না।",
      readyNote: "চালানোর জন্য প্রস্তুত।",
      predictFirst: "আগে একটি অনুমান সংরক্ষণ করুন। তারপর চালাতে পারবেন।",
      computingNote: "হিসাব চলছে…",
      pausedNote: "থেমে আছে। শেষ করতে বাকি ধাপগুলো চালান।",
      toExplain: "ফলাফল ব্যাখ্যা করুন",
      toTransfer: "অনুশীলনে যান",
      runAgain: "আবার চালান",
      rewind: "ধাপ ০-এ ফিরুন",
      explainWait:
        "অন্তত দুই ধাপের একটি রানের পরে এখানে আপনার অনুমান ও ফলাফল পাশাপাশি দেখা যাবে, আর ধাপগুলো কেন এমন করল তা আপনি ব্যাখ্যা করবেন।",
      oneStepNote: "এক ধাপ থেকে বলা যায় না ধাপগুলো কী করে। ধাপের সংখ্যা ২ বা তার বেশি করে আবার চালান।",
      behaviourHidden: "রান শেষ হলে দেখা যাবে",
      runsTitle: "আপনার রানগুলো",
      runsNote: "শেষ করা রান অপরিবর্তিত থাকে। আবার দেখতে যেকোনোটি খুলুন।",
      currentAttempt: "বর্তমান চেষ্টা (শেষ হয়নি)",
      modeExplorationLabel: "মুক্ত অনুসন্ধান",
      recordTitle: "আগের একটি রানের রেকর্ড",
      recordHidden:
        "রেকর্ডে একটি ফলাফল এবং হয়তো একটি অনুমানও আছে। সেগুলো দেখানো হচ্ছে না, কারণ তাতে উত্তর জানা হয়ে যেতে পারে। আপনার বর্তমান চেষ্টা বদলায়নি।",
      recordOtherVersion: "এই পৃষ্ঠায় এটি আবার চালানো যায় না, তাই কেবল পড়া যাবে।",
      recordStart: "এই সেটিংস দিয়ে নিজে চেষ্টা করি",
      recordStarted: "রেকর্ডের সেটিংস বসানো হয়েছে। আগে আপনার নিজের অনুমান, তারপর আপনার রান।",
      recordClose: "রেকর্ড বন্ধ করুন",
      claimSame: "রেকর্ডের ফলাফল আপনার রানের সাথে মেলে: একই সমাপ্তি, একই ধাপসংখ্যা, একই পৃষ্ঠ ও একই সারাংশের মান।",
      claimDiffers:
        "রেকর্ডের ফলাফল আপনার রানের থেকে আলাদা। আপনার রান এখানেই হিসাব করা, তাই সেটিই ধরুন। এই অংশগুলো আলাদা:",
      claimFields: {
        end: "রান কীভাবে শেষ হয়েছে",
        steps: "ধাপের সংখ্যা",
        dataset: "রেকর্ডে উল্লেখ করা পৃষ্ঠ",
        summary: "সারাংশের মান",
      },
      claimRecordWord: "রেকর্ড",
      claimComputedWord: "এখানে হিসাব",
      restoringTitle: "আপনার সংরক্ষিত কাজ ফিরিয়ে আনা হচ্ছে",
      restoringNote: "এই ব্রাউজারে সংরক্ষিত রানগুলো আবার হিসাব করা হচ্ছে। একটু পরেই ল্যাবটি প্রস্তুত হবে।",
      restoreReportTitle: "কিছু সংরক্ষিত কাজ দেখানো হচ্ছে না",
      restoreUncomputed: (n) =>
        `${toLocaleDigits(String(n), "bn")}টি সংরক্ষিত রান আবার হিসাব করা যায়নি, কারণ গণনা চালু হয়নি। সেগুলো সংরক্ষিত থাকছে এবং গণনা আবার চালু হলে ফিরে আসবে।`,
      restoreRefused: (n) =>
        `${toLocaleDigits(String(n), "bn")}টি সংরক্ষিত রান বাদ দেওয়া হয়েছে, কারণ সেগুলো আগের কাজের সাথে মেলে না, যেমন এমন সেটিংসের দ্বিতীয় অনুমান যার ফলাফল আগেই দেখা হয়েছিল।`,
      unsavedNote: "এই ব্রাউজার আপনার কাজ সংরক্ষণ করেনি, তাই পুনরায় লোড করলে শুরু থেকে শুরু হবে।",
      retentionNote:
        "এই ব্রাউজার আপনার সবচেয়ে নতুন ১২টি রান ও প্রথম সম্পূর্ণ চক্রটি রাখে। পুরোনো রান বাদ যায়, তবে সেগুলোর সেটিংসের জন্য আপনার অনুমান লক করা থাকে।",
      settledElsewhereTitle: "অন্য একটি ট্যাবে আগেই চালানো হয়েছে",
      settledElsewherePredicted:
        "এই সেটিংস এই ব্রাউজারের অন্য একটি ট্যাবে আগে চালানো হয়েছে। সেই রানের আগে সেখানে দেওয়া অনুমানটিই রাখা হয়েছে এবং তা বদলানো যাবে না; এই ট্যাবের অনুমানটি ব্যবহার করা হয়নি।",
      settledElsewhereExplore:
        "এই সেটিংস এই ব্রাউজারের অন্য একটি ট্যাবে আগে, কোনো অনুমান ছাড়াই চালানো হয়েছে। এখানে এর রান মুক্ত অনুসন্ধান।",
      exercisesNotSaved: "অনুশীলনের উত্তর সংরক্ষিত হয় না: পুনরায় লোড করলে সেগুলো খালি থাকে।",
    },
  },
};
