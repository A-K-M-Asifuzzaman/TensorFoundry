import { useEffect, useState } from "react";
import type { TermLinkRule } from "../code/highlight.ts";
import { ChartFrame } from "../components/ChartFrame.tsx";
import { CodeView } from "../components/CodeView.tsx";
import { ComparisonTable } from "../components/ComparisonTable.tsx";
import { HintLadder } from "../components/HintLadder.tsx";
import { Notice } from "../components/Notice.tsx";
import { ParameterControl } from "../components/ParameterControl.tsx";
import {
  type PredictionChoice,
  PredictionGate,
  type PredictionSubmission,
} from "../components/PredictionGate.tsx";
import { RunBar, type RunStatus } from "../components/RunBar.tsx";
import { StateInspector } from "../components/StateInspector.tsx";
import { type DataPoint, formatNumber, type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";
import { LinkedMathTerm, MathFormula } from "../math/MathFormula.tsx";
import { type ConceptStep, WorkspaceShell } from "../workspace/WorkspaceShell.tsx";

interface IllustrativeStep {
  readonly step: number;
  readonly x: number;
  readonly y: number;
  readonly gradX: number;
  readonly gradY: number;
  readonly loss: number | null;
}

/**
 * Fixed illustrative trajectories for f(x, y) = (x^2 + 25 y^2) / 2 starting at (5, 1).
 * Explicitly marked "Illustrative" — P03 design specimen only (live worker runtime ships in P04).
 */
function buildIllustrativeSeries(eta: number): readonly IllustrativeStep[] {
  const rows: IllustrativeStep[] = [];
  let x = 5.0;
  let y = 1.0;
  for (let step = 0; step <= 20; step++) {
    const gradX = x;
    const gradY = 25 * y;
    const rawLoss = 0.5 * (x * x + 25 * y * y);
    const finite = Number.isFinite(rawLoss) && rawLoss < 1e4;
    rows.push({
      step,
      x: finite ? Number(x.toFixed(6)) : Number.NaN,
      y: finite ? Number(y.toFixed(6)) : Number.NaN,
      gradX: finite ? Number(gradX.toFixed(6)) : Number.NaN,
      gradY: finite ? Number(gradY.toFixed(6)) : Number.NaN,
      loss: finite ? Number(rawLoss.toFixed(6)) : null,
    });
    if (!finite) break;
    x = x - eta * gradX;
    y = y - eta * gradY;
  }
  return rows;
}

const PRESETS = [
  { id: "steady", eta: 0.04, labelEn: "Steady (η = 0.04)", labelBn: "ধীর ও স্থির (η = ০.০৪)" },
  {
    id: "damped",
    eta: 0.07,
    labelEn: "Damped swing (η = 0.07)",
    labelBn: "কমতে থাকা দোলন (η = ০.০৭)",
  },
  {
    id: "diverge",
    eta: 0.09,
    labelEn: "Divergent (η = 0.09)",
    labelBn: "অস্থিতিশীল বিচ্যুতি (η = ০.০৯)",
  },
] as const;

const GD_CODE = `def step_gradient_descent(x, y, eta):
    # Quadratic valley: f(x, y) = (x^2 + 25 * y^2) / 2
    gx, gy = x, 25.0 * y
    x_next = x - eta * gx
    y_next = y - eta * gy
    loss = 0.5 * (x_next ** 2 + 25.0 * y_next ** 2)
    return x_next, y_next, loss`;

const GD_TERM_LINKS: readonly TermLinkRule[] = [
  { match: "eta", termId: "eta" },
  { match: "gx", termId: "grad" },
  { match: "gy", termId: "grad" },
  { match: "x_next", termId: "state" },
  { match: "y_next", termId: "state" },
  { match: "loss", termId: "loss" },
];

export interface GradientDescentSpecimenProps {
  readonly locale: Locale;
  readonly siteName: string;
  readonly switchLanguageHref: string;
  readonly designSystemHref: string;
  readonly statusHref: string;
}

export function GradientDescentSpecimen({
  locale,
  siteName,
  switchLanguageHref,
  designSystemHref,
  statusHref,
}: GradientDescentSpecimenProps) {
  const t = STRINGS[locale];
  const [eta, setEta] = useState<number>(0.07);
  const [seed, setSeed] = useState<number>(42);
  const [step, setStep] = useState<number>(0);
  const [running, setRunning] = useState<boolean>(false);
  const [prediction, setPrediction] = useState<PredictionSubmission | null>(null);
  const [activeTermId, setActiveTermId] = useState<string | null>(null);
  const [greyscale, setGreyscale] = useState<boolean>(false);

  const series = buildIllustrativeSeries(eta);
  const maxStep = series.length - 1;
  const clampedStep = Math.min(step, maxStep);
  const current = series[clampedStep] ?? series[0];
  const previous = clampedStep > 0 ? series[clampedStep - 1] : undefined;
  const diverged = current !== undefined && current.loss === null;

  useEffect(() => {
    if (!running) return;
    if (clampedStep >= maxStep) {
      setRunning(false);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const delay = reduced ? 0 : 240;
    const id = window.setTimeout(() => {
      setStep((s) => Math.min(maxStep, s + 1));
    }, delay);
    return () => window.clearTimeout(id);
  }, [running, clampedStep, maxStep]);

  const status: RunStatus = running
    ? "running"
    : diverged
      ? "diverged"
      : clampedStep >= maxStep && maxStep > 0
        ? "limit-reached"
        : "idle";

  const choices: readonly PredictionChoice[] =
    locale === "bn"
      ? [
          { id: "smooth", label: "দোলন ছাড়াই ধাপগুলো ক্রমাগত ছোট হবে" },
          { id: "damped", label: "একপাশ থেকে অন্যপাশে দুলবে এবং ধাপগুলো ছোট হতে থাকবে" },
          { id: "grow", label: "ধাপগুলো আরও বড় হয়ে অস্থিতিশীল হয়ে যাবে" },
        ]
      : [
          { id: "smooth", label: "Steps shrink monotonically without oscillating" },
          { id: "damped", label: "It oscillates across the valley while steps shrink" },
          { id: "grow", label: "Steps grow larger and diverge" },
        ];

  const conceptSteps: readonly ConceptStep[] =
    locale === "bn"
      ? [
          { id: "c1", label: "L01 · ভেক্টর ও ডট গুণফল", status: "done" },
          { id: "c2", label: "L04 · ডেরিভেটিভ ও ঢাল", status: "done" },
          { id: "c3", label: "L05 · গ্রেডিয়েন্ট ডিসেন্ট (নমুনা)", status: "current" },
          { id: "c4", label: "L06 · সম্ভাব্যতা ও অনিশ্চয়তা", status: "next" },
        ]
      : [
          { id: "c1", label: "L01 · Vectors and dot products", status: "done" },
          { id: "c2", label: "L04 · Derivatives and slope", status: "done" },
          { id: "c3", label: "L05 · Gradient descent (specimen)", status: "current" },
          { id: "c4", label: "L06 · Probability and uncertainty", status: "next" },
        ];

  // Build illustrative prediction overlay from the learner's submission
  const predictionSeries: DataPoint[] = (() => {
    if (!prediction || prediction.unknown) return [];
    if (prediction.mode === "draw" && prediction.drawnPoints) {
      const steps = [0, 5, 10, 15, 20];
      return prediction.drawnPoints.map((y, idx) => ({ x: steps[idx] ?? idx * 5, y }));
    }
    if (prediction.choiceId === "smooth") {
      return [0, 5, 10, 15, 20].map((s) => ({
        x: s,
        y: Number((25 * Math.exp(-0.22 * s)).toFixed(2)),
      }));
    }
    if (prediction.choiceId === "grow") {
      return [0, 5, 10, 15, 20].map((s) => ({ x: s, y: Number((10 + 1.5 * s).toFixed(2)) }));
    }
    // Damped / typed default sketch
    return [0, 5, 10, 15, 20].map((s) => ({
      x: s,
      y: Number((25 * Math.exp(-0.16 * s) + (s === 5 ? 2.5 : 0)).toFixed(2)),
    }));
  })();

  const visibleResultSeries: DataPoint[] = series
    .slice(0, clampedStep + 1)
    .map((r) => ({ x: r.step, y: r.loss }));

  const activeLine = clampedStep === 0 ? 2 : diverged ? 6 : 4;

  const visual = (
    <ChartFrame
      title={
        locale === "bn"
          ? "ক্ষতির রেখা বনাম ধাপ · f(x, y) = (x² + 25y²) / 2"
          : "Loss vs. step · f(x, y) = (x² + 25y²) / 2"
      }
      provenance="illustrative"
      provenanceNote={
        locale === "bn"
          ? "P03 ডিজাইন সিস্টেমের স্থির চিত্রিত উদাহরণ; P04-এ লাইভ ওয়ার্কার কার্নেল যুক্ত হবে।"
          : "Fixed illustrative dataset for the P03 design specimen; live worker execution connects in P04."
      }
      locale={locale}
      xLabel={locale === "bn" ? "ধাপ (t)" : "Step (t)"}
      yLabel={locale === "bn" ? "ক্ষতি f(x, y)" : "Loss f(x, y)"}
      resultSeries={visibleResultSeries}
      predictionSeries={predictionSeries}
      activeIndex={clampedStep}
      activeTermId={activeTermId}
      onTermSelect={setActiveTermId}
      greyscale={greyscale}
      summary={
        locale === "bn"
          ? `চিত্রিত উদাহরণ (η = ${toLocaleDigits(String(eta), locale)}): ধাপ ${toLocaleDigits(String(clampedStep), locale)}-এ ক্ষতি ${formatNumber(current?.loss, { digits: 4, locale })}। গেরুয়া ড্যাশ রেখা অনুমান এবং নীল অখণ্ড রেখা গতিপথ নির্দেশ করে।`
          : `Illustrative data (η = ${eta}): at step ${clampedStep}, loss is ${formatNumber(current?.loss, { digits: 4, locale })}. Ochre dashed line shows learner prediction; solid blue line shows the trajectory.`
      }
      extraActions={
        <button
          type="button"
          className={`tf-btn ${greyscale ? "tf-btn--selected" : ""}`}
          aria-pressed={greyscale}
          onClick={() => setGreyscale((g) => !g)}
        >
          {t.greyscaleToggle}
        </button>
      }
    />
  );

  const controls = (
    <>
      <Notice
        kind="warning"
        title={
          locale === "bn"
            ? "চিত্রিত নমুনা (P03 ডিজাইন সিস্টেম)"
            : "Illustrative specimen (P03 design system)"
        }
        message={
          locale === "bn"
            ? "এই পাতার সংখ্যাগুলো ডিজাইন সিস্টেম যাচাইয়ের জন্য পূর্বনির্ধারিত চিত্রিত মান। P04-এ এই ওয়ার্কস্পেস PL-04 ওয়েব ওয়ার্কার কার্নেলের সাথে যুক্ত হবে।"
            : "This clickable lesson uses fixed illustrative values to test the P03 instrument layout and components. Live PL-04 worker execution connects in P04."
        }
      />

      <RunBar
        locale={locale}
        step={clampedStep}
        totalSteps={maxStep}
        seed={seed}
        status={status}
        runLabel={
          locale === "bn"
            ? `${toLocaleDigits(String(maxStep), locale)}টি ধাপ চালান`
            : `Run ${maxStep} steps`
        }
        locked={prediction === null}
        lockedReason={
          locale === "bn"
            ? "পরীক্ষা চালানোর আগে আপনার অনুমান সংরক্ষণ করুন।"
            : "Record your prediction before running the steps."
        }
        divergedSummary={
          locale === "bn"
            ? `ধাপ ${toLocaleDigits(String(clampedStep), locale)}-এ ক্ষতি সীমা ছাড়িয়েছে (η > 2/L = ০.০৮)। শেষ সসীম অবস্থা দেখানো হচ্ছে।`
            : `Diverged at step ${clampedStep} because η exceeds the stability bound 2/L = 0.08. Showing the last finite state.`
        }
        onRun={() => setRunning(true)}
        onPause={() => setRunning(false)}
        onStep={() => setStep((s) => Math.min(maxStep, s + 1))}
        onBack={() => {
          setRunning(false);
          setStep((s) => Math.max(0, s - 1));
        }}
        onReset={() => {
          setRunning(false);
          setStep(0);
        }}
        onSeedChange={setSeed}
      />

      <fieldset className="tf-gate__modes tf-fieldset-reset">
        <legend className="tf-sr-only">
          {locale === "bn" ? "দ্রুত প্রিসেট" : "Learning rate presets"}
        </legend>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`tf-btn ${eta === p.eta ? "tf-btn--selected" : ""}`}
            aria-pressed={eta === p.eta}
            onClick={() => {
              setRunning(false);
              setEta(p.eta);
              setStep(0);
            }}
          >
            {locale === "bn" ? p.labelBn : p.labelEn}
          </button>
        ))}
      </fieldset>

      <ParameterControl
        label={locale === "bn" ? "লার্নিং রেট (η)" : "Learning rate (η)"}
        value={eta}
        defaultValue={0.07}
        min={0.01}
        max={0.12}
        step={0.01}
        locale={locale}
        onChange={(next) => {
          setRunning(false);
          setEta(next);
          setStep(0);
        }}
      />

      <StateInspector
        title={locale === "bn" ? "বর্তমান অবস্থা (চিত্রিত)" : "Current state (illustrative)"}
        locale={locale}
        entries={[
          { key: "x", label: "x", value: current?.x, previous: previous?.x },
          { key: "y", label: "y", value: current?.y, previous: previous?.y },
          { key: "grad_x", label: "∂f/∂x", value: current?.gradX, previous: previous?.gradX },
          { key: "grad_y", label: "∂f/∂y", value: current?.gradY, previous: previous?.gradY },
          {
            key: "loss",
            label: locale === "bn" ? "ক্ষতি f(x, y)" : "Loss f(x, y)",
            value: current?.loss,
            previous: previous?.loss,
          },
        ]}
      />
    </>
  );

  const guidance = (
    <>
      <PredictionGate
        locale={locale}
        prompt={
          locale === "bn"
            ? `শুরু (৫, ১) এবং η = ${toLocaleDigits(String(eta), locale)} হলে ২০ ধাপে কী ঘটবে?`
            : `Starting at (5, 1) with η = ${eta}, what will happen over 20 steps?`
        }
        allowedModes={["choose", "draw", "type"]}
        choices={choices}
        initialDrawPoints={[25, 12, 5, 2, 0.8]}
        drawMaxY={28}
        submitted={prediction}
        onSubmit={(sub) => {
          setPrediction(sub);
          setStep(0);
        }}
      />

      <MathFormula
        locale={locale}
        label={locale === "bn" ? "আপডেট সমীকরণ" : "Update equation"}
        latex="x_{t+1} = x_t - \eta \nabla f(x_t)"
        spokenText={
          locale === "bn"
            ? "এক্স টি প্লাস ওয়ান সমান এক্স টি বিয়োগ ইটা গুণ নাবলা এফ অব এক্স টি। যেকোনো পদে ফোকাস বা হোভার করলে কোড ও চার্টে মিল দেখা যাবে।"
            : "x at step t plus 1 equals x at step t minus eta times the gradient of f at x t. Hover or focus a term to highlight the linked code and chart mark."
        }
        linkedTerms={[
          { id: "state", symbol: "x_t", meaning: locale === "bn" ? "অবস্থান" : "position" },
          { id: "eta", symbol: "η", meaning: locale === "bn" ? "লার্নিং রেট" : "learning rate" },
          { id: "grad", symbol: "∇f", meaning: locale === "bn" ? "গ্রেডিয়েন্ট" : "gradient" },
          { id: "loss", symbol: "f(x)", meaning: locale === "bn" ? "ক্ষতি" : "loss" },
        ]}
        activeTermId={activeTermId}
        onTermSelect={setActiveTermId}
      >
        <mrow>
          <LinkedMathTerm termId="state" activeTermId={activeTermId}>
            <msub>
              <mi>x</mi>
              <mrow>
                <mi>t</mi>
                <mo>+</mo>
                <mn>1</mn>
              </mrow>
            </msub>
          </LinkedMathTerm>
          <mo>=</mo>
          <LinkedMathTerm termId="state" activeTermId={activeTermId}>
            <msub>
              <mi>x</mi>
              <mi>t</mi>
            </msub>
          </LinkedMathTerm>
          <mo>−</mo>
          <LinkedMathTerm termId="eta" activeTermId={activeTermId}>
            <mi>η</mi>
          </LinkedMathTerm>
          <mo>·</mo>
          <LinkedMathTerm termId="grad" activeTermId={activeTermId}>
            <mrow>
              <mo>∇</mo>
              <mi>f</mi>
              <mo>(</mo>
              <msub>
                <mi>x</mi>
                <mi>t</mi>
              </msub>
              <mo>)</mo>
            </mrow>
          </LinkedMathTerm>
        </mrow>
      </MathFormula>

      <CodeView
        title={locale === "bn" ? "ধাপ ফাংশন (Python)" : "Step function (Python)"}
        code={GD_CODE}
        language="python"
        activeLine={activeLine}
        termLinks={GD_TERM_LINKS}
        activeTermId={activeTermId}
        onTermSelect={setActiveTermId}
        locale={locale}
      />

      <HintLadder
        locale={locale}
        title={locale === "bn" ? "ইঙ্গিতের ধাপ" : "Hint ladder"}
        hints={
          locale === "bn"
            ? [
                "y অক্ষে বক্রতা L = ২৫, যা x অক্ষের (১) তুলনায় ২৫ গুণ খাড়া।",
                "স্থিতিশীলতার সীমা η < 2 / L = ২ / ২৫ = ০.০৮।",
              ]
            : [
                "The curvature along y is L = 25, which is 25 times steeper than along x (1).",
                "The stability threshold is η < 2 / L = 2 / 25 = 0.08.",
              ]
        }
        fullSolution={
          locale === "bn"
            ? "η = ০.০৭ হলে |1 − 25η| = ০.৭৫ < ১, তাই y দিকে চিহ্ন বদলে দোলন হয় কিন্তু বিস্তার কমে শূন্যের দিকে যায়।"
            : "At η = 0.07, |1 − 25η| = 0.75 < 1, so y alternates sign on each step while shrinking toward zero."
        }
      />

      <ComparisonTable
        locale={locale}
        title={locale === "bn" ? "দুটো রানের তুলনা (চিত্রিত)" : "Compare two runs (illustrative)"}
        runALabel={locale === "bn" ? "রান ক (η = ০.০৪)" : "Run A (η = 0.04)"}
        runBLabel={locale === "bn" ? "রান খ (η = ০.০৭)" : "Run B (η = 0.07)"}
        rows={[
          {
            id: "eta",
            label: locale === "bn" ? "লার্নিং রেট (η)" : "Learning rate (η)",
            runA: toLocaleDigits("0.04", locale),
            runB: toLocaleDigits("0.07", locale),
          },
          {
            id: "loss20",
            label: locale === "bn" ? "ধাপ ২০-এ ক্ষতি" : "Loss at step 20",
            runA: toLocaleDigits("2.4414", locale),
            runB: toLocaleDigits("0.6860", locale),
          },
          {
            id: "start",
            label: locale === "bn" ? "শুরুর বিন্দু" : "Start position",
            runA: toLocaleDigits("(5, 1)", locale),
            runB: toLocaleDigits("(5, 1)", locale),
          },
          {
            id: "steps",
            label: locale === "bn" ? "মোট ধাপ" : "Total steps",
            runA: toLocaleDigits("20", locale),
            runB: toLocaleDigits("20", locale),
          },
        ]}
      />
    </>
  );

  return (
    <WorkspaceShell
      locale={locale}
      title={locale === "bn" ? "গ্রেডিয়েন্ট ডিসেন্ট নমুনা" : "Gradient descent specimen"}
      siteName={siteName}
      switchLanguageHref={switchLanguageHref}
      designSystemHref={designSystemHref}
      statusHref={statusHref}
      conceptSteps={conceptSteps}
      visual={visual}
      controls={controls}
      guidance={guidance}
    />
  );
}
