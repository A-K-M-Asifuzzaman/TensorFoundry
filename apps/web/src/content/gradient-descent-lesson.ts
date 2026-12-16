import type { Behaviour, GradientDescentConfig, Surface } from "@tensorfoundry/kernels";
import type { Locale } from "@tensorfoundry/ui";

export interface SurfaceMetadata {
  readonly id: Surface;
  readonly name: string;
  readonly latex: string;
  readonly spoken: string;
  readonly summary: string;
  readonly hints: readonly [string, string];
  readonly fullExplanation: string;
  readonly stationaryPoints: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly kind: "minimum" | "saddle";
    readonly label: string;
  }>;
  readonly pythonCode: string;
}

export interface NeutralPreset {
  readonly id: string;
  readonly label: string;
  readonly config: GradientDescentConfig;
}

export interface TransferQuestion {
  readonly id: string;
  readonly prompt: string;
  readonly contextTable?: {
    readonly headers: readonly string[];
    readonly rows: readonly (readonly string[])[];
  };
  readonly options: ReadonlyArray<{ readonly id: string; readonly label: string }>;
  readonly correctId: string;
  readonly explanation: string;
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
  readonly readingParagraphs: readonly string[];
  readonly advancedSummary: string;
  readonly advancedParagraphs: readonly string[];
  readonly surfaces: Readonly<Record<Surface, SurfaceMetadata>>;
  readonly presets: readonly NeutralPreset[];
  readonly behaviours: Readonly<Record<Behaviour, string>>;
  readonly hiddenWarning: string;
  readonly nearLabels: Readonly<Record<"minimum" | "saddle" | "none", string>>;
  readonly transferHeading: string;
  readonly transferIntro: string;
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
    readonly lossChartTitle: string;
    readonly pathChartTitle: string;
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
    readonly compareTitle: string;
    readonly compareWaitNote: string;
    readonly hintTitle: string;
    readonly hintLockedReason: string;
    readonly stepUnit: string;
    readonly lossUnit: string;
    readonly codeTitle: string;
    readonly inspectorPrefix: string;
    readonly workerStatsLabel: string;
    readonly behaviourLabel: string;
    readonly nearLabel: string;
    readonly pendingOutcome: string;
  };
}

const PY_CODE: Readonly<Record<Surface, string>> = {
  quadratic: `def step_gd(x, y, eta):
    # f(x, y) = (x**2 + 25*y**2) / 2
    gx, gy = x, 25.0 * y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * (x_next**2 + 25.0 * y_next**2)
    return x_next, y_next, loss`,
  valley: `def step_gd(x, y, eta):
    # f(x, y) = ((1 - x)**2 + 10*(y - x**2)**2) / 2
    a, b = 1.0 - x, y - x * x
    gx, gy = -a - 20.0 * x * b, 10.0 * b
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * ((1.0 - x_next)**2 + 10.0 * (y_next - x_next**2)**2)
    return x_next, y_next, loss`,
  saddle: `def step_gd(x, y, eta):
    # f(x, y) = (x**2 - y**2) / 2
    gx, gy = x, -y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * (x_next**2 - y_next**2)
    return x_next, y_next, loss`,
  "two-minima": `def step_gd(x, y, eta):
    # f(x, y) = (x**2 - 1)**2 / 4 + y**2 / 2
    a = x * x - 1.0
    gx, gy = x * a, y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.25 * (x_next**2 - 1.0)**2 + 0.5 * y_next**2
    return x_next, y_next, loss`,
};

