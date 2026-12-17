import type { Behaviour, GradientDescentConfig, Surface } from "@tensorfoundry/kernels";
import { formatNumber, type Locale, toLocaleDigits } from "@tensorfoundry/ui";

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
}

export interface MechanismChoice {
  readonly id: string;
  readonly label: string;
  readonly feedback: string;
  readonly matches: boolean;
}

export interface ExplainChallenge {
  readonly prompt: string;
  readonly choices: readonly MechanismChoice[];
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
  readonly objectiveTitle: string;
  readonly objectiveBody: string;
  readonly misconceptionTitle: string;
  readonly misconceptionBody: string;
  readonly readingSummary: string;
  readonly backgroundSummary: string;
  readonly readingParagraphs: readonly string[];
  readonly advancedParagraphs: readonly string[];
  readonly surfaces: Readonly<Record<Surface, SurfaceMetadata>>;
  readonly presets: readonly NeutralPreset[];
  readonly behaviours: Readonly<Record<Behaviour, string>>;
  readonly hiddenWarning: string;
  readonly nearLabels: Readonly<Record<"minimum" | "saddle" | "none", string>>;
  readonly transferHeading: string;
  readonly transferIntro: string;
  readonly transferLockedNote: string;
  readonly transferQuestions: readonly TransferQuestion[];
  readonly labels: {
    readonly computedBadge: string;
    readonly precomputedBadge: string;
    readonly explorationBadge: string;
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
    readonly pathChartTitle: string;
    readonly chartTabLoss: string;
    readonly chartTabPath: string;
    readonly freeExploreLabel: string;
    readonly freeExploreHelp: string;
    readonly transferCheckBtn: string;
    readonly transferCorrect: string;
    readonly transferIncorrect: string;
    readonly recordSectionTitle: string;
    readonly exportJsonBtn: string;
    readonly importJsonLabel: string;
    readonly importPasteLabel: string;
    readonly importPastePlaceholder: string;
    readonly importApplyBtn: string;
    readonly importedHiddenNote: string;
    readonly importedReadOnlyNote: string;
    readonly importedClaimHeading: string;
    readonly importedClaimNote: string;
    readonly compareTitle: string;
    readonly compareWaitNote: string;
    readonly comparePredictionRow: string;
    readonly compareBehaviourRow: string;
    readonly compareModeRow: string;
    readonly modePredictionLabel: string;
    readonly modeExplorationLabel: string;
    readonly hintTitle: string;
    readonly hintLockedReason: string;
    readonly stepUnit: string;
    readonly lossUnit: string;
    readonly codeTitle: string;
    readonly inspectorPrefix: string;
    readonly inspectedStepNote: (step: number, completedSteps: number) => string;
    readonly workerStatsLabel: string;
    readonly snapshotsUnit: string;
    readonly behaviourLabel: string;
    readonly nearLabel: string;
    readonly pendingOutcome: string;
    readonly lockedAfterObsNote: string;
    readonly newAttemptBtn: string;
    readonly explainHeading: string;
    readonly explainCompareTitle: string;
    readonly explainOriginalPredLabel: string;
    readonly explainObservedLabel: string;
    readonly explainCheckBtn: string;
    readonly explainReflectionLabel: string;
    readonly explainReflectionPlaceholder: string;
    readonly explainReflectionNote: string;
    readonly stageLabels: readonly [string, string, string, string, string];
    readonly workerStoppedTitle: string;
    readonly workerInterruptedMsg: string;
    readonly workerLoadFailedMsg: string;
    readonly hiddenWarningTitle: string;
    readonly importRejectedTitle: string;
    readonly importLoadedTitle: string;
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
 * Compact Python reference snippets (<= 38 characters per line so no line clips horizontally at
 * 360..1440 px), paired with exact per-surface line numbers for B6 event-driven highlighting.
 */
const PY_CODE: Readonly<Record<Surface, { code: string; lines: SurfaceCodeLines }>> = {
  quadratic: {
    code: `def step_gd(x, y, eta):
    # f(x, y) = (x**2 + 25*y**2) / 2
    gx, gy = x, 25.0 * y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * (
        x_next**2 + 25.0 * y_next**2
    )
    return x_next, y_next, loss`,
    lines: { init: 2, grad: 3, update: 4, loss: 6 },
  },
  valley: {
    code: `def step_gd(x, y, eta):
    # ((1-x)**2 + 10*(y-x**2)**2)/2
    a, b = 1.0 - x, y - x * x
    gx = -a - 20.0 * x * b
    gy = 10.0 * b
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * (
        (1.0 - x_next)**2
        + 10.0 * (y_next - x_next**2)**2
    )
    return x_next, y_next, loss`,
    lines: { init: 2, grad: 4, update: 6, loss: 8 },
  },
  saddle: {
    code: `def step_gd(x, y, eta):
    # f(x, y) = (x**2 - y**2) / 2
    gx, gy = x, -y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * (x_next**2 - y_next**2)
    return x_next, y_next, loss`,
    lines: { init: 2, grad: 3, update: 4, loss: 6 },
  },
  "two-minima": {
    code: `def step_gd(x, y, eta):
    # (x**2 - 1)**2 / 4 + y**2 / 2
    a = x * x - 1.0
    gx, gy = x * a, y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = (
        0.25 * (x_next**2 - 1.0)**2
        + 0.5 * y_next**2
    )
    return x_next, y_next, loss`,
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
      "Interactive gradient descent laboratory (L05, PL-04): predict, compute in a float64 Web Worker, compare, explain curvature and stability on four surfaces, and diagnose diverging logs.",
    lessonCode: "L05 · PL-04",
    heading: "Gradient descent on surfaces",
    switchHref: "/bn/lessons/gradient-descent/",
    switchLabel: "বাংলা",
    statusHref: "/",
    objectiveTitle: "Learning objective (MA-05)",
    objectiveBody:
      "Predict and explain how learning rate η and local curvature L govern whether fixed-step gradient descent contracts smoothly, alternates while shrinking, cycles, stalls at a saddle, or grows out of bounds.",
    misconceptionTitle: "Common misconception to test",
    misconceptionBody:
      "“A larger learning rate always trains faster.” Along a quadratic curvature axis with eigenvalue L, the error flips sign once η > 1/L and grows in magnitude once η > 2/L.",
    readingSummary:
      "Every run executes the accepted float64 PL-04 kernel in a Web Worker. Follow the scientific cycle below: commit a prediction, run or step through the trajectory, compare your prediction with computed evidence, explain the mechanism, and then unlock transfer exercises.",
    backgroundSummary: "Background reading & Hessian curvature derivation (0 < ηλ < 1 … ηλ > 2)",
    readingParagraphs: [
      "Gradient descent shifts a parameter vector opposite to its local gradient: p_{t+1} = p_t − η · ∇f(p_t). Because the gradient points uphill, taking a sufficiently small step moves downhill on a smooth surface—provided the step does not overshoot the far wall of a steep valley.",
      "Watch both the loss curve and the 2D (x, y) contour path, and use Next step, Back, or the step scrubber to inspect how each individual update transforms position, gradient, and loss.",
    ],
    advancedParagraphs: [
      "Near a smooth minimum, a second-order Taylor expansion is governed by the Hessian matrix H of second partial derivatives. Along an eigendirection with positive curvature eigenvalue λ, one fixed-step update multiplies the error component by (1 − ηλ).",
      "For positive quadratic curvature λ: (1) 0 < ηλ < 1 gives smooth contraction without a sign flip; (2) ηλ = 1 eliminates that component in a single step; (3) 1 < ηλ < 2 gives alternating contraction (sign flips above 1/λ while amplitude shrinks); (4) ηλ = 2 gives undamped constant-amplitude alternation; and (5) ηλ > 2 gives alternating growth (divergence). With largest positive eigenvalue L, the quadratic stability boundary is η = 2/L. On nonlinear surfaces such as the curved valley or two minima, this Hessian bound applies locally near a stationary point and does not guarantee global convergence from arbitrary starts.",
    ],
    surfaces: {
      quadratic: {
        id: "quadratic",
        name: "Quadratic bowl",
        latex: "f(x, y) = \\frac{x^2 + 25y^2}{2}",
        spoken: "f of x and y equals x squared plus 25 y squared, all divided by 2.",
        summary:
          "Unique minimum at (0, 0). Eigenvalues are λx = 1 and λy = 25, so 1/L = 0.04 and 2/L = 0.08.",
        hints: [
          "Compare the two second derivatives: ∂²f/∂x² = 1 while ∂²f/∂y² = 25—so y responds 25 times as strongly to η as x does.",
          "Each step multiplies y by (1 − 25η). Check whether 25η is below 1, equal to 1, between 1 and 2, equal to 2, or above 2.",
          "Sign flips begin once η > 1/L = 0.04, while divergence begins once η > 2/L = 0.08.",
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
        hints: [
          "The valley floor curves along y = x², with steep walls perpendicular to the curve and a gentle slope along the floor.",
          "Because the gradient points nearly perpendicular to the curved floor, fixed-step updates zig-zag between the two walls while advancing slowly toward (1, 1).",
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
        hints: [
          "Compute both partial derivatives: gx = x pulls x toward 0, while gy = −y pushes y away from 0 whenever y ≠ 0.",
          "At (0, 0) itself, ∇f(0, 0) = (0, 0), so fixed-step gradient descent stays stationary there; any non-zero y₀ has negative curvature along y.",
          "With y₀ ≠ 0, each update multiplies y by (1 + η) > 1, so y grows geometrically even while x shrinks toward 0.",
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
        hints: [
          "The gradient along x is gx = x(x² − 1), which vanishes at x = −1, x = 0, and x = +1.",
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
    behaviours: {
      shrinks:
        "Steps were shrinking without repeated sign flips by the end of the run (on non-convex surfaces, steps can first accelerate across a flat region before shrinking)",
      "oscillates-shrinks": "Gradient flipped sign across steps while shrinking in magnitude",
      cycles: "Gradient alternated sign while keeping constant magnitude over the last 10 steps",
      grows: "Loss or gradient grew (or overflowed to non-finite) in the observed steps",
      stationary: "Starting gradient is exactly zero at this point; no movement occurred",
      undecided: "Observed steps are not sufficient to classify long-term settling",
    },
    hiddenWarning:
      "Note: local curvature indicates a non-shrinking direction (η ≥ 2/L or negative curvature) that may grow in later steps.",
    nearLabels: {
      minimum: "Near a local minimum",
      saddle: "Near a saddle point",
      none: "Not within 0.1 of a stationary point",
    },
    transferHeading: "Transfer exercises (L05)",
    transferIntro:
      "Apply curvature and stability reasoning to unfamiliar, non-preset training scenarios without re-running the model.",
    transferLockedNote:
      "Complete at least one predicted experiment above (Predict → Run → Observe & Explain) to unlock the transfer exercises.",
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
      },
      {
        id: "q-diagnose-log",
        prompt:
          "Inspect this precomputed training log from a steep quadratic loss f(x, y) = (x² + 25y²)/2 starting at (5, 1) with η = 0.09. What is the best first engineering fix?",
        contextTable: {
          provenance: "precomputed",
          provenanceLabel: "Precomputed",
          provenanceSource:
            "Generated by scripts/verify_lesson_examples.py using PL-04 v1.1.0 (quadratic, x0 = 5, y0 = 1, η = 0.09, seed = 0).",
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
      },
    ],
    labels: {
      computedBadge: "Computed",
      precomputedBadge: "Precomputed",
      explorationBadge: "Exploration",
      computedNote:
        "Computed live in float64 by @tensorfoundry/kernels (PL-04 v1.1.0) inside an isolated Web Worker.",
      surfaceLegend: "Surface",
      presetsLegend: "Neutral starting configurations",
      lrLabel: "Learning rate (η)",
      x0Label: "Start x₀",
      y0Label: "Start y₀",
      stepsLabel: "Planned steps",
      seekLabel: "Scrub computed step",
      cancelBtn: "Cancel run",
      retryWorkerBtn: "Reset & retry worker",
      precomputedFallbackTitle: "Precomputed reference example (worker unavailable)",
      precomputedFallbackNote:
        "The live Web Worker could not run in this browser context. Precomputed reference (scripts/verify_lesson_examples.py, PL-04 v1.1.0, quadratic, (5, 1), η = 0.09, steps 0–4): loss grows 25.0000 → 29.8825 → 39.0894 → 54.7821 → 80.3840.",
      lossChartTitle: "Loss vs. step",
      pathChartTitle: "2D path (x, y)",
      chartTabLoss: "Loss vs. step",
      chartTabPath: "2D path (x, y)",
      freeExploreLabel: "Free exploration mode",
      freeExploreHelp:
        "Unlocked after completing one full predicted learning cycle. Runs without a prediction are labelled Exploration.",
      transferCheckBtn: "Check answer",
      transferCorrect: "Correct.",
      transferIncorrect: "Not quite — check how η relates to 1/L and 2/L.",
      recordSectionTitle: "Experiment record (tf-experiment/1)",
      exportJsonBtn: "Export JSON",
      importJsonLabel: "Import JSON file",
      importPasteLabel: "Or paste tf-experiment/1 JSON",
      importPastePlaceholder: '{"schema":"tf-experiment/1",...}',
      importApplyBtn: "Validate & load record",
      importedHiddenNote:
        "Imported experiment loaded. Its stored summary stays hidden until you record your own prediction and recompute locally.",
      importedReadOnlyNote:
        "Imported record uses another kernel version and is shown read-only (cannot be re-executed here).",
      importedClaimHeading: "Unverified claim from imported record",
      importedClaimNote:
        "Compare the imported file's claimed summary below against your locally computed result above.",
      compareTitle: "Compare completed runs (computed)",
      compareWaitNote:
        "Complete a second distinct run to compare two computed trajectories side by side.",
      comparePredictionRow: "Original prediction",
      compareBehaviourRow: "Observed behaviour",
      compareModeRow: "Run mode",
      modePredictionLabel: "Predicted",
      modeExplorationLabel: "Exploration",
      hintTitle: "Hint ladder",
      hintLockedReason:
        "Complete a predicted run of at least 2 steps (or a stationary/overflow stop) before revealing the run-scoped explanation.",
      stepUnit: "Step (t)",
      lossUnit: "Loss f(x, y)",
      codeTitle: "Reference step (Python)",
      inspectorPrefix: "Computed state · step",
      inspectedStepNote: (step, completed) =>
        `Inspecting historical step ${step} of a completed ${completed}-step run. Completed-run summary and explanation remain visible below.`,
      workerStatsLabel: "Worker runtime",
      snapshotsUnit: "snapshots",
      behaviourLabel: "Observed behaviour",
      nearLabel: "Stationary proximity",
      pendingOutcome: "Hidden until run ends",
      lockedAfterObsNote:
        "Original prediction is preserved after observing results and cannot be rewritten retroactively.",
      newAttemptBtn: "New prediction attempt (resets to step 0)",
      explainHeading: "Observe, compare & explain",
      explainCompareTitle: "Prediction vs. computed evidence",
      explainOriginalPredLabel: "Your original prediction",
      explainObservedLabel: "Computed outcome",
      explainCheckBtn: "Check explanation",
      explainReflectionLabel: "Post-experiment reflection (optional, stored separately)",
      explainReflectionPlaceholder:
        "In your own words, what changed in your mental model after observing this run?",
      explainReflectionNote:
        "Free-text reflections are never auto-graded and never overwrite your original prediction.",
      stageLabels: ["1. Predict", "2. Run", "3. Observe", "4. Explain", "5. Transfer"],
      workerStoppedTitle: "Computation stopped",
      workerInterruptedMsg:
        "The worker timed out and was stopped to keep the page responsive. Use Reset & retry worker to start a fresh worker.",
      workerLoadFailedMsg:
        "The live Web Worker failed to start. Use Reset & retry worker, or inspect the precomputed example below.",
      hiddenWarningTitle: "Hidden non-shrinking direction",
      importRejectedTitle: "Import rejected",
      importLoadedTitle: "Record loaded",
    },
  },
  bn: {
    locale: "bn",
    pageTitle: "L05 · গ্রেডিয়েন্ট ডিসেন্ট | TensorFoundry",
    metaDescription:
      "ইন্টারেক্টিভ গ্রেডিয়েন্ট ডিসেন্ট ল্যাবরেটরি (L05, PL-04): অনুমান করুন, বিচ্ছিন্ন ওয়েব ওয়ার্কারে float64 গণনা চালান, তুলনা ও ব্যাখ্যা করুন এবং চারটি পৃষ্ঠে লার্নিং রেট ও বক্রতার প্রভাব বিশ্লেষণ করুন।",
    lessonCode: "L05 · PL-04",
    heading: "পৃষ্ঠের ওপর গ্রেডিয়েন্ট ডিসেন্ট",
    switchHref: "/en/lessons/gradient-descent/",
    switchLabel: "English",
    statusHref: "/",
    objectiveTitle: "শিখন উদ্দেশ্য (MA-05)",
    objectiveBody:
      "লার্নিং রেট η এবং স্থানীয় বক্রতা L কীভাবে নির্ধারণ করে যে নির্দিষ্ট-ধাপের গ্রেডিয়েন্ট ডিসেন্ট মসৃণভাবে ছোট হবে, চিহ্ন বদলে ছোট হবে, চক্রে আটকাবে, স্যাডল বিন্দুতে থামবে, নাকি সীমা ছাড়িয়ে বেড়ে যাবে—তা অনুমান ও ব্যাখ্যা করা।",
    misconceptionTitle: "যাচাইযোগ্য প্রচলিত ভ্রান্ত ধারণা",
    misconceptionBody:
      "“বড় লার্নিং রেট মানেই সবসময় দ্রুত শেখা।” কোনো ধনাত্মক দ্বিঘাত বক্রতার অক্ষে আইগেনমান L হলে, η > 1/L হলেই ত্রুটির চিহ্ন উল্টাতে শুরু করে এবং η > 2/L হলে প্রতিটি ধাপে ত্রুটির মান বড় হতে থাকে।",
    readingSummary:
      "প্রতিটি পরীক্ষা বিচ্ছিন্ন ওয়েব ওয়ার্কারে গৃহীত float64 PL-04 কার্নেল চালায়। নিচের বৈজ্ঞানিক ধাপ অনুসরণ করুন: অনুমান সংরক্ষণ করুন, পরীক্ষা চালান বা এক ধাপ করে দেখুন, ফলাফলের সাথে অনুমান তুলনা করুন, কারণ ব্যাখ্যা করুন এবং তারপর প্রয়োগমূলক অনুশীলন খুলুন।",
    backgroundSummary: "মূল ধারণা ও হেসিয়ান বক্রতার বিশ্লেষণ (0 < ηλ < 1 … ηλ > 2)",
    readingParagraphs: [
      "গ্রেডিয়েন্ট ডিসেন্ট প্রতিটি ধাপে স্থানীয় গ্রেডিয়েন্টের বিপরীত দিকে প্যারামিটার পরিবর্তন করে: p_{t+1} = p_t − η · ∇f(p_t)। যেহেতু গ্রেডিয়েন্ট ওপরের দিকে নির্দেশ করে, তাই উপযুক্ত ছোট ধাপ নিলে মসৃণ ক্ষতির মান কমে—যদি না ধাপটি খাড়া উপত্যকার অপর পাড় ছাড়িয়ে যায়।",
      "ক্ষতির গ্রাফ ও দ্বিমাত্রিক (x, y) সমোন্নতি রেখার গতিপথ একসাথে দেখুন এবং পরবর্তী ধাপ, আগের ধাপ বা ধাপ স্লাইডার ব্যবহার করে প্রতিটি ধাপের অবস্থান, গ্রেডিয়েন্ট ও ক্ষতি যাচাই করুন।",
    ],
    advancedParagraphs: [
      "কোনো মসৃণ ন্যূনতম বিন্দুর কাছে দ্বিতীয়-ক্রমের টেলর সম্প্রসারণ হেসিয়ান ম্যাট্রিক্স H দ্বারা নিয়ন্ত্রিত হয়। ধনাত্মক বক্রতা আইগেনমান λ বরাবর প্রতিটি নির্দিষ্ট-ধাপের আপডেট ত্রুটিকে (1 − ηλ) গুণ করে।",
      "ধনাত্মক দ্বিঘাত বক্রতা λ-এর জন্য: (১) 0 < ηλ < 1 হলে চিহ্ন না বদলে মসৃণভাবে ছোট হয়; (২) ηλ = 1 হলে এক ধাপেই সেই অক্ষের ত্রুটি শূন্য হয়; (৩) 1 < ηλ < 2 হলে প্রতি ধাপে চিহ্ন বদলে ছোট হতে থাকে (1/λ-এর ওপরে চিহ্ন উল্টায়); (৪) ηλ = 2 হলে সমান বিস্তারে দুলতে থাকে; এবং (৫) ηλ > 2 হলে চিহ্ন বদলে ক্রমাগত বড় হতে থাকে। সর্বোচ্চ ধনাত্মক আইগেনমান L হলে স্থিতিশীলতার সীমা η = 2/L। সরু উপত্যকা বা দুই ন্যূনতমের মতো অরৈখিক পৃষ্ঠে এই সীমা কেবল ন্যূনতম বিন্দুর কাছাকাছি স্থানীয়ভাবে প্রযোজ্য, সব শুরুর বিন্দুর জন্য নয়।",
    ],
    surfaces: {
      quadratic: {
        id: "quadratic",
        name: "দ্বিঘাত বাটি",
        latex: "f(x, y) = \\frac{x^2 + 25y^2}{2}",
        spoken: "এফ অফ এক্স এবং ওয়াই সমান এক্স স্কয়ার যোগ পঁচিশ ওয়াই স্কয়ার, ভাগ দুই।",
        summary:
          "একক ন্যূনতম বিন্দু (০, ০)-এ। আইগেনমান λx = ১ এবং λy = ২৫, ফলে 1/L = ০.০৪ এবং 2/L = ০.০৮।",
        hints: [
          "দুই অক্ষের দ্বিতীয় অন্তরজ তুলনা করুন: ∂²f/∂x² = ১ কিন্তু ∂²f/∂y² = ২৫—তাই y অক্ষ η-এর প্রতি ২৫ গুণ বেশি সংবেদনশীল।",
          "প্রতি ধাপে y-কে (১ − ২৫η) দিয়ে গুণ করা হয়। ২৫η মানটি ১-এর কম, ১-এর সমান, ১ ও ২-এর মাঝে, ২-এর সমান, নাকি ২-এর বেশি তা পরীক্ষা করুন।",
          "η > 1/L = ০.০৪ হলেই চিহ্ন উল্টাতে শুরু করে, আর η > 2/L = ০.০৮ হলে মান বড় হতে শুরু করে।",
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
        hints: [
          "উপত্যকার তলদেশ y = x² বরাবর বাঁকানো; তলদেশের লম্ব দিকে দেয়াল খুব খাড়া কিন্তু তলদেশ বরাবর ঢাল মৃদু।",
          "গ্রেডিয়েন্ট প্রায় খাড়া দেয়ালের দিকে থাকায় নির্দিষ্ট-ধাপের আপডেট দুই দেয়ালের মাঝে আঁকাবাঁকা দুলতে দুলতে (১, ১)-এর দিকে ধীরগতিতে এগোয়।",
          "(১, ১) বিন্দুতে সর্বোচ্চ হেসিয়ান আইগেনমান L ≈ ৫০.৮, ফলে স্থানীয় স্থিতিশীলতার সীমা প্রায় 2/L ≈ ০.০৩৯৪; অন্য বিন্দুতে অরৈখিক বক্রতা ভিন্ন হয়।",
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
        hints: [
          "আংশিক অন্তরজ দেখুন: gx = x মান x-কে ০-এর দিকে টানে, কিন্তু y ≠ ০ হলে gy = −y মান y-কে ০ থেকে দূরে ঠেলে দেয়।",
          "শুধু (০, ০) বিন্দুতেই ∇f(০, ০) = (০, ০) হওয়ায় সেখানে গতি থেমে থাকে; যেকোনো অশূন্য y₀-তে y বরাবর ঋণাত্মক বক্রতা আছে।",
          "y₀ ≠ ০ হলে প্রতি ধাপে y-কে (১ + η) > ১ দিয়ে গুণ করা হয়, ফলে x শূন্যের দিকে গেলেও y দ্রুত বাড়তে থাকে।",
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
        hints: [
          "x বরাবর গ্রেডিয়েন্ট gx = x(x² − ১), যা x = −১, x = ০ এবং x = +১ বিন্দুতে শূন্য হয়।",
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
    behaviours: {
      shrinks:
        "রানের শেষের দিকে বারবার চিহ্ন না বদলেই ধাপগুলো ছোট হয়েছে (অ-উত্তল পৃষ্ঠে সমতল অঞ্চলে ধাপ প্রথমে বেড়ে পরে ছোট হতে পারে)",
      "oscillates-shrinks": "ধাপে ধাপে গ্রেডিয়েন্টের চিহ্ন বদলেছে কিন্তু মান ছোট হয়েছে",
      cycles: "শেষ ১০ ধাপে সমান বিস্তারে চিহ্ন বদলে চক্রে আটকে ছিল",
      grows: "পর্যবেক্ষিত ধাপে ক্ষতি বা গ্রেডিয়েন্ট বেড়েছে (বা অসীম/অবৈধ হয়েছে)",
      stationary: "এই শুরুর বিন্দুতে গ্রেডিয়েন্ট শূন্য হওয়ায় কোনো সঞ্চালন ঘটেনি",
      undecided: "দীর্ঘমেয়াদি আচরণ নির্ণয়ের জন্য পর্যবেক্ষিত ধাপ যথেষ্ট নয়",
    },
    hiddenWarning:
      "সতর্কতা: স্থানীয় বক্রতা নির্দেশ করছে যে একটি দিকে ধাপ কমছে না (η ≥ 2/L বা ঋণাত্মক বক্রতা), যা পরবর্তী ধাপে বাড়তে পারে।",
    nearLabels: {
      minimum: "স্থানীয় ন্যূনতমের কাছাকাছি",
      saddle: "স্যাডল বিন্দুর কাছাকাছি",
      none: "কোনো স্থির বিন্দুর ০.১-এর মধ্যে নয়",
    },
    transferHeading: "প্রয়োগমূলক অনুশীলন (L05)",
    transferIntro:
      "মডেল পুনরায় না চালিয়েই নতুন, প্রিসেট-বহির্ভূত প্রশিক্ষণ পরিস্থিতিতে বক্রতা ও স্থিতিশীলতার ধারণা প্রয়োগ করুন।",
    transferLockedNote:
      "প্রয়োগমূলক অনুশীলন খুলতে ওপরে অন্তত একটি অনুমানভিত্তিক পরীক্ষা সম্পন্ন করুন (অনুমান → চালান → পর্যবেক্ষণ ও ব্যাখ্যা)।",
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
          "L = ১০০ হলে 1/L = ০.০১০-এর ওপরে চিহ্ন উল্টানো শুরু হয় এবং 2/L = ০.০২০-এর ওপরে অপসারণ শুরু হয়। η = ০.০১৫-এ (১ < ηL = ১.৫ < ২) গুণক ১ − ১০০(০.০১৫) = −০.৫ হওয়ায় প্রতি ধাপে চিহ্ন বদলে বিস্তার অর্ধেক হয়। η = ০.০০৫-এ চিহ্ন না বদলেই কমে, η = ০.০২০-এ চক্রে থাকে, আর η = ০.০৩০-এ দ্রুত বাড়ে।",
      },
      {
        id: "q-diagnose-log",
        prompt:
          "f(x, y) = (x² + ২৫y²)/২ পৃষ্ঠে (৫, ১) থেকে η = ০.০৯ দিয়ে এই পূর্ব-হিসাবকৃত প্রশিক্ষণ লগটি দেখুন। প্রথম প্রকৌশলগত সমাধান কী?",
        contextTable: {
          provenance: "precomputed",
          provenanceLabel: "পূর্ব-হিসাবকৃত",
          provenanceSource:
            "scripts/verify_lesson_examples.py দ্বারা PL-04 v1.1.0 (quadratic, x0 = ৫, y0 = ১, η = ০.০৯, বীজ = ০) থেকে তৈরি।",
          headers: ["ধাপ", "y স্থানাঙ্ক", "ক্ষতি f(x, y)"],
          rows: bnLogRows(),
        },
        options: [
          { id: "a", label: "অপ্টিমাইজার স্থির হতে আরও ৫০০ ধাপ চালান" },
          { id: "b", label: "খাড়া বক্রতা ছাড়িয়ে যাওয়ায় লার্নিং রেট 2/L-এর নিচে কমান" },
          { id: "c", label: "দোলন পেরিয়ে যেতে লার্নিং রেট আরও বাড়ান" },
          { id: "d", label: "কেবল র‍্যান্ডম বীজ পরিবর্তন করুন" },
        ],
        correctId: "b",
        explanation:
          "প্রতি ধাপে y-কে ১ − ২৫(০.০৯) = −১.২৫ দিয়ে গুণ করা হচ্ছে, ফলে চিহ্ন বদলে বিস্তার প্রতি ধাপে ২৫% বাড়ছে। বেশি ধাপ চালালে দ্রুত ওভারফ্লো হবে, আর PL-04 সম্পূর্ণ নির্ধারিত (কোনো দৈব সংখ্যা ব্যবহার করে না) বলে বীজ বদলালে কিছুই বদলায় না। η-কে 2/L = ০.০৮-এর নিচে নামালে |১ − ηL| < ১ হয়।",
      },
    ],
    labels: {
      computedBadge: "হিসাবকৃত",
      precomputedBadge: "পূর্ব-হিসাবকৃত",
      explorationBadge: "মুক্ত অনুসন্ধান",
      computedNote:
        "বিচ্ছিন্ন ওয়েব ওয়ার্কারে @tensorfoundry/kernels (PL-04 v1.1.0) দ্বারা সরাসরি float64-এ হিসাবকৃত।",
      surfaceLegend: "পৃষ্ঠ নির্বাচন",
      presetsLegend: "নিরপেক্ষ শুরুর সেটিংস",
      lrLabel: "লার্নিং রেট (η)",
      x0Label: "শুরু x₀",
      y0Label: "শুরু y₀",
      stepsLabel: "পরিকল্পিত ধাপ",
      seekLabel: "হিসাবকৃত ধাপে যান",
      cancelBtn: "রান বাতিল",
      retryWorkerBtn: "রিসেট করে ওয়ার্কার পুনরায় চালু করুন",
      precomputedFallbackTitle: "পূর্ব-হিসাবকৃত উদাহরণ (ওয়ার্কার অনুপলব্ধ)",
      precomputedFallbackNote:
        "এই ব্রাউজার পরিবেশে লাইভ ওয়েব ওয়ার্কার চালু করা যায়নি। পূর্ব-হিসাবকৃত রেফারেন্স (scripts/verify_lesson_examples.py, PL-04 v1.1.0, দ্বিঘাত, (৫, ১), η = ০.০৯, ধাপ ০–৪): ক্ষতি ২৫.০০০০ → ২৯.৮৮২৫ → ৩৯.০৮৯৪ → ৫৪.৭৮২১ → ৮০.৩৮৪০।",
      lossChartTitle: "ক্ষতি বনাম ধাপ",
      pathChartTitle: "দ্বিমাত্রিক গতিপথ (x, y)",
      chartTabLoss: "ক্ষতি বনাম ধাপ",
      chartTabPath: "দ্বিমাত্রিক গতিপথ",
      freeExploreLabel: "মুক্ত অনুসন্ধান মোড",
      freeExploreHelp:
        "একটি পূর্ণ অনুমানভিত্তিক শিখনচক্র সম্পন্ন হওয়ায় এটি খুলেছে। অনুমান ছাড়া চালানো রানগুলো মুক্ত অনুসন্ধান হিসেবে চিহ্নিত হবে।",
      transferCheckBtn: "উত্তর যাচাই করুন",
      transferCorrect: "সঠিক।",
      transferIncorrect: "আবার দেখুন — η কীভাবে 1/L ও 2/L-এর সাথে সম্পর্কিত তা যাচাই করুন।",
      recordSectionTitle: "পরীক্ষার রেকর্ড (tf-experiment/1)",
      exportJsonBtn: "JSON রপ্তানি",
      importJsonLabel: "JSON ফাইল আমদানি",
      importPasteLabel: "অথবা tf-experiment/1 JSON পেস্ট করুন",
      importPastePlaceholder: '{"schema":"tf-experiment/1",...}',
      importApplyBtn: "যাচাই ও লোড করুন",
      importedHiddenNote:
        "আমদানিকৃত পরীক্ষা লোড হয়েছে। আপনি নিজে অনুমান করে স্থানীয়ভাবে গণনা না করা পর্যন্ত এর সংরক্ষিত ফলাফল লুকানো থাকবে।",
      importedReadOnlyNote: "আমদানিকৃত রেকর্ডটি ভিন্ন কার্নেল সংস্করণের হওয়ায় কেবল পড়ার জন্য দেখানো হচ্ছে।",
      importedClaimHeading: "আমদানিকৃত রেকর্ডের অযাচাইকৃত দাবি",
      importedClaimNote:
        "নিচের আমদানিকৃত ফাইলের দাবি করা ফলাফলকে ওপরের স্থানীয়ভাবে হিসাবকৃত ফলাফলের সাথে মিলিয়ে দেখুন।",
      compareTitle: "সম্পন্ন রানের তুলনা (হিসাবকৃত)",
      compareWaitNote: "পাশাপাশি তুলনা দেখতে আরেকটি ভিন্ন সেটিংসে রান সম্পন্ন করুন।",
      comparePredictionRow: "মূল অনুমান",
      compareBehaviourRow: "পর্যবেক্ষিত আচরণ",
      compareModeRow: "রানের ধরন",
      modePredictionLabel: "অনুমানভিত্তিক",
      modeExplorationLabel: "মুক্ত অনুসন্ধান",
      hintTitle: "ইঙ্গিতের ধাপ",
      hintLockedReason:
        "এই রানের সমাধান খুলতে অন্তত ২ ধাপের একটি অনুমানভিত্তিক রান (বা স্থির/ওভারফ্লো সমাপ্তি) সম্পন্ন করুন।",
      stepUnit: "ধাপ (t)",
      lossUnit: "ক্ষতি f(x, y)",
      codeTitle: "রেফারেন্স ধাপ (পাইথন)",
      inspectorPrefix: "হিসাবকৃত অবস্থা · ধাপ",
      inspectedStepNote: (step, completed) =>
        `সম্পন্ন হওয়া ${toLocaleDigits(String(completed), "bn")}-ধাপের রানের ঐতিহাসিক ধাপ ${toLocaleDigits(String(step), "bn")} দেখা হচ্ছে। সম্পন্ন রানের সারসংক্ষেপ ও ব্যাখ্যা নিচে অক্ষত আছে।`,
      workerStatsLabel: "ওয়ার্কার রানটাইম",
      snapshotsUnit: "স্ন্যাপশট",
      behaviourLabel: "পর্যবেক্ষিত আচরণ",
      nearLabel: "স্থির বিন্দুর নৈকট্য",
      pendingOutcome: "রান শেষ হওয়া পর্যন্ত লুকানো",
      lockedAfterObsNote: "ফলাফল দেখার পর মূল অনুমান সংরক্ষিত থাকে এবং পেছন থেকে বদলানো যায় না।",
      newAttemptBtn: "নতুন অনুমান চেষ্টা (ধাপ ০-এ রিসেট)",
      explainHeading: "পর্যবেক্ষণ, তুলনা ও ব্যাখ্যা",
      explainCompareTitle: "অনুমান বনাম হিসাবকৃত প্রমাণ",
      explainOriginalPredLabel: "আপনার মূল অনুমান",
      explainObservedLabel: "হিসাবকৃত ফলাফল",
      explainCheckBtn: "ব্যাখ্যা যাচাই করুন",
      explainReflectionLabel: "পরীক্ষা-পরবর্তী প্রতিফলন (ঐচ্ছিক, আলাদাভাবে সংরক্ষিত)",
      explainReflectionPlaceholder: "এই রানটি দেখার পর আপনার ধারণায় কী পরিবর্তন এলো তা নিজের ভাষায় লিখুন।",
      explainReflectionNote:
        "মুক্ত-লেখার প্রতিফলন স্বয়ংক্রিয়ভাবে নম্বর পায় না এবং কখনোই আপনার মূল অনুমান বদলায় না।",
      stageLabels: ["১. অনুমান", "২. রান", "৩. পর্যবেক্ষণ", "৪. ব্যাখ্যা", "৫. প্রয়োগ"],
      workerStoppedTitle: "গণনা থেমেছে",
      workerInterruptedMsg:
        "পৃষ্ঠা সচল রাখতে সময়সীমা পার হওয়ায় ওয়ার্কার থামানো হয়েছে। নতুন ওয়ার্কার চালু করতে রিসেট বাটন চাপুন।",
      workerLoadFailedMsg:
        "লাইভ ওয়েব ওয়ার্কার চালু করা যায়নি। পুনরায় চেষ্টা করুন অথবা নিচের পূর্ব-হিসাবকৃত উদাহরণ দেখুন।",
      hiddenWarningTitle: "লুকানো অস্থিতিশীল দিক",
      importRejectedTitle: "আমদানি প্রত্যাখ্যাত",
      importLoadedTitle: "রেকর্ড লোড হয়েছে",
    },
  },
};

/**
 * Generates a run-scoped explanation covering ONLY the active completed run's surface, learning
 * rate, start point, and observed behaviour—never disclosing untested learning rates (A2).
 */
export function buildScopedSolution(
  config: GradientDescentConfig,
  finalStep: number,
  finalX: number | null,
  finalY: number | null,
  finalLoss: number | null,
  behaviour: Behaviour,
  locale: Locale,
): string {
  const etaStr = toLocaleDigits(String(config.lr), locale);
  const x0Str = toLocaleDigits(String(config.x0), locale);
  const y0Str = toLocaleDigits(String(config.y0), locale);
  const stepStr = toLocaleDigits(String(finalStep), locale);
  const xStr = formatNumber(finalX, { digits: 4, locale });
  const yStr = formatNumber(finalY, { digits: 4, locale });
  const lossStr = formatNumber(finalLoss, { digits: 4, locale });

  if (config.surface === "quadratic") {
    const factorY = 1 - 25 * config.lr;
    const factorX = 1 - config.lr;
    const fyStr = formatNumber(factorY, { digits: 4, locale });
    const fxStr = formatNumber(factorX, { digits: 4, locale });
    const regimeEn =
      factorY > 0
        ? "Because 0 < 25η < 1, both x and y contract without flipping sign."
        : factorY === 0
          ? "Because 25η = 1 (1 − 25η = 0), y drops to 0 in one step while x contracts smoothly."
          : factorY > -1
            ? "Because 1 < 25η < 2 (−1 < 1 − 25η < 0), y flips sign every step while its magnitude shrinks."
            : factorY === -1
              ? "Because 25η = 2 (1 − 25η = −1), y alternates sign with constant amplitude."
              : "Because 25η > 2 (|1 − 25η| > 1), y flips sign and grows in magnitude on every step.";
    const regimeBn =
      factorY > 0
        ? "০ < ২৫η < ১ হওয়ায় x এবং y উভয়ই চিহ্ন না বদলে ছোট হয়।"
        : factorY === 0
          ? "২৫η = ১ (১ − ২৫η = ০) হওয়ায় এক ধাপেই y শূন্য হয় এবং x মসৃণভাবে ছোট হয়।"
          : factorY > -1
            ? "১ < ২৫η < ২ (−১ < ১ − ২৫η < ০) হওয়ায় প্রতি ধাপে y-এর চিহ্ন উল্টায় কিন্তু বিস্তার ছোট হতে থাকে।"
            : factorY === -1
              ? "২৫η = ২ (১ − ২৫η = −১) হওয়ায় y সমান বিস্তারে দুই পাশে দুলতে থাকে।"
              : "২৫η > ২ (|১ − ২৫η| > ১) হওয়ায় প্রতি ধাপে y-এর চিহ্ন বদলে মান আরও বড় হয়।";
    return locale === "bn"
      ? `এই রানে (${stepStr} ধাপ, শুরু (${x0Str}, ${y0Str}), η = ${etaStr}) x প্রতি ধাপে (${fxStr}) এবং y প্রতি ধাপে (${fyStr}) গুণ হয়েছে। ${regimeBn} শেষ অবস্থান (${xStr}, ${yStr}) এবং ক্ষতি ${lossStr}।`
      : `In this run (${stepStr} steps from (${x0Str}, ${y0Str}) at η = ${etaStr}), x is multiplied by ${fxStr} and y by ${fyStr} each step. ${regimeEn} Final state: (${xStr}, ${yStr}), loss ${lossStr}.`;
  }

  if (config.surface === "saddle") {
    return locale === "bn"
      ? `স্যাডল পৃষ্ঠে (${stepStr} ধাপ, শুরু (${x0Str}, ${y0Str}), η = ${etaStr}) x প্রতি ধাপে (১ − η) গুণে ছোট হয় এবং y প্রতি ধাপে (১ + η) গুণে বাড়ে (যদি y₀ ≠ ০ হয়)। শেষ অবস্থান (${xStr}, ${yStr}), ক্ষতি ${lossStr}।`
      : `On the saddle surface (${stepStr} steps from (${x0Str}, ${y0Str}) at η = ${etaStr}), x multiplies by (1 − η) toward 0 while any non-zero y multiplies by (1 + η) > 1 away from 0. Final state: (${xStr}, ${yStr}), loss ${lossStr}.`;
  }

  if (config.surface === "valley") {
    return locale === "bn"
      ? `বাঁকানো উপত্যকায় (${stepStr} ধাপ, শুরু (${x0Str}, ${y0Str}), η = ${etaStr}) পর্যবেক্ষিত আচরণ: ${LESSON_COPY.bn.behaviours[behaviour]}। খাড়া দেয়াল ও বাঁকানো তলদেশের কারণে স্থানীয় বক্রতা অবস্থানভেদে বদলায়। শেষ অবস্থান (${xStr}, ${yStr}), ক্ষতি ${lossStr}।`
      : `In the curved valley (${stepStr} steps from (${x0Str}, ${y0Str}) at η = ${etaStr}), observed behaviour is: ${LESSON_COPY.en.behaviours[behaviour]}. Steep walls perpendicular to y = x² constrain the stable step size while nonlinear curvature changes along the path. Final state: (${xStr}, ${yStr}), loss ${lossStr}.`;
  }

  return locale === "bn"
    ? `দুই ন্যূনতম পৃষ্ঠে (${stepStr} ধাপ, শুরু (${x0Str}, ${y0Str}), η = ${etaStr}) গ্রেডিয়েন্ট gx = x(x² − ১)। শেষ অবস্থান (${xStr}, ${yStr}) এবং ক্ষতি ${lossStr}।`
    : `On the two-minima surface (${stepStr} steps from (${x0Str}, ${y0Str}) at η = ${etaStr}), the horizontal gradient is gx = x(x² − 1). Observed final state: (${xStr}, ${yStr}), loss ${lossStr}.`;
}

/**
 * Builds the deterministic, evidence-backed Explain step challenge for a completed run (A4).
 * Each choice carries specific scientific feedback grounded in η, gradient, curvature, and outcome.
 */
export function buildExplainChallenge(
  config: GradientDescentConfig,
  behaviour: Behaviour,
  locale: Locale,
): ExplainChallenge {
  if (config.surface === "quadratic") {
    const etaL = 25 * config.lr;
    const isStationary = behaviour === "stationary";
    const isSmooth = !isStationary && etaL <= 1;
    const isAltShrink = !isStationary && etaL > 1 && etaL < 2;
    const isCycle = !isStationary && etaL === 2;
    const isGrow = !isStationary && etaL > 2;
    const etaLStr = formatNumber(etaL, { digits: 3, locale });
    const fYStr = formatNumber(1 - etaL, { digits: 3, locale });

    if (locale === "bn") {
      return {
        prompt: `দ্বিঘাত বাটিতে (L = ২৫, η = ${toLocaleDigits(String(config.lr), "bn")}) এই আচরণের মূল গাণিতিক কারণ কোনটি?`,
        choices: [
          {
            id: "smooth",
            label: "০ < ηL ≤ ১ হওয়ায় (১ − ηL ≥ ০) চিহ্ন না বদলেই ত্রুটি কমেছে",
            matches: isSmooth,
            feedback: isSmooth
              ? `সঠিক! এখানে ηL = ${etaLStr} ≤ ১ এবং গুণক (১ − ηL) = ${fYStr} ≥ ০, তাই y চিহ্ন না বদলে ০-এর দিকে গেছে।`
              : `এই রানের সাথে মিলছে না: এখানে ηL = ${etaLStr} এবং গুণক (১ − ηL) = ${fYStr}।`,
          },
          {
            id: "alt-shrink",
            label: "১ < ηL < ২ হওয়ায় প্রতি ধাপে চিহ্ন বদলেছে কিন্তু |১ − ηL| < ১ থাকায় বিস্তার কমেছে",
            matches: isAltShrink,
            feedback: isAltShrink
              ? `সঠিক! এখানে ηL = ${etaLStr} (১ ও ২-এর মাঝে) এবং গুণক ${fYStr}, তাই চিহ্ন উল্টালেও বিস্তার কমেছে।`
              : `এই রানের সাথে মিলছে না: এখানে ηL = ${etaLStr} এবং গুণক ${fYStr}।`,
          },
          {
            id: "cycle-or-grow",
            label: "ηL ≥ ২ হওয়ায় |১ − ηL| ≥ ১ হয়েছে, ফলে দোলন থামেনি বা ক্রমাগত বেড়েছে",
            matches: isCycle || isGrow,
            feedback:
              isCycle || isGrow
                ? `সঠিক! এখানে ηL = ${etaLStr} ≥ ২ এবং গুণক ${fYStr}, ফলে y-এর বিস্তার কমেনি বরং স্থির চক্রে থেকেছে বা বেড়েছে।`
                : `এই রানের সাথে মিলছে না: এখানে ηL = ${etaLStr} < ২ হওয়ায় |১ − ηL| < ১ আছে।`,
          },
          {
            id: "stationary",
            label: "শুরুর বিন্দুতে গ্রেডিয়েন্ট শূন্য ছিল, তাই কোনো আপডেট ঘটেনি",
            matches: isStationary,
            feedback: isStationary
              ? "সঠিক! শুরুর বিন্দুতে ∇f = (০, ০) হওয়ায় আপডেট শূন্য হয়েছে।"
              : "এই রানে শুরুর বিন্দুতে গ্রেডিয়েন্ট অশূন্য ছিল, তাই অবস্থান পরিবর্তিত হয়েছে।",
          },
        ],
      };
    }

    return {
      prompt: `On the quadratic bowl (steep curvature L = 25, η = ${config.lr}), which mechanism explains the observed trajectory?`,
      choices: [
        {
          id: "smooth",
          label: "0 < ηL ≤ 1, so (1 − ηL) ≥ 0 contracts y without flipping its sign",
          matches: isSmooth,
          feedback: isSmooth
            ? `Correct. Here ηL = ${etaLStr} ≤ 1 gives multiplier 1 − ηL = ${fYStr} ≥ 0, so y contracts smoothly without sign flips.`
            : `Not for this run: here ηL = ${etaLStr} gives multiplier 1 − ηL = ${fYStr}.`,
        },
        {
          id: "alt-shrink",
          label:
            "1 < ηL < 2, so (1 − ηL) is negative with magnitude below 1 (alternating contraction)",
          matches: isAltShrink,
          feedback: isAltShrink
            ? `Correct. Here ηL = ${etaLStr} lies strictly between 1 and 2, so multiplier ${fYStr} flips the sign of y every step while shrinking its magnitude.`
            : `Not for this run: here ηL = ${etaLStr} gives multiplier ${fYStr}.`,
        },
        {
          id: "cycle-or-grow",
          label:
            "ηL ≥ 2, so |1 − ηL| ≥ 1 prevents contraction (constant cycling or growing divergence)",
          matches: isCycle || isGrow,
          feedback:
            isCycle || isGrow
              ? `Correct. Here ηL = ${etaLStr} ≥ 2 gives multiplier ${fYStr} with |1 − ηL| ≥ 1, so the error cannot shrink along y.`
              : `Not for this run: here ηL = ${etaLStr} < 2, so |1 − ηL| < 1 along y.`,
        },
        {
          id: "stationary",
          label: "The gradient is exactly zero at the starting point, so every update is zero",
          matches: isStationary,
          feedback: isStationary
            ? "Correct. At (0, 0), ∇f = (0, 0) so p_{t+1} = p_t."
            : "Not for this run: the starting gradient was non-zero and the point moved.",
        },
      ],
    };
  }

  if (config.surface === "saddle") {
    const isStationary = behaviour === "stationary";
    const escapesY = !isStationary && config.y0 !== 0;
    const onlyX = !isStationary && config.y0 === 0;
    return locale === "bn"
      ? {
          prompt: "স্যাডল পৃষ্ঠে f(x, y) = (x² − y²)/২ এই আচরণের কারণ কোনটি?",
          choices: [
            {
              id: "neg-curv",
              label: "y বরাবর ঋণাত্মক বক্রতা (λy = −১) থাকায় অশূন্য y প্রতি ধাপে (১ + η) গুণে বাড়ে",
              matches: escapesY,
              feedback: escapesY
                ? "সঠিক! y₀ ≠ ০ হওয়ায় gy = −y নিচের দিকে ঠেলে দেয় এবং |y| প্রতি ধাপে (১ + η) গুণে বাড়ে।"
                : "এই রানে y₀ = ০ ছিল, তাই y অক্ষ বরাবর পালানোর উপাদান ছিল না।",
            },
            {
              id: "ridge-in",
              label: "y₀ = ০ হওয়ায় কেবল x অক্ষ বরাবর ধনাত্মক বক্রতা (λx = +১) x-কে স্যাডলের দিকে টেনেছে",
              matches: onlyX,
              feedback: onlyX
                ? "সঠিক! y₀ = ০ থাকায় y শূন্যই থাকে এবং x প্রতি ধাপে (১ − η) গুণে স্যাডল বিন্দু (০, ০)-এর দিকে নামে।"
                : "এই রানে y₀ ≠ ০ ছিল, ফলে y অক্ষ বরাবর ঋণাত্মক বক্রতা সক্রিয় হয়েছে।",
            },
            {
              id: "stationary",
              label: "শুরুর বিন্দু (০, ০)-এ ∇f = (০, ০) হওয়ায় গতিপথ নড়েনি",
              matches: isStationary,
              feedback: isStationary
                ? "সঠিক! (০, ০) বিন্দুতে গ্রেডিয়েন্ট শূন্য হওয়ায় কোনো সঞ্চালন ঘটেনি।"
                : "এই রানে শুরুর বিন্দুতে গ্রেডিয়েন্ট অশূন্য ছিল।",
            },
          ],
        }
      : {
          prompt: "On the saddle surface f(x, y) = (x² − y²)/2, what explains the observed path?",
          choices: [
            {
              id: "neg-curv",
              label:
                "Negative curvature along y (λy = −1) multiplies any non-zero y by (1 + η) > 1",
              matches: escapesY,
              feedback: escapesY
                ? "Correct. With y₀ ≠ 0, gy = −y pushes y downhill so |y| grows geometrically while x shrinks."
                : "Not for this run: y₀ = 0, so the negative-curvature y direction stayed at 0.",
            },
            {
              id: "ridge-in",
              label:
                "With y₀ = 0, positive curvature along x (λx = +1) pulls x directly into the saddle at (0, 0)",
              matches: onlyX,
              feedback: onlyX
                ? "Correct. Because y₀ = 0, gy stays 0 and x descends along the stable manifold into the saddle."
                : "Not for this run: y₀ was non-zero, activating the unstable y axis.",
            },
            {
              id: "stationary",
              label: "At (0, 0) itself, ∇f(0, 0) = (0, 0) so no step occurs",
              matches: isStationary,
              feedback: isStationary
                ? "Correct. Both partial derivatives vanish at (0, 0)."
                : "Not for this run: the starting gradient was non-zero.",
            },
          ],
        };
  }

  // Valley & Two-minima nonlinear surfaces
  const isGrows = behaviour === "grows";
  const isStationary = behaviour === "stationary";
  const isSettling = !isGrows && !isStationary;
  return locale === "bn"
    ? {
        prompt: "এই অরৈখিক পৃষ্ঠে পর্যবেক্ষিত গতিপথের মূল ব্যাখ্যা কোনটি?",
        choices: [
          {
            id: "nonlinear-settle",
            label: "স্থানীয় বক্রতার সাপেক্ষে η যথেষ্ট ছোট হওয়ায় ধাপগুলো স্থানীয় ন্যূনতমের উপত্যকায় নেমেছে",
            matches: isSettling,
            feedback: isSettling
              ? "সঠিক! অরৈখিক পৃষ্ঠে বক্রতা অবস্থানভেদে বদলায়; এই শুরুর বিন্দু ও η-এ আপডেটগুলো স্থিতিশীল সীমার ভেতরে ছিল।"
              : "এই রানে গতিপথ স্থিতিশীলভাবে নামেনি।",
          },
          {
            id: "nonlinear-diverge",
            label: "খাড়া অরৈখিক গ্রেডিয়েন্টের তুলনায় η বড় হওয়ায় ধাপ অপর পাড় ছাড়িয়ে বেড়েছে বা ওভারফ্লো হয়েছে",
            matches: isGrows,
            feedback: isGrows
              ? "সঠিক! অরৈখিক পৃষ্ঠে বড় ঢাল বা খাড়া দেয়াল বরাবর η স্থানীয় স্থিতিশীলতার সীমা ছাড়ালে দ্রুত অপসারণ ঘটে।"
              : "এই রানে অপসারণ বা ওভারফ্লো ঘটেনি।",
          },
          {
            id: "nonlinear-stationary",
            label: "শুরুর বিন্দুটি নিজেই একটি স্থির বিন্দু যেখানে ∇f = (০, ০)",
            matches: isStationary,
            feedback: isStationary
              ? "সঠিক! শুরুর বিন্দুতে গ্রেডিয়েন্ট শূন্য হওয়ায় কোনো পরিবর্তন ঘটেনি।"
              : "এই রানে শুরুর বিন্দুতে গ্রেডিয়েন্ট অশূন্য ছিল।",
          },
        ],
      }
    : {
        prompt: "On this nonlinear surface, what mechanism best explains the computed trajectory?",
        choices: [
          {
            id: "nonlinear-settle",
            label:
              "η stayed within the local curvature bound along the trajectory, descending into a minimum basin",
            matches: isSettling,
            feedback: isSettling
              ? "Correct. Curvature varies across a nonlinear surface; from this start point and η, updates stayed bounded and progressed toward a local minimum."
              : "Not for this run: the trajectory did not settle stably.",
          },
          {
            id: "nonlinear-diverge",
            label:
              "Steep local gradient/curvature exceeded what η could stabilize, causing overshoot or overflow",
            matches: isGrows,
            feedback: isGrows
              ? "Correct. On nonlinear surfaces, strong curvature or cubic gradients can exceed local stability limits and diverge."
              : "Not for this run: the trajectory did not grow out of bounds.",
          },
          {
            id: "nonlinear-stationary",
            label: "The starting point itself is a stationary point where ∇f = (0, 0)",
            matches: isStationary,
            feedback: isStationary
              ? "Correct. Both partial derivatives vanish at that exact starting point."
              : "Not for this run: the starting gradient was non-zero.",
          },
        ],
      };
}

/** Localizes common runtime/import error messages into Bangla cleanly (C2). */
export function localizeRuntimeError(message: string, locale: Locale): string {
  if (locale !== "bn") return message;
  if (/appears more than once/i.test(message)) {
    return `ডুপ্লিকেট কী অনুমোদিত নয় (${message.split(":")[0] ?? "JSON"})।`;
  }
  if (/not allowed|reserved/i.test(message)) {
    return `সংরক্ষিত বা অননুমোদিত কী প্রত্যাখ্যাত হয়েছে (${message.split(":")[0] ?? "JSON"})।`;
  }
  if (/exceeds 1 MB/i.test(message)) {
    return "ফাইলের আকার ১ মেগাবাইট সীমা অতিক্রম করেছে।";
  }
  if (/must be a number from/i.test(message)) {
    return `প্যারামিটারের মান নির্ধারিত সীমার বাইরে (${message})।`;
  }
  if (/non-finite|overflow|finite/i.test(message)) {
    return "গণনার মান অসীম বা অবৈধ (non-finite) হওয়ায় সর্বশেষ বৈধ ধাপে থামানো হয়েছে।";
  }
  return `ত্রুটি: ${message}`;
}