export const LESSON_COPY: Readonly<Record<Locale, LessonCopy>> = {
  en: {
    locale: "en",
    pageTitle: "L05 · Gradient descent | TensorFoundry",
    metaDescription:
      "Interactive gradient descent laboratory (L05, PL-04): predict, compute in a float64 Web Worker, inspect curvature and stability on four surfaces, and diagnose diverging logs.",
    lessonCode: "L05 · PL-04",
    heading: "Gradient descent on surfaces",
    switchHref: "/bn/lessons/gradient-descent/",
    switchLabel: "বাংলা",
    statusHref: "/",
    objectiveTitle: "Learning objective (MA-05)",
    objectiveBody:
      "Predict how the learning rate and local surface curvature determine whether fixed-step gradient descent shrinks smoothly, oscillates across a steep axis, cycles, stalls at a saddle, or grows out of bounds.",
    misconceptionTitle: "Common misconception to test",
    misconceptionBody:
      "“A larger learning rate always trains faster.” In curved valleys, one direction can curve far more steeply than another; stepping past two over the largest curvature (η > 2/L) flips the sign of the slope and enlarges the error on every iteration.",
    readingParagraphs: [
      "Gradient descent updates a parameter vector by moving opposite to the local gradient: each coordinate shifts by minus the learning rate η times its partial derivative. Because the gradient points uphill, taking a small step downhill reduces a smooth loss—provided the step does not overshoot the far wall of the valley.",
      "Every experiment in this lesson runs the accepted float64 PL-04 kernel inside an isolated browser Web Worker. Before running a new configuration (surface, starting point, or learning rate), commit a prediction in prediction ink, watch both the loss curve and the 2D (x, y) path unfold, scrub back through computed steps, and compare completed runs side by side.",
    ],
    advancedSummary: "Advanced derivation: Hessian curvature and the 2/L stability boundary",
    advancedParagraphs: [
      "Near a smooth stationary point, the local Taylor expansion is governed by the Hessian matrix H of second partial derivatives. Along an eigendirection with curvature L, one fixed-step update multiplies the error component by (1 − ηL).",
      "The component shrinks strictly only when |1 − ηL| < 1, which requires 0 < η < 2/L. At η = 1/L it lands on the valley floor in one step; between 1/L and 2/L it alternates sign while decaying; at η = 2/L it cycles with constant magnitude; above 2/L (or whenever L < 0 along a saddle escape axis) the magnitude grows geometrically.",
    ],
    surfaces: {
      quadratic: {
        id: "quadratic",
        name: "Quadratic bowl",
        latex: "f(x, y) = \\frac{x^2 + 25y^2}{2}",
        spoken: "f of x and y equals x squared plus 25 y squared, all divided by 2.",
        summary:
          "Minimum at (0, 0). Curvature along y is L = 25, giving stability limit 2/L = 0.08.",
        hints: [
          "The second derivative along y is 25, while along x it is 1—so y responds 25 times as strongly to η.",
          "Each step multiplies y by (1 − 25η). Check whether |1 − 25η| is below 1, equal to 1, or above 1.",
        ],
        fullExplanation:
          "On f(x, y) = (x² + 25y²)/2, x updates by (1 − η) and y updates by (1 − 25η). At η = 0.04, 1 − 25η = 0 so y hits 0 on step 1 and x shrinks smoothly. At η = 0.07, 1 − 25η = −0.75 so y oscillates across the valley while shrinking. At η = 0.08, |1 − 25η| = 1 so y cycles indefinitely. Above 0.08, |1 − 25η| > 1 and y grows until overflow.",
        stationaryPoints: [{ x: 0, y: 0, kind: "minimum", label: "Minimum (0, 0)" }],
        pythonCode: PY_CODE.quadratic,
      },
      valley: {
        id: "valley",
        name: "Narrow curved valley",
        latex: "f(x, y) = \\frac{(1 - x)^2 + 10(y - x^2)^2}{2}",
        spoken:
          "f of x and y equals quantity 1 minus x squared plus 10 times quantity y minus x squared, squared, all divided by 2.",
        summary:
          "Curved Rosenbrock-like valley with minimum at (1, 1), where the steepest local curvature gives 2/L ≈ 0.0394.",
        hints: [
          "Unlike the quadratic bowl, the steepest curvature changes along the curve y = x² and grows as the path approaches (1, 1).",
          "Near (1, 1), the largest Hessian eigenvalue is roughly 50.8, so 2/L is about 0.0394—a rate like 0.041 shrinks early then bounces near the floor.",
        ],
        fullExplanation:
          "Along the curved narrow valley, local curvature varies with position. Near the minimum (1, 1), the Hessian [[41, −20], [−20, 10]] has largest eigenvalue ≈ 50.80, so fixed-step stability requires η < 2/L ≈ 0.03937. With η = 0.039 over 500 steps from (1.05, 1.05), the path oscillates while approaching (1, 1); slightly above 0.0394 it cannot settle.",
        stationaryPoints: [{ x: 1, y: 1, kind: "minimum", label: "Minimum (1, 1)" }],
        pythonCode: PY_CODE.valley,
      },
      saddle: {
        id: "saddle",
        name: "Saddle surface",
        latex: "f(x, y) = \\frac{x^2 - y^2}{2}",
        spoken: "f of x and y equals x squared minus y squared, all divided by 2.",
        summary:
          "Saddle point at (0, 0): curves upward along x (L = +1) and downward along y (L = −1).",
        hints: [
          "Notice the minus sign in gy = −y: gradient descent updates y_next = y − η(−y) = (1 + η)y.",
          "If y₀ = 0 exactly, the path stays on the x-axis and approaches (0, 0); any nonzero y₀ grows by (1 + η) each step, even if it stays tiny for the first 50 steps.",
        ],
        fullExplanation:
          "On f(x, y) = (x² − y²)/2, x shrinks by (1 − η) while y grows by (1 + η). Starting at (0, 0) gives zero gradient everywhere (stationary). Starting at (5, 0.001) shrinks x first so the gradient appears small for dozens of steps before the hidden growing y-component takes over and escapes.",
        stationaryPoints: [{ x: 0, y: 0, kind: "saddle", label: "Saddle (0, 0)" }],
        pythonCode: PY_CODE.saddle,
      },
      "two-minima": {
        id: "two-minima",
        name: "Two minima",
        latex: "f(x, y) = \\frac{(x^2 - 1)^2}{4} + \\frac{y^2}{2}",
        spoken:
          "f of x and y equals quantity x squared minus 1 squared over 4, plus y squared over 2.",
        summary:
          "Non-convex surface with two symmetric minima at (−1, 0) and (+1, 0), separated by a saddle at (0, 0).",
        hints: [
          "The sign of x₀ determines which basin gradient descent enters when steps are moderate.",
          "At x = 0, gx = 0 even though fxx = −1 < 0: the origin is a saddle ridge between the two minima.",
        ],
        fullExplanation:
          "Because (x² − 1)²/4 is non-convex, gradient descent does not converge to one global point from everywhere. Starts with x₀ < 0 descend toward (−1, 0), starts with x₀ > 0 descend toward (+1, 0), and starting directly on x₀ = 0 reaches the saddle (0, 0) where the gradient vanishes.",
        stationaryPoints: [
          { x: -1, y: 0, kind: "minimum", label: "Minimum (−1, 0)" },
          { x: 0, y: 0, kind: "saddle", label: "Saddle (0, 0)" },
          { x: 1, y: 0, kind: "minimum", label: "Minimum (1, 0)" },
        ],
        pythonCode: PY_CODE["two-minima"],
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
        id: "q-009",
        label: "Quadratic · η = 0.09",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.09, steps: 20 },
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
      shrinks: "Steps shrank monotonically without repeated sign flips in the observed window",
      "oscillates-shrinks": "Gradient flipped sign across steps while shrinking in magnitude",
      cycles: "Gradient alternated sign while keeping constant magnitude over the last 10 steps",
      grows: "Loss or gradient grew (or overflowed to non-finite) in the observed steps",
      stationary: "Starting gradient is exactly zero; no movement occurred",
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
      "Apply what you observed in the laboratory to diagnose unfamiliar training traces without re-running the model.",
    transferQuestions: [
      {
        id: "q-match-rate",
        prompt:
          "On f(x, y) = (x² + 25y²)/2 starting from (5, 1), a 20-step run ends at x = 1.171194, y = 0.003171 with y changing sign on every step while getting smaller. Which learning rate produced this trace?",
        options: [
          { id: "a", label: "η = 0.04 (1 − 25η = 0)" },
          { id: "b", label: "η = 0.07 (1 − 25η = −0.75)" },
          { id: "c", label: "η = 0.08 (1 − 25η = −1.00)" },
          { id: "d", label: "η = 0.09 (1 − 25η = −1.25)" },
        ],
        correctId: "b",
        explanation:
          "At η = 0.07, 1 − 25(0.07) = −0.75, which has magnitude below 1 (so y shrinks) and negative sign (so y flips sign each step). After 20 steps, x = 5 × 0.93²⁰ ≈ 1.171194 and y = (−0.75)²⁰ ≈ 0.003171.",
      },
      {
        id: "q-diagnose-log",
        prompt:
          "Inspect this training log from a steep quadratic loss. What is the best first engineering fix?",
        contextTable: {
          headers: ["Step", "y coordinate", "Loss f(x, y)"],
          rows: [
            ["0", "1.0000", "25.0000"],
            ["1", "−1.2500", "29.8831"],
            ["2", "+1.5625", "39.0695"],
            ["3", "−1.9531", "54.7824"],
            ["4", "+2.4414", "80.8588"],
          ],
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
          "Each step multiplies y by −1.25, so both its sign flips and its amplitude grows by 25% per step. More steps or another seed will only accelerate divergence; reducing η below 2/L brings |1 − ηL| < 1.",
      },
    ],
    labels: {
      computedBadge: "Computed",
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
      lossChartTitle: "Loss vs. step",
      pathChartTitle: "2D path (x, y)",
      freeExploreLabel: "Free exploration mode (unlocked after 3 predictions)",
      freeExploreHelp:
        "You have recorded at least 3 predictions. You may toggle free exploration to test settings without pausing for a new prediction each time.",
      transferCheckBtn: "Check answer",
      transferCorrect: "Correct.",
      transferIncorrect: "Not quite — compare the sign and magnitude factor (1 − ηL).",
      recordSectionTitle: "Experiment record (tf-experiment/1)",
      exportJsonBtn: "Export JSON",
      importJsonLabel: "Import JSON file",
      importPasteLabel: "Or paste tf-experiment/1 JSON",
      importPastePlaceholder: '{"schema":"tf-experiment/1",...}',
      importApplyBtn: "Validate & load record",
      importedHiddenNote:
        "Imported experiment loaded. Its stored summary remains hidden until you record your own prediction and run.",
      importedReadOnlyNote:
        "Imported record uses another kernel version and is shown read-only (cannot be re-executed here).",
      compareTitle: "Compare completed runs (computed)",
      compareWaitNote:
        "Complete a second distinct predicted run to compare two computed runs side by side.",
      hintTitle: "Hint ladder",
      hintLockedReason:
        "Complete a predicted run (or reach a terminal stop) before revealing the full explanation.",
      stepUnit: "Step (t)",
      lossUnit: "Loss f(x, y)",
      codeTitle: "Reference step (Python)",
      inspectorPrefix: "Computed state · step",
      workerStatsLabel: "Worker runtime",
      behaviourLabel: "Observed behaviour",
      nearLabel: "Stationary proximity",
      pendingOutcome: "Hidden until run ends",
    },
  },
  bn: {
    locale: "bn",
    pageTitle: "L05 · গ্রেডিয়েন্ট ডিসেন্ট | TensorFoundry",
    metaDescription:
      "ইন্টারেক্টিভ গ্রেডিয়েন্ট ডিসেন্ট ল্যাবরেটরি (L05, PL-04): অনুমান করুন, বিচ্ছিন্ন ওয়েব ওয়ার্কারে float64 গণনা চালান এবং চারটি পৃষ্ঠে লার্নিং রেট ও বক্রতার প্রভাব বিশ্লেষণ করুন।",
    lessonCode: "L05 · PL-04",
    heading: "পৃষ্ঠের ওপর গ্রেডিয়েন্ট ডিসেন্ট",
    switchHref: "/en/lessons/gradient-descent/",
    switchLabel: "English",
    statusHref: "/",
    objectiveTitle: "শিখন উদ্দেশ্য (MA-05)",
    objectiveBody:
      "লার্নিং রেট এবং স্থানীয় পৃষ্ঠের বক্রতা কীভাবে নির্ধারণ করে যে নির্দিষ্ট-ধাপের গ্রেডিয়েন্ট ডিসেন্ট মসৃণভাবে ছোট হবে, খাড়া অক্ষে দুলবে, চক্রে আটকাবে, স্যাডল বিন্দুতে থামবে, নাকি দ্রুত বেড়ে যাবে—তা অনুমান ও ব্যাখ্যা করা।",
    misconceptionTitle: "যাচাইযোগ্য প্রচলিত ভ্রান্ত ধারণা",
    misconceptionBody:
      "“বড় লার্নিং রেট মানেই সবসময় দ্রুত শেখা।” সরু উপত্যকায় এক অক্ষের বক্রতা অন্য অক্ষের তুলনায় অনেক বেশি হতে পারে; সর্বোচ্চ বক্রতার বিপরীতের দ্বিগুণের (η > 2/L) বেশি ধাপ নিলে ঢালের চিহ্ন উল্টে গিয়ে প্রতিটি ধাপে ত্রুটি বাড়তে থাকে।",
    readingParagraphs: [
      "গ্রেডিয়েন্ট ডিসেন্ট প্রতিটি ধাপে স্থানীয় গ্রেডিয়েন্টের বিপরীত দিকে প্যারামিটার পরিবর্তন করে: প্রতিটি স্থানাঙ্ক থেকে লার্নিং রেট η ও আংশিক অন্তরজের গুণফল বিয়োগ করা হয়। যেহেতু গ্রেডিয়েন্ট উপরের দিকে নির্দেশ করে, তাই ছোট ধাপে বিপরীত দিকে এগোলে মসৃণ ক্ষতি কমে—যদি না ধাপটি উপত্যকার অপর ঢাল ছাড়িয়ে যায়।",
      "এই পাঠের প্রতিটি পরীক্ষা বিচ্ছিন্ন ব্রাউজার ওয়েব ওয়ার্কারে যাচাইকৃত float64 PL-04 কার্নেল চালায়। নতুন সেটিংস (পৃষ্ঠ, শুরুর বিন্দু বা লার্নিং রেট) চালানোর আগে অনুমানের কালিতে আপনার অনুমান সংরক্ষণ করুন, ক্ষতির রেখা ও দ্বিমাত্রিক (x, y) গতিপথ একসাথে দেখুন, যেকোনো ধাপে ফিরে যান এবং সম্পন্ন রানগুলোর তুলনা করুন।",
    ],
    advancedSummary: "উচ্চতর বিশ্লেষণ: হেসিয়ান বক্রতা ও 2/L স্থিতিশীলতার সীমা",
    advancedParagraphs: [
      "যেকোনো মসৃণ স্থির বিন্দুর কাছে দ্বিতীয় আংশিক অন্তরজের হেসিয়ান ম্যাট্রিক্স H স্থানীয় আচরণ নির্ধারণ করে। L বক্রতাবিশিষ্ট আইগেনদিক বরাবর প্রতিটি ধাপে ত্রুটির উপাংশ (1 − ηL) গুণ হয়।",
      "উপাংশটি কেবল তখনই ক্রমাগত কমে যখন |1 − ηL| < 1, অর্থাৎ 0 < η < 2/L। η = 1/L হলে এক ধাপেই উপত্যকার তলায় নামে; 1/L থেকে 2/L-এর মধ্যে চিহ্ন বদলে দুলতে দুলতে কমে; η = 2/L হলে সমান বিস্তারে দুলতে থাকে; আর 2/L-এর উপরে (অথবা স্যাডল বিন্দুতে L < 0 হলে) বিস্তার জ্যামিতিক হারে বাড়ে।",
    ],
    surfaces: {
      quadratic: {
        id: "quadratic",
        name: "দ্বিঘাত বাটি",
        latex: "f(x, y) = \\frac{x^2 + 25y^2}{2}",
        spoken: "এফ অফ এক্স কমা ওয়াই সমান এক্স স্কয়ার যোগ পঁচিশ ওয়াই স্কয়ার, ভাগ দুই।",
        summary: "ন্যূনতম বিন্দু (০, ০)। y অক্ষে বক্রতা L = ২৫, তাই স্থিতিশীলতার সীমা 2/L = ০.০৮।",
        hints: [
          "y অক্ষে দ্বিতীয় অন্তরজ ২৫, আর x অক্ষে ১—ফলে η-এর পরিবর্তনে y পঁচিশ গুণ বেশি সংবেদনশীল।",
          "প্রতি ধাপে y গুণ হয় (1 − 25η) দিয়ে। দেখুন |1 − 25η| একের কম, সমান, নাকি বেশি।",
        ],
        fullExplanation:
          "f(x, y) = (x² + 25y²)/2 পৃষ্ঠে x গুণ হয় (1 − η) দিয়ে এবং y গুণ হয় (1 − 25η) দিয়ে। η = ০.০৪ হলে 1 − 25η = ০ হওয়ায় প্রথম ধাপেই y শূন্যে নামে। η = ০.০৭ হলে 1 − 25η = −০.৭৫ হওয়ায় y দুলতে দুলতে কমে। η = ০.০৮ হলে চক্রে দুলতে থাকে, আর ০.০৮-এর উপরে বিস্তার বাড়তে থাকে।",
        stationaryPoints: [{ x: 0, y: 0, kind: "minimum", label: "ন্যূনতম (০, ০)" }],
        pythonCode: PY_CODE.quadratic,
      },
      valley: {
        id: "valley",
        name: "সরু বাঁকানো উপত্যকা",
        latex: "f(x, y) = \\frac{(1 - x)^2 + 10(y - x^2)^2}{2}",
        spoken:
          "এফ অফ এক্স কমা ওয়াই সমান এক বিয়োগ এক্স হোল স্কয়ার যোগ দশ গুণ ওয়াই বিয়োগ এক্স স্কয়ার হোল স্কয়ার, ভাগ দুই।",
        summary: "বাঁকানো উপত্যকার ন্যূনতম বিন্দু (১, ১), যেখানে স্থানীয় বক্রতা অনুযায়ী 2/L ≈ ০.০৩৯৪।",
        hints: [
          "দ্বিঘাত বাটির মতো নয়—এখানে y = x² বরাবর বক্রতা অবস্থান অনুযায়ী বদলায় এবং (১, ১)-এর কাছে বেশি খাড়া হয়।",
          "(১, ১) বিন্দুতে সর্বোচ্চ আইগেনমান প্রায় ৫০.৮, তাই 2/L ≈ ০.০৩৯৪। ০.০৪১-এর মতো হার শুরুতে কমলেও তলায় গিয়ে দুলতে থাকে।",
        ],
        fullExplanation:
          "সরু বাঁকানো উপত্যকায় স্থানীয় বক্রতা ধাপে ধাপে বদলায়। ন্যূনতম বিন্দু (১, ১)-এ স্থিতিশীলতার সীমা η < 2/L ≈ ০.০৩৯৩৭। (১.০৫, ১.০৫) থেকে η = ০.০৩৯ নিয়ে ৫০০ ধাপ চালালে পথটি দুলতে দুলতে (১, ১)-এর কাছে পৌঁছায়।",
        stationaryPoints: [{ x: 1, y: 1, kind: "minimum", label: "ন্যূনতম (১, ১)" }],
        pythonCode: PY_CODE.valley,
      },
      saddle: {
        id: "saddle",
        name: "স্যাডল পৃষ্ঠ",
        latex: "f(x, y) = \\frac{x^2 - y^2}{2}",
        spoken: "এফ অফ এক্স কমা ওয়াই সমান এক্স স্কয়ার বিয়োগ ওয়াই স্কয়ার, ভাগ দুই।",
        summary: "স্যাডল বিন্দু (০, ০): x বরাবর উপরের দিকে বাঁকা (L = +১) এবং y বরাবর নিচের দিকে (L = −১)।",
        hints: [
          "gy = −y হওয়ায় আপডেট হয় y_next = y − η(−y) = (1 + η)y।",
          "y₀ ঠিক শূন্য হলে পথটি (০, ০)-তে যায়; কিন্তু সামান্য অশূন্য y₀ প্রতি ধাপে (1 + η) গুণ হয়ে পরে হঠাৎ বেড়ে যায়।",
        ],
        fullExplanation:
          "f(x, y) = (x² − y²)/2 পৃষ্ঠে x প্রতিটি ধাপে (1 − η) গুণ হয়ে কমে, কিন্তু y প্রতিটি ধাপে (1 + η) গুণ হয়ে বাড়ে। (৫, ০.০০১) থেকে শুরু করলে প্রথমদিকে x কমায় ক্ষতি কমছে বলে মনে হলেও লুকানো y উপাংশ পরে দ্রুত বেড়ে যায়।",
        stationaryPoints: [{ x: 0, y: 0, kind: "saddle", label: "স্যাডল (০, ০)" }],
        pythonCode: PY_CODE.saddle,
      },
      "two-minima": {
        id: "two-minima",
        name: "দুই ন্যূনতম পৃষ্ঠ",
        latex: "f(x, y) = \\frac{(x^2 - 1)^2}{4} + \\frac{y^2}{2}",
        spoken: "এফ অফ এক্স কমা ওয়াই সমান এক্স স্কয়ার বিয়োগ এক হোল স্কয়ার ভাগ চার, যোগ ওয়াই স্কয়ার ভাগ দুই।",
        summary: "অ-উত্তল পৃষ্ঠ: (−১, ০) এবং (+১, ০)-এ দুটি ন্যূনতম বিন্দু, আর মাঝে (০, ০)-এ স্যাডল বিন্দু।",
        hints: [
          "পরিমিত ধাপে x₀-এর চিহ্ন ঠিক করে পথটি কোন ন্যূনতম অববাহিকায় নামবে।",
          "x = ০ বিন্দুতে গ্রেডিয়েন্ট শূন্য হলেও fxx = −১ < ০, তাই মূলবিন্দু একটি স্যাডল রিজ।",
        ],
        fullExplanation:
          "এই অ-উত্তল পৃষ্ঠে সব শুরুর বিন্দু একই ন্যূনতমে পৌঁছায় না। x₀ < ০ হলে (−১, ০)-এর দিকে, x₀ > ০ হলে (+১, ০)-এর দিকে নামে এবং x₀ = ০ থেকে শুরু করলে (০, ০) স্যাডল বিন্দুতে থেমে যায়।",
        stationaryPoints: [
          { x: -1, y: 0, kind: "minimum", label: "ন্যূনতম (−১, ০)" },
          { x: 0, y: 0, kind: "saddle", label: "স্যাডল (০, ০)" },
          { x: 1, y: 0, kind: "minimum", label: "ন্যূনতম (১, ০)" },
        ],
        pythonCode: PY_CODE["two-minima"],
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
        id: "q-009",
        label: "দ্বিঘাত · η = ০.০৯",
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.09, steps: 20 },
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
      shrinks: "পর্যবেক্ষিত ধাপগুলোতে চিহ্ন না উল্টে ক্রমাগত ছোট হয়েছে",
      "oscillates-shrinks": "ধাপে ধাপে চিহ্ন বদলে দোলন হয়েছে এবং বিস্তার কমেছে",
      cycles: "শেষ ১০ ধাপে চিহ্ন উল্টে সমান বিস্তারে চক্রে দুলেছে",
      grows: "পর্যবেক্ষিত ধাপে ক্ষতি বা গ্রেডিয়েন্ট বেড়েছে (বা অসীমে পৌঁছেছে)",
      stationary: "শুরুর বিন্দুতে গ্রেডিয়েন্ট ঠিক শূন্য; কোনো নড়াচড়া হয়নি",
      undecided: "দীর্ঘমেয়াদি স্থিতিশীলতা নির্ধারণের জন্য পর্যবেক্ষিত ধাপ যথেষ্ট নয়",
    },
    hiddenWarning:
      "সতর্কতা: স্থানীয় বক্রতা নির্দেশ করে যে একটি উপাংশ কমছে না (η ≥ 2/L বা ঋণাত্মক বক্রতা), যা পরবর্তী ধাপে বাড়তে পারে।",
    nearLabels: {
      minimum: "একটি স্থানীয় ন্যূনতমের কাছে",
      saddle: "একটি স্যাডল বিন্দুর কাছে",
      none: "কোনো স্থির বিন্দুর ০.১ দূরত্বের মধ্যে নয়",
    },
    transferHeading: "প্রয়োগমূলক অনুশীলন (L05)",
    transferIntro: "ল্যাবরেটরিতে যা পর্যবেক্ষণ করেছেন তা প্রয়োগ করে নতুন প্রশিক্ষণ লগ বিশ্লেষণ করুন।",
    transferQuestions: [
      {
        id: "q-match-rate",
        prompt:
          "f(x, y) = (x² + 25y²)/2 পৃষ্ঠে (৫, ১) থেকে শুরু করে ২০ ধাপ পর x = ১.১৭১১৯৪ এবং y = ০.০০৩১৭১ পাওয়া গেল, যেখানে প্রতি ধাপে y-এর চিহ্ন বদলেছে কিন্তু মান ছোট হয়েছে। কোন লার্নিং রেট এটি তৈরি করেছে?",
        options: [
          { id: "a", label: "η = ০.০৪ (1 − 25η = ০)" },
          { id: "b", label: "η = ০.০৭ (1 − 25η = −০.৭৫)" },
          { id: "c", label: "η = ০.০৮ (1 − 25η = −১.০০)" },
          { id: "d", label: "η = ০.০৯ (1 − 25η = −১.২৫)" },
        ],
        correctId: "b",
        explanation:
          "η = ০.০৭ হলে 1 − 25(০.০৭) = −০.৭৫; এর পরম মান ১-এর কম বলে y কমে এবং চিহ্ন ঋণাত্মক বলে প্রতি ধাপে দোলে।",
      },
      {
        id: "q-diagnose-log",
        prompt: "নিচের প্রশিক্ষণ লগটি দেখুন। প্রথম প্রকৌশলগত সমাধান হিসেবে কোনটি সবচেয়ে সঠিক?",
        contextTable: {
          headers: ["ধাপ", "y স্থানাঙ্ক", "ক্ষতি f(x, y)"],
          rows: [
            ["০", "১.০০০০", "২৫.০০০০"],
            ["১", "−১.২৫০০", "২৯.৮৮৩১"],
            ["২", "+১.৫৬২৫", "৩৯.০৬৯৫"],
            ["৩", "−১.৯৫৩১", "৫৪.৭৮২৪"],
            ["৪", "+২.৪৪১৪", "৮০.৮৫৮৮"],
          ],
        },
        options: [
          { id: "a", label: "স্থির হওয়ার জন্য আরও ৫০০ ধাপ চালানো" },
          {
            id: "b",
            label: "লার্নিং রেট 2/L-এর নিচে নামানো, কারণ ধাপটি খাড়া বক্রতা ছাড়িয়ে যাচ্ছে",
          },
          { id: "c", label: "দোলন পেরিয়ে যেতে লার্নিং রেট আরও বাড়ানো" },
          { id: "d", label: "শুধুমাত্র র্যান্ডম বীজ (seed) পরিবর্তন করা" },
        ],
        correctId: "b",
        explanation:
          "প্রতি ধাপে y-এর মান −১.২৫ গুণ হচ্ছে, ফলে চিহ্ন উল্টে বিস্তার ২৫% করে বাড়ছে। ধাপ বাড়ালে বা বীজ বদলালে বিচ্যুতি আরও বাড়বে; η-কে 2/L-এর নিচে নামালেই |1 − ηL| < ১ হবে।",
      },
    ],
    labels: {
      computedBadge: "গণনাকৃত",
      computedNote:
        "বিচ্ছিন্ন ওয়েব ওয়ার্কারে @tensorfoundry/kernels (PL-04 v1.1.0) দ্বারা সরাসরি float64-এ গণনাকৃত।",
      surfaceLegend: "পৃষ্ঠ নির্বাচন",
      presetsLegend: "নিরপেক্ষ শুরুর সেটিংস",
      lrLabel: "লার্নিং রেট (η)",
      x0Label: "শুরু x₀",
      y0Label: "শুরু y₀",
      stepsLabel: "পরিকল্পিত ধাপ",
      seekLabel: "গণনাকৃত ধাপে যান",
      cancelBtn: "রান বাতিল",
      lossChartTitle: "ক্ষতি বনাম ধাপ",
      pathChartTitle: "দ্বিমাত্রিক গতিপথ (x, y)",
      freeExploreLabel: "মুক্ত অনুসন্ধান মোড (৩টি অনুমানের পর আনলক)",
      freeExploreHelp:
        "আপনি অন্তত ৩টি অনুমান সংরক্ষণ করেছেন। চাইলে প্রতিবার নতুন অনুমান ছাড়াই সেটিংস পরীক্ষা করতে মুক্ত অনুসন্ধান চালু করতে পারেন।",
      transferCheckBtn: "উত্তর যাচাই করুন",
      transferCorrect: "সঠিক।",
      transferIncorrect: "ঠিক হয়নি — (1 − ηL) গুণকের চিহ্ন ও পরম মান মিলিয়ে দেখুন।",
      recordSectionTitle: "পরীক্ষার রেকর্ড (tf-experiment/1)",
      exportJsonBtn: "JSON রপ্তানি",
      importJsonLabel: "JSON ফাইল আমদানি",
      importPasteLabel: "অথবা tf-experiment/1 JSON পেস্ট করুন",
      importPastePlaceholder: '{"schema":"tf-experiment/1",...}',
      importApplyBtn: "যাচাই করে লোড করুন",
      importedHiddenNote:
        "আমদানিকৃত পরীক্ষা লোড হয়েছে। আপনার নিজের অনুমান দিয়ে না চালানো পর্যন্ত সংরক্ষিত ফলাফল গোপন থাকবে।",
      importedReadOnlyNote: "আমদানিকৃত রেকর্ডের কার্নেল সংস্করণ ভিন্ন; এটি শুধু পাঠযোগ্য হিসেবে দেখানো হচ্ছে।",
      compareTitle: "সম্পন্ন রানের তুলনা (গণনাকৃত)",
      compareWaitNote: "পাশাপাশি তুলনা দেখতে আরেকটি ভিন্ন সেটিংস অনুমান করে সম্পন্ন করুন।",
      hintTitle: "ইঙ্গিতের ধাপ",
      hintLockedReason: "সম্পূর্ণ ব্যাখ্যা দেখার আগে অনুমান সংরক্ষণ করে একটি পরীক্ষা সম্পন্ন করুন।",
      stepUnit: "ধাপ (t)",
      lossUnit: "ক্ষতি f(x, y)",
      codeTitle: "রেফারেন্স ধাপ (Python)",
      inspectorPrefix: "গণনাকৃত অবস্থা · ধাপ",
      workerStatsLabel: "ওয়ার্কার রানটাইম",
      behaviourLabel: "পর্যবেক্ষিত আচরণ",
      nearLabel: "স্থির বিন্দুর নৈকট্য",
      pendingOutcome: "রান শেষ না হওয়া পর্যন্ত গোপন",
    },
  },
};
