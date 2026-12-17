import {
  type Behaviour,
  type GradientDescentConfig,
  gradientDescent,
  RANGES,
  SURFACES,
  type Surface,
} from "@tensorfoundry/kernels";
import {
  can,
  EMPTY_GATE,
  type ExperimentRecord,
  explore,
  finishRun,
  type Gate,
  hypothesis,
  type Imported,
  MAX_RECORD_BYTES,
  modeOf,
  needsPrediction,
  predict,
  predictionFor,
  RECORD_SCHEMA,
  RecordError,
  readRecord,
  writeRecord,
} from "@tensorfoundry/runtime";
import { EMPTY, Session, type SessionView, type WorkerLike } from "@tensorfoundry/runtime/client";
import {
  ChartFrame,
  CodeView,
  ComparisonTable,
  type ConceptStep,
  type DataPoint,
  formatNumber,
  HintLadder,
  LinkedMathTerm,
  type Locale,
  MathFormula,
  Notice,
  ParameterControl,
  type PredictionChoice,
  PredictionGate,
  type PredictionSubmission,
  RunBar,
  type RunStatus,
  StateInspector,
  type TermLinkRule,
  toLocaleDigits,
  useLinkedTerm,
  WorkspaceShell,
} from "@tensorfoundry/ui";
import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  buildExplainChallenge,
  buildScopedSolution,
  LESSON_COPY,
  localizeRuntimeError,
} from "../content/gradient-descent-lesson.ts";
import { loadLessonState, saveLessonState } from "../lib/lesson-state.ts";
import { type PathPoint, TrajectoryPathChart } from "./TrajectoryPathChart.tsx";

export interface GradientDescentLessonLabProps {
  readonly locale: Locale;
  readonly siteName: string;
  readonly preGrid?: ReactNode;
}

const DEFAULT_CONFIG: GradientDescentConfig = {
  surface: "quadratic",
  x0: 5,
  y0: 1,
  lr: 0.07,
  steps: 20,
};

const GD_TERM_LINKS: readonly TermLinkRule[] = [
  { termId: "eta", match: "eta" },
  { termId: "grad", match: "gx" },
  { termId: "grad", match: "gy" },
  { termId: "theta", match: "x_next" },
  { termId: "theta", match: "y_next" },
  { termId: "loss", match: "loss" },
];

const INITIAL_DRAW_POINTS: readonly (number | null)[] = [null, null, null, null, null];

const noop = () => () => {};

/** Bundler-recognized single-expression module worker factory (docs/astro-integration.md). */
function createPl04Worker(): WorkerLike {
  return new Worker(new URL("../workers/pl04.worker.ts", import.meta.url), { type: "module" });
}

function useLiveSession(): readonly [Session | null, SessionView] {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const created = new Session(createPl04Worker);
    setSession(created);
    return () => created.dispose();
  }, []);
  const getSnapshot = () => session?.view ?? EMPTY;
  const view = useSyncExternalStore(session?.subscribe ?? noop, getSnapshot, () => EMPTY);
  return [session, view] as const;
}

function detectEngine(): ExperimentRecord["environment"]["userAgentFamily"] {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrom(e|ium)\//.test(ua)) return "chromium";
  return /AppleWebKit\//.test(ua) ? "webkit" : "other";
}

function mapSessionStatus(view: SessionView): RunStatus {
  if (view.status === "running") return "running";
  if (view.status === "pausing" || view.status === "cancelling") return "computing-slow";
  if (view.status === "interrupted") return "interrupted";
  if (view.status === "failed") {
    return view.furthest === 0 ? "interrupted" : "diverged";
  }
  if (view.status === "limited") return "limit-reached";
  return "idle";
}

function isComputedTerminal(view: SessionView): boolean {
  if (view.run <= 0) return false;
  if (view.status === "completed" || view.status === "limited") return true;
  if (view.status === "failed" && view.furthest > 0) return true;
  return false;
}

function toRuntimePrediction(sub: PredictionSubmission): {
  readonly kind: "choice";
  readonly value: string;
  readonly confidence: number;
} {
  const value = sub.unknown
    ? "unsure"
    : sub.mode === "choose" && sub.choiceId
      ? sub.choiceId.toLowerCase().replace(/[^a-z0-9-]/g, "-")
      : sub.mode === "draw"
        ? "drawn-curve"
        : "typed-note";
  return {
    kind: "choice",
    value,
    confidence: Math.min(5, Math.max(1, Math.round(sub.confidence))),
  };
}

/** Native MathML rendering for the active surface equation (closes B5c). */
function renderSurfaceMathMl(surface: Surface): ReactNode {
  if (surface === "quadratic") {
    return (
      <mrow>
        <mi>f</mi>
        <mo>(</mo>
        <mi>x</mi>
        <mo>,</mo>
        <mi>y</mi>
        <mo>)</mo>
        <mo>=</mo>
        <mfrac>
          <mrow>
            <msup>
              <mi>x</mi>
              <mn>2</mn>
            </msup>
            <mo>+</mo>
            <mn>25</mn>
            <msup>
              <mi>y</mi>
              <mn>2</mn>
            </msup>
          </mrow>
          <mn>2</mn>
        </mfrac>
      </mrow>
    );
  }
  if (surface === "valley") {
    return (
      <mrow>
        <mi>f</mi>
        <mo>(</mo>
        <mi>x</mi>
        <mo>,</mo>
        <mi>y</mi>
        <mo>)</mo>
        <mo>=</mo>
        <mfrac>
          <mrow>
            <msup>
              <mrow>
                <mo>(</mo>
                <mn>1</mn>
                <mo>−</mo>
                <mi>x</mi>
                <mo>)</mo>
              </mrow>
              <mn>2</mn>
            </msup>
            <mo>+</mo>
            <mn>10</mn>
            <msup>
              <mrow>
                <mo>(</mo>
                <mi>y</mi>
                <mo>−</mo>
                <msup>
                  <mi>x</mi>
                  <mn>2</mn>
                </msup>
                <mo>)</mo>
              </mrow>
              <mn>2</mn>
            </msup>
          </mrow>
          <mn>2</mn>
        </mfrac>
      </mrow>
    );
  }
  if (surface === "saddle") {
    return (
      <mrow>
        <mi>f</mi>
        <mo>(</mo>
        <mi>x</mi>
        <mo>,</mo>
        <mi>y</mi>
        <mo>)</mo>
        <mo>=</mo>
        <mfrac>
          <mrow>
            <msup>
              <mi>x</mi>
              <mn>2</mn>
            </msup>
            <mo>−</mo>
            <msup>
              <mi>y</mi>
              <mn>2</mn>
            </msup>
          </mrow>
          <mn>2</mn>
        </mfrac>
      </mrow>
    );
  }
  return (
    <mrow>
      <mi>f</mi>
      <mo>(</mo>
      <mi>x</mi>
      <mo>,</mo>
      <mi>y</mi>
      <mo>)</mo>
      <mo>=</mo>
      <mfrac>
        <msup>
          <mrow>
            <mo>(</mo>
            <msup>
              <mi>x</mi>
              <mn>2</mn>
            </msup>
            <mo>−</mo>
            <mn>1</mn>
            <mo>)</mo>
          </mrow>
          <mn>2</mn>
        </msup>
        <mn>4</mn>
      </mfrac>
      <mo>+</mo>
      <mfrac>
        <msup>
          <mi>y</mi>
          <mn>2</mn>
        </msup>
        <mn>2</mn>
      </mfrac>
    </mrow>
  );
}

interface CompletedRunRecord {
  readonly key: string;
  readonly configKey: string;
  readonly label: string;
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly end: ExperimentRecord["result"]["end"];
  readonly finalStep: number;
  readonly finalLoss: number | null;
  readonly finalX: number | null;
  readonly finalY: number | null;
  readonly behaviour: Behaviour;
  readonly behaviourLabel: string;
  readonly near: "minimum" | "saddle" | "none";
  readonly hiddenWarning: boolean;
  readonly summary: NonNullable<SessionView["summary"]>;
  readonly originalPrediction: PredictionSubmission | null;
  readonly runtimePrediction: ReturnType<typeof toRuntimePrediction> | null;
  readonly mode: "prediction" | "exploration";
}

interface ImportedClaim {
  readonly configKey: string;
  readonly steps: number;
  readonly end: string;
  readonly loss: number | null;
  readonly x: number | null;
  readonly y: number | null;
  readonly behaviour: string | null;
}

function configIdentity(cfg: GradientDescentConfig, seed: number): string {
  return `${cfg.surface}|${cfg.x0}|${cfg.y0}|${cfg.lr}|${cfg.steps}|${seed}`;
}

export function GradientDescentLessonLab({
  locale,
  siteName,
  preGrid,
}: GradientDescentLessonLabProps) {
  const copy = LESSON_COPY[locale];
  const linked = useLinkedTerm();
  const [session, view] = useLiveSession();
  const seekId = useId();
  const importFileId = useId();
  const importPasteId = useId();
  const reflectionId = useId();

  const [config, setConfig] = useState<GradientDescentConfig>(DEFAULT_CONFIG);
  const [seed, setSeed] = useState<number>(42);

  // Authoritative runtime prediction gate (A3, B3): immutable original prediction per hypothesis
  const [gate, setGate] = useState<Gate>(EMPTY_GATE);
  const [uiPredictionsByHyp, setUiPredictionsByHyp] = useState<
    Readonly<Record<string, PredictionSubmission>>
  >({});
  const [editingPrediction, setEditingPrediction] = useState<boolean>(true);

  // Completed runs preserved across seek-back (B2)
  const [completedRuns, setCompletedRuns] = useState<readonly CompletedRunRecord[]>([]);
  const [activeCompletedRun, setActiveCompletedRun] = useState<CompletedRunRecord | null>(null);

  // Explain stage state per completed run key (A4)
  const [explainChoiceByKey, setExplainChoiceByKey] = useState<Readonly<Record<string, string>>>(
    {},
  );
  const [explainCheckedByKey, setExplainCheckedByKey] = useState<Readonly<Record<string, boolean>>>(
    {},
  );
  const [reflectionByKey, setReflectionByKey] = useState<Readonly<Record<string, string>>>({});

  // Landscape phone chart tab (A5)
  const [landscapeChartTab, setLandscapeChartTab] = useState<"loss" | "path">("loss");

  // Experiment record import / export state (tf-experiment/1, C3)
  const [importText, setImportText] = useState<string>("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importedNotice, setImportedNotice] = useState<string | null>(null);
  const [importedReadOnly, setImportedReadOnly] = useState<Imported | null>(null);
  const [importedClaim, setImportedClaim] = useState<ImportedClaim | null>(null);
  const [lastExportedJson, setLastExportedJson] = useState<string | null>(null);

  // Transfer exercises state (L05 — locked until a predicted run finishes, A2)
  const [transferAnswers, setTransferAnswers] = useState<Readonly<Record<string, string>>>({});
  const [transferChecked, setTransferChecked] = useState<Readonly<Record<string, boolean>>>({});

  const hypKey = useMemo(
    () =>
      hypothesis({
        surface: config.surface,
        x0: config.x0,
        y0: config.y0,
        lr: config.lr,
      }),
    [config.surface, config.x0, config.y0, config.lr],
  );
  const activeCfgKey = configIdentity(config, seed);

  // Restore non-PII local learning state after hydration (only if a real cycle was previously completed)
  useEffect(() => {
    const saved = loadLessonState();
    if (saved.predictedHypotheses.length > 0 && saved.freeExploration) {
      setGate((prev) => ({ ...prev, cycleDone: true, exploring: true }));
    }
  }, []);

  // Initialize PL-04 in the Web Worker whenever config or seed changes
  useEffect(() => {
    if (!session) return;
    session.init(gradientDescent, config, seed);
  }, [session, config, seed]);

  const currentPrediction = uiPredictionsByHyp[hypKey] ?? null;
  const runtimePredForHyp = predictionFor(gate, hypKey);
  const effectiveNeedsPred = needsPrediction(gate, hypKey) && currentPrediction === null;
  const workerUnavailable =
    view.status === "interrupted" || (view.status === "failed" && view.furthest === 0);
  const runLocked =
    workerUnavailable ||
    effectiveNeedsPred ||
    (editingPrediction && !gate.exploring && currentPrediction === null) ||
    (editingPrediction && !gate.exploring && currentPrediction !== null);

  const activeRunMatchesConfig =
    view.config !== null &&
    view.config.surface === config.surface &&
    view.config.x0 === config.x0 &&
    view.config.y0 === config.y0 &&
    view.config.lr === config.lr &&
    view.config.steps === config.steps;

  // Once the learner has observed >= 1 computed step (or completed this run), lock the original prediction (A3)
  const hasObservedForActiveConfig =
    (activeRunMatchesConfig && view.furthest > 0) ||
    (activeCompletedRun !== null && activeCompletedRun.configKey === activeCfgKey);

  // Capture completed run honestly ONCE per terminal completion so later toggles (e.g. Free exploration)
  // never retroactively overwrite the completed run's original prediction or mode (A3, B3).
  const lastRecordedCompletionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeRunMatchesConfig || !isComputedTerminal(view) || !view.summary) return;
    if (effectiveNeedsPred) return;
    const summary = view.summary;
    const completionSig = `${activeCfgKey}|${view.status}|${view.furthest}|${String(summary.loss ?? "")}`;
    if (lastRecordedCompletionRef.current === completionSig) return;
    lastRecordedCompletionRef.current = completionSig;
    const finalLoss = typeof summary.loss === "number" ? summary.loss : null;
    const finalX = typeof summary.x === "number" ? summary.x : null;
    const finalY = typeof summary.y === "number" ? summary.y : null;
    const behRaw: Behaviour =
      typeof summary.behaviour === "string" ? (summary.behaviour as Behaviour) : "undecided";
    const nearRaw: "minimum" | "saddle" | "none" =
      summary.near === "minimum" ? "minimum" : summary.near === "saddle" ? "saddle" : "none";
    const behLabel = copy.behaviours[behRaw] ?? behRaw;
    const runKey = `${hypKey}|steps=${config.steps}`;
    const label = `${copy.surfaces[config.surface].name} · η = ${toLocaleDigits(String(config.lr), locale)}`;
    const endMap: Record<string, ExperimentRecord["result"]["end"]> = {
      completed: "completed",
      stopped: "stopped",
      limited: "limited",
      failed: "failed",
    };

    const origPred = currentPrediction;
    const rtPred = runtimePredForHyp ?? (origPred ? toRuntimePrediction(origPred) : null);
    const runMode = modeOf(gate, hypKey);

    const record: CompletedRunRecord = {
      key: runKey,
      configKey: activeCfgKey,
      label,
      config,
      seed,
      end: endMap[view.status] ?? "completed",
      finalStep: view.furthest,
      finalLoss,
      finalX,
      finalY,
      behaviour: behRaw,
      behaviourLabel: behLabel,
      near: nearRaw,
      hiddenWarning: summary.hidden === "part-does-not-shrink",
      summary,
      originalPrediction: origPred,
      runtimePrediction: rtPred,
      mode: runMode,
    };

    setActiveCompletedRun(record);
    setCompletedRuns((prev) => {
      const idx = prev.findIndex((r) => r.key === runKey);
      if (idx >= 0) {
        const nextList = [...prev];
        nextList[idx] = record;
        return nextList;
      }
      return [...prev, record];
    });
  }, [
    activeRunMatchesConfig,
    view,
    effectiveNeedsPred,
    hypKey,
    activeCfgKey,
    config,
    seed,
    copy,
    locale,
    currentPrediction,
    runtimePredForHyp,
    gate,
  ]);

  // Clear activeCompletedRun only when activeCfgKey no longer matches it (NEVER on seek-back — B2)
  const completedForCurrent =
    activeCompletedRun && activeCompletedRun.configKey === activeCfgKey ? activeCompletedRun : null;

  const hasAnyCompletedPredictedRun = useMemo(
    () => completedRuns.some((r) => r.mode === "prediction"),
    [completedRuns],
  );

  // Extract live computed loss & 2D (x, y) series only when view matches active config (fixes V1 single-frame flicker)
  const { lossSeries, pathPoints, currentStepState } = useMemo(() => {
    if (!activeRunMatchesConfig) {
      return {
        lossSeries: [] as DataPoint[],
        pathPoints: [] as PathPoint[],
        currentStepState: {
          x: null as number | null,
          y: null as number | null,
          loss: null as number | null,
          gx: null as number | null,
          gy: null as number | null,
          update: null as number | null,
        },
      };
    }
    const cols = view.columns;
    const stride = cols.length;
    const xIdx = cols.indexOf("x");
    const yIdx = cols.indexOf("y");
    const lossIdx = cols.indexOf("loss");
    const gxIdx = cols.indexOf("gx");
    const gyIdx = cols.indexOf("gy");
    const updIdx = cols.indexOf("update");

    const lossPts: DataPoint[] = [];
    const pathPts: PathPoint[] = [];
    if (stride > 0 && view.rows.length >= stride) {
      const maxShown = Math.min(view.step, Math.floor(view.rows.length / stride) - 1);
      for (let s = 0; s <= maxShown; s++) {
        const base = s * stride;
        const xVal = xIdx >= 0 ? (view.rows[base + xIdx] ?? Number.NaN) : Number.NaN;
        const yVal = yIdx >= 0 ? (view.rows[base + yIdx] ?? Number.NaN) : Number.NaN;
        const lossVal = lossIdx >= 0 ? (view.rows[base + lossIdx] ?? Number.NaN) : Number.NaN;
        lossPts.push({ x: s, y: Number.isFinite(lossVal) ? lossVal : null });
        if (Number.isFinite(xVal) && Number.isFinite(yVal)) {
          pathPts.push({ step: s, x: xVal, y: yVal });
        }
      }
      if (view.status === "failed" && view.furthest > 0) {
        lossPts.push({ x: maxShown + 1, y: null });
      }
    }

    const activeBase = stride > 0 ? view.step * stride : -1;
    const readCol = (idx: number): number | null => {
      if (activeBase < 0 || idx < 0 || activeBase + idx >= view.rows.length) return null;
      const v = view.rows[activeBase + idx];
      return v !== undefined && Number.isFinite(v) ? v : null;
    };

    return {
      lossSeries: lossPts,
      pathPoints: pathPts,
      currentStepState: {
        x: readCol(xIdx),
        y: readCol(yIdx),
        loss: readCol(lossIdx),
        gx: readCol(gxIdx),
        gy: readCol(gyIdx),
        update: readCol(updIdx),
      },
    };
  }, [activeRunMatchesConfig, view.columns, view.rows, view.step, view.status, view.furthest]);

  const surfaceMeta = copy.surfaces[config.surface];

  const applyConfigUpdate = (next: GradientDescentConfig) => {
    const nextHyp = hypothesis({
      surface: next.surface,
      x0: next.x0,
      y0: next.y0,
      lr: next.lr,
    });
    const sameConfig =
      next.surface === config.surface &&
      next.x0 === config.x0 &&
      next.y0 === config.y0 &&
      next.lr === config.lr &&
      next.steps === config.steps;
    if (sameConfig) return;
    lastRecordedCompletionRef.current = null;
    setConfig(next);
    setActiveCompletedRun(null);
    setImportedReadOnly(null);
    if (nextHyp !== hypKey) {
      setEditingPrediction(!uiPredictionsByHyp[nextHyp]);
    }
  };

  const handleResetRun = () => {
    lastRecordedCompletionRef.current = null;
    setActiveCompletedRun(null);
    if (workerUnavailable) {
      session?.init(gradientDescent, config, seed);
    } else {
      session?.reset();
    }
  };

  const handleStartNewAttempt = () => {
    // A3: Changing prediction after observation always resets to step 0 first (no retroactive rewrite)
    lastRecordedCompletionRef.current = null;
    setActiveCompletedRun(null);
    session?.reset();
    setUiPredictionsByHyp((prev) => {
      const next = { ...prev };
      delete next[hypKey];
      return next;
    });
    setEditingPrediction(true);
  };

  const choices: readonly PredictionChoice[] =
    locale === "bn"
      ? [
          { id: "shrinks", label: "শেষের দিকে দোলন ছাড়াই ধাপগুলো ছোট হতে থাকবে" },
          { id: "oscillates-shrinks", label: "একপাশ থেকে অন্যপাশে দুলবে এবং ধাপগুলো ছোট হতে থাকবে" },
          { id: "cycles", label: "সমান বিস্তারে দুই পাশে দুলতে থাকবে (চক্র)" },
          { id: "grows", label: "ধাপগুলো আরও বড় হয়ে দ্রুত বেড়ে যাবে" },
          { id: "stationary", label: "শুরুর বিন্দুতেই স্থির থাকবে" },
        ]
      : [
          { id: "shrinks", label: "Steps shrink without oscillating by the end of the run" },
          { id: "oscillates-shrinks", label: "Oscillates across the valley while steps shrink" },
          { id: "cycles", label: "Cycles back and forth with constant amplitude" },
          { id: "grows", label: "Steps grow larger and diverge" },
          { id: "stationary", label: "Stays stationary at the starting point" },
        ];

  const conceptSteps: readonly ConceptStep[] =
    locale === "bn"
      ? [
          { id: "c1", label: "L01 · ভেক্টর ও ডট গুণফল", status: "example-prior" },
          { id: "c2", label: "L04 · ডেরিভেটিভ ও ঢাল", status: "example-prior" },
          { id: "c3", label: "L05 · গ্রেডিয়েন্ট ডিসেন্ট (PL-04)", status: "current" },
          { id: "c4", label: "L06 · সম্ভাব্যতা ও অনিশ্চয়তা", status: "example-next" },
        ]
      : [
          { id: "c1", label: "L01 · Vectors and dot products", status: "example-prior" },
          { id: "c2", label: "L04 · Derivatives and slope", status: "example-prior" },
          { id: "c3", label: "L05 · Gradient descent (PL-04)", status: "current" },
          { id: "c4", label: "L06 · Probability and uncertainty", status: "example-next" },
        ];

  const drawSteps = useMemo(() => {
    const t = config.steps;
    return [0, Math.round(t * 0.25), Math.round(t * 0.5), Math.round(t * 0.75), t];
  }, [config.steps]);

  const initialStep0Loss = currentStepState.loss ?? lossSeries[0]?.y ?? null;
  const drawMaxY = useMemo(() => {
    const startVal =
      typeof initialStep0Loss === "number" && Number.isFinite(initialStep0Loss)
        ? initialStep0Loss
        : 25;
    return Math.max(10, Math.ceil(Math.max(28, Math.abs(startVal) * 1.4)));
  }, [initialStep0Loss]);

  const drawnPredictionSeries: readonly DataPoint[] =
    currentPrediction &&
    !currentPrediction.unknown &&
    currentPrediction.mode === "draw" &&
    currentPrediction.drawnSeries
      ? currentPrediction.drawnSeries
      : [];

  const textualPredictionNote =
    currentPrediction && currentPrediction.mode !== "draw" ? currentPrediction.summary : undefined;

  // Export valid tf-experiment/1 JSON record preserving immutable original prediction & runtime mode (A3, B2, A9)
  const handleExportRecord = () => {
    if (!completedForCurrent) return;
    const record: ExperimentRecord = {
      schema: RECORD_SCHEMA,
      lab: gradientDescent.id,
      kernelVersion: gradientDescent.version,
      seed: completedForCurrent.seed,
      config: completedForCurrent.config,
      dataset: { kind: "none", id: completedForCurrent.config.surface },
      prediction: completedForCurrent.runtimePrediction,
      mode: completedForCurrent.mode,
      result: {
        label: "computed",
        end: completedForCurrent.end,
        steps: completedForCurrent.finalStep,
        summary: completedForCurrent.summary,
      },
      environment: { userAgentFamily: detectEngine() },
    };
    const json = writeRecord(record);
    setLastExportedJson(json);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tensorfoundry-${gradientDescent.id.toLowerCase()}-${completedForCurrent.config.surface}-eta${completedForCurrent.config.lr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const applyImportedSource = (raw: string) => {
    setImportError(null);
    setImportedNotice(null);
    setImportedReadOnly(null);
    if (!raw.trim()) return;
    try {
      const parsed = readRecord(raw, [gradientDescent]);
      if (parsed.kernel === null) {
        setImportedReadOnly(parsed);
        setImportedNotice(copy.labels.importedReadOnlyNote);
        return;
      }
      const nextCfg = parsed.record.config as unknown as GradientDescentConfig;
      const nextSeed = parsed.record.seed;
      const nextCfgKey = configIdentity(nextCfg, nextSeed);
      const nextHyp = hypothesis({
        surface: nextCfg.surface,
        x0: nextCfg.x0,
        y0: nextCfg.y0,
        lr: nextCfg.lr,
      });
      const sum = parsed.record.result.summary;
      setImportedClaim({
        configKey: nextCfgKey,
        steps: parsed.record.result.steps,
        end: parsed.record.result.end,
        loss: typeof sum.loss === "number" ? sum.loss : null,
        x: typeof sum.x === "number" ? sum.x : null,
        y: typeof sum.y === "number" ? sum.y : null,
        behaviour: typeof sum.behaviour === "string" ? sum.behaviour : null,
      });
      lastRecordedCompletionRef.current = null;
      setConfig(nextCfg);
      setSeed(nextSeed);
      setActiveCompletedRun(null);
      setUiPredictionsByHyp((prev) => {
        if (!prev[nextHyp]) return prev;
        const copyMap = { ...prev };
        delete copyMap[nextHyp];
        return copyMap;
      });
      setEditingPrediction(true);
      session?.init(gradientDescent, nextCfg, nextSeed);
      setImportedNotice(copy.labels.importedHiddenNote);
    } catch (err) {
      const rawMsg =
        err instanceof RecordError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Invalid record";
      setImportError(localizeRuntimeError(rawMsg, locale));
    }
  };

  // B6: Event-driven per-surface active code line mapped from PL-04 KernelEvents & linked terms
  const activeLine = useMemo(() => {
    const lines = surfaceMeta.codeLines;
    if (linked.activeTermId === "grad") return lines.grad;
    if (linked.activeTermId === "theta" || linked.activeTermId === "eta") return lines.update;
    if (linked.activeTermId === "loss") return lines.loss;
    if (!activeRunMatchesConfig || view.step === 0) return lines.init;
    if (view.status === "failed") return lines.loss;
    const gradEvt = view.events.find((e) => e.line === "gradient");
    if (gradEvt && gradEvt.values.gx === 0 && gradEvt.values.gy === 0) return lines.grad;
    const updateEvt = view.events.find((e) => e.line === "update");
    if (updateEvt) return lines.update;
    const lossEvt = view.events.find((e) => e.line === "loss");
    if (lossEvt) return lines.loss;
    return lines.update;
  }, [
    linked.activeTermId,
    activeRunMatchesConfig,
    view.step,
    view.status,
    view.events,
    surfaceMeta.codeLines,
  ]);

  const runStatus = mapSessionStatus(view);
  const busy =
    view.status === "running" ||
    view.status === "initializing" ||
    view.status === "seeking" ||
    view.status === "pausing" ||
    view.status === "cancelling";

  const workerStatusMessage =
    view.status === "interrupted"
      ? copy.labels.workerInterruptedMsg
      : view.status === "failed" && view.furthest === 0
        ? copy.labels.workerLoadFailedMsg
        : view.status === "failed" && view.error
          ? localizeRuntimeError(view.error.message, locale)
          : view.status === "limited"
            ? locale === "bn"
              ? "রানটাইম সীমা পূর্ণ হওয়ায় গণনা থেমেছে।"
              : "Stopped at the runtime safety limit."
            : undefined;

  // Explain stage state & deterministic comparison feedback (A4)
  const explainKey = completedForCurrent ? completedForCurrent.key : "";
  const explainChallenge = useMemo(
    () =>
      completedForCurrent
        ? buildExplainChallenge(completedForCurrent.config, completedForCurrent.behaviour, locale)
        : null,
    [completedForCurrent, locale],
  );
  const selectedExplainId = explainKey ? (explainChoiceByKey[explainKey] ?? "") : "";
  const isExplainChecked = explainKey ? Boolean(explainCheckedByKey[explainKey]) : false;
  const selectedExplainObj =
    explainChallenge?.choices.find((c) => c.id === selectedExplainId) ?? null;

  const predictionComparison = useMemo(() => {
    if (!completedForCurrent) return null;
    const orig = completedForCurrent.originalPrediction;
    if (!orig) {
      return {
        kind: "info" as const,
        text:
          locale === "bn"
            ? "এই রানটি মুক্ত অনুসন্ধান মোডে অনুমান ছাড়াই চালানো হয়েছে।"
            : "This run was executed in Exploration mode without a pre-run prediction.",
      };
    }
    if (orig.unknown) {
      return {
        kind: "info" as const,
        text:
          locale === "bn"
            ? "চালানোর আগে আপনি ‘এখনো নিশ্চিত নই’ নির্বাচন করেছেন—এটি সৎ বৈজ্ঞানিক চর্চা। এখন নিচের হিসাবকৃত প্রমাণ দেখে মূল কারণটি শনাক্ত করুন।"
            : "You selected “I don't know yet” before running—good scientific honesty. Use the computed trajectory above to identify the underlying mechanism below.",
      };
    }
    if (orig.mode === "choose") {
      const agreed = orig.choiceId === completedForCurrent.behaviour;
      return {
        kind: agreed ? ("success" as const) : ("warning" as const),
        text: agreed
          ? locale === "bn"
            ? `আপনার মূল অনুমান হিসাবকৃত প্রমাণের সাথে মিলেছে: ${completedForCurrent.behaviourLabel}।`
            : `Your original prediction matched the computed outcome: ${completedForCurrent.behaviourLabel}.`
          : locale === "bn"
            ? `আপনার মূল অনুমান (“${orig.summary}”) হিসাবকৃত ফলাফল (“${completedForCurrent.behaviourLabel}”) থেকে ভিন্ন। নিচের ধাপগুলোতে এর গাণিতিক কারণ যাচাই করুন।`
            : `Your original prediction (“${orig.summary}”) differs from the computed evidence (“${completedForCurrent.behaviourLabel}”). Use the mechanism question below to diagnose why.`,
      };
    }
    if (orig.mode === "draw" && orig.drawnSeries && orig.drawnSeries.length > 0) {
      const lossMap = new Map<number, number>();
      for (const pt of lossSeries) {
        if (typeof pt.y === "number" && Number.isFinite(pt.y)) lossMap.set(pt.x, pt.y);
      }
      let worst: { step: number; delta: number; pred: number; comp: number } | null = null;
      for (const p of orig.drawnSeries) {
        if (typeof p.y !== "number" || !Number.isFinite(p.y)) continue;
        const c = lossMap.get(p.x);
        if (c === undefined) continue;
        const delta = Math.abs(p.y - c);
        if (!worst || delta > worst.delta) {
          worst = { step: p.x, delta, pred: p.y, comp: c };
        }
      }
      return {
        kind: "info" as const,
        text: worst
          ? locale === "bn"
            ? `আঁকা অনুমান ও হিসাবকৃত ক্ষতির মধ্যে সর্বোচ্চ পার্থক্য ছিল ধাপ ${toLocaleDigits(String(worst.step), "bn")}-এ: Δ = ${formatNumber(worst.delta, { digits: 4, locale: "bn" })} (অনুমান ${formatNumber(worst.pred, { digits: 2, locale: "bn" })} বনাম হিসাবকৃত ${formatNumber(worst.comp, { digits: 4, locale: "bn" })})।`
            : `Largest gap between your drawn curve and computed loss was at step ${worst.step}: Δ = ${formatNumber(worst.delta, { digits: 4, locale })} (drawn ${formatNumber(worst.pred, { digits: 2, locale })} vs. computed ${formatNumber(worst.comp, { digits: 4, locale })}).`
          : locale === "bn"
            ? "আঁকা অনুমানের সাথে হিসাবকৃত ক্ষতির বক্ররেখা পাশাপাশি দেখানো হয়েছে।"
            : "Your drawn prediction is plotted beside the computed loss curve for comparison.",
      };
    }
    // Typed prediction: never invent semantic grading (A4)
    return {
      kind: "info" as const,
      text:
        locale === "bn"
          ? `আপনার লিখিত অনুমান (“${orig.summary}”) অক্ষত রাখা হয়েছে (মুক্ত-লেখা স্বয়ংক্রিয়ভাবে নম্বর পায় না)। হিসাবকৃত ফলাফলের সাথে এটি মিলিয়ে নিচের কারণটি বেছে নিন।`
          : `Your written prediction (“${orig.summary}”) is preserved verbatim (free text is not auto-graded). Compare your reasoning with the computed evidence and select the mechanism below.`,
    };
  }, [completedForCurrent, lossSeries, locale]);

  // Run-scoped solution eligibility (A2, B2, B3):
  // Requires a genuinely completed run of >= 2 steps (or stationary/overflow stop), NEVER unlocked by 1-step config or worker failure
  const canRevealSolution =
    completedForCurrent !== null &&
    (completedForCurrent.finalStep >= 2 ||
      completedForCurrent.behaviour === "stationary" ||
      completedForCurrent.end === "failed");

  const scopedSolutionText = completedForCurrent
    ? buildScopedSolution(
        completedForCurrent.config,
        completedForCurrent.finalStep,
        completedForCurrent.finalX,
        completedForCurrent.finalY,
        completedForCurrent.finalLoss,
        completedForCurrent.behaviour,
        locale,
      )
    : "";

  // Determine current active stage for the 5-stage stepper (Predict -> Run -> Observe -> Explain -> Transfer)
  const activeStageIndex =
    !currentPrediction && !gate.exploring
      ? 0
      : !completedForCurrent
        ? 1
        : !isExplainChecked
          ? 3
          : 4;

  // Live ARIA announcement when a run completes (C5)
  const liveRunAnnouncement = completedForCurrent
    ? locale === "bn"
      ? `রান সম্পন্ন হয়েছে: ${toLocaleDigits(String(completedForCurrent.finalStep), "bn")} ধাপ, শেষ ক্ষতি ${formatNumber(completedForCurrent.finalLoss, { digits: 4, locale: "bn" })}, আচরণ: ${completedForCurrent.behaviourLabel}।`
      : `Run completed: ${completedForCurrent.finalStep} steps, final loss ${formatNumber(completedForCurrent.finalLoss, { digits: 4, locale })}, observed behaviour: ${completedForCurrent.behaviourLabel}.`
    : "";

  const visual = (
    <div className="tf-live-visual-stack" data-landscape-tab={landscapeChartTab}>
      <nav
        className="tf-stage-strip"
        aria-label={locale === "bn" ? "বৈজ্ঞানিক শিখন ধাপ" : "Scientific learning cycle"}
      >
        {copy.labels.stageLabels.map((lbl, idx) => (
          <span
            key={lbl}
            className="tf-stage-pill"
            data-stage-state={
              idx < activeStageIndex ? "done" : idx === activeStageIndex ? "current" : "upcoming"
            }
            aria-current={idx === activeStageIndex ? "step" : undefined}
          >
            {lbl}
          </span>
        ))}
        {gate.exploring ? (
          <span className="tf-badge tf-badge--illustrative">{copy.labels.explorationBadge}</span>
        ) : null}
      </nav>

      <div
        className="tf-landscape-chart-tabs"
        role="tablist"
        aria-label={locale === "bn" ? "চার্ট পরিবর্তন" : "Switch chart view"}
      >
        <button
          type="button"
          role="tab"
          aria-selected={landscapeChartTab === "loss"}
          className={`tf-btn tf-btn--compact ${landscapeChartTab === "loss" ? "tf-btn--selected" : ""}`}
          onClick={() => setLandscapeChartTab("loss")}
        >
          {copy.labels.chartTabLoss}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={landscapeChartTab === "path"}
          className={`tf-btn tf-btn--compact ${landscapeChartTab === "path" ? "tf-btn--selected" : ""}`}
          onClick={() => setLandscapeChartTab("path")}
        >
          {copy.labels.chartTabPath}
        </button>
      </div>

      <div className="tf-chart-slot tf-chart-slot--loss">
        <ChartFrame
          title={`${copy.labels.lossChartTitle} · ${surfaceMeta.name}`}
          locale={locale}
          provenance="computed"
          provenanceNote={copy.labels.computedNote}
          xLabel={copy.labels.stepUnit}
          yLabel={copy.labels.lossUnit}
          xDomain={[0, config.steps]}
          resultSeries={lossSeries.length > 0 ? lossSeries : [{ x: 0, y: null }]}
          predictionSeries={drawnPredictionSeries}
          {...(textualPredictionNote ? { predictionTextNote: textualPredictionNote } : {})}
          activeIndex={Math.min(
            activeRunMatchesConfig ? view.step : 0,
            Math.max(0, lossSeries.length - 1),
          )}
          activeTermId={linked.activeTermId}
          summary={
            locale === "bn"
              ? `হিসাবকৃত ডেটা (${surfaceMeta.name}, η = ${toLocaleDigits(String(config.lr), locale)}): ধাপ ${toLocaleDigits(String(activeRunMatchesConfig ? view.step : 0), locale)}-এ ক্ষতি ${formatNumber(currentStepState.loss, { digits: 6, locale })}।`
              : `Computed data (${surfaceMeta.name}, η = ${config.lr}): at step ${activeRunMatchesConfig ? view.step : 0}, loss is ${formatNumber(currentStepState.loss, { digits: 6, locale })}.`
          }
        />
      </div>

      <div className="tf-chart-slot tf-chart-slot--path">
        <TrajectoryPathChart
          title={`${copy.labels.pathChartTitle} · ${surfaceMeta.name}`}
          surface={config.surface}
          locale={locale}
          provenanceLabel={copy.labels.computedBadge}
          provenanceNote={copy.labels.computedNote}
          points={pathPoints}
          activeStep={activeRunMatchesConfig ? view.step : 0}
          activeGrad={
            currentStepState.gx !== null && currentStepState.gy !== null
              ? { gx: currentStepState.gx, gy: currentStepState.gy }
              : null
          }
          stationaryPoints={surfaceMeta.stationaryPoints}
          summary={
            locale === "bn"
              ? `হিসাবকৃত দ্বিমাত্রিক গতিপথ: ধাপ ${toLocaleDigits(String(activeRunMatchesConfig ? view.step : 0), locale)}-এ অবস্থান (${formatNumber(currentStepState.x, { digits: 4, locale })}, ${formatNumber(currentStepState.y, { digits: 4, locale })})।`
              : `Computed 2D path: at step ${activeRunMatchesConfig ? view.step : 0}, position is (${formatNumber(currentStepState.x, { digits: 4, locale })}, ${formatNumber(currentStepState.y, { digits: 4, locale })}).`
          }
        />
      </div>
      <div className="tf-sr-only" aria-live="polite" role="status">
        {liveRunAnnouncement}
      </div>
    </div>
  );

  const runBar = (
    <div className="tf-live-run-stack">
      <RunBar
        locale={locale}
        step={activeRunMatchesConfig ? view.step : 0}
        totalSteps={config.steps}
        seed={seed}
        status={runStatus}
        runLabel={
          locale === "bn"
            ? `${toLocaleDigits(String(config.steps), locale)}টি ধাপ চালান`
            : `Run ${config.steps} steps`
        }
        locked={runLocked}
        lockedReason={
          workerUnavailable
            ? copy.labels.workerInterruptedMsg
            : locale === "bn"
              ? "নতুন সেটিংস চালানোর আগে আপনার অনুমান সংরক্ষণ করুন।"
              : "Save your prediction for this configuration before running."
        }
        {...(workerStatusMessage ? { statusSummary: workerStatusMessage } : {})}
        onRun={() => {
          if (!session || runLocked) return;
          if (view.status === "completed" && view.step === view.furthest) {
            handleResetRun();
            return;
          }
          session.run();
        }}
        onPause={() => session?.pause()}
        onStep={() => {
          if (!session || runLocked) return;
          session.step(1);
        }}
        onBack={() => {
          if (!session || !activeRunMatchesConfig || view.step <= 0) return;
          session.seek(view.step - 1);
        }}
        onReset={handleResetRun}
        onSeedChange={(nextSeed) => {
          const clamped = Math.max(0, Math.min(4_294_967_295, Math.trunc(nextSeed)));
          setSeed(clamped);
          setActiveCompletedRun(null);
        }}
      />
    </div>
  );

  const predictionSlot = (
    <div className="tf-prediction-stack">
      <PredictionGate
        locale={locale}
        hypothesisKey={hypKey}
        prompt={
          locale === "bn"
            ? `${surfaceMeta.name}, শুরু (${toLocaleDigits(String(config.x0), locale)}, ${toLocaleDigits(String(config.y0), locale)}), η = ${toLocaleDigits(String(config.lr), locale)} হলে কী ঘটবে?`
            : `On ${surfaceMeta.name.toLowerCase()} starting at (${config.x0}, ${config.y0}) with η = ${config.lr}, what will happen?`
        }
        allowedModes={["choose", "draw", "type"]}
        choices={choices}
        initialDrawPoints={INITIAL_DRAW_POINTS}
        drawMaxY={drawMaxY}
        drawSteps={drawSteps}
        submitted={currentPrediction}
        lockedAfterObservation={hasObservedForActiveConfig}
        lockedAfterObservationNote={copy.labels.lockedAfterObsNote}
        onStartNewAttempt={handleStartNewAttempt}
        newAttemptLabel={copy.labels.newAttemptBtn}
        onEditingChange={setEditingPrediction}
        onSubmit={(sub) => {
          // A3: Record immutable original prediction in the runtime gate (never overwritten once saved)
          setGate((prev) => predict(prev, hypKey, toRuntimePrediction(sub)));
          setUiPredictionsByHyp((prev) => ({ ...prev, [hypKey]: sub }));
          setEditingPrediction(false);
        }}
      />
      {gate.cycleDone ? (
        <label className="tf-radio-item tf-free-explore">
          <input
            type="checkbox"
            checked={gate.exploring}
            onChange={(e) => {
              const checked = e.target.checked;
              setGate((prev) => explore(prev, checked));
              const saved = loadLessonState();
              saveLessonState({
                predictedHypotheses: Array.from(new Set([...saved.predictedHypotheses, hypKey])),
                freeExploration: checked,
              });
            }}
          />
          <span>
            <strong>{copy.labels.freeExploreLabel}</strong> — {copy.labels.freeExploreHelp}
          </span>
        </label>
      ) : null}
    </div>
  );

  const behaviourVal = completedForCurrent
    ? completedForCurrent.behaviourLabel
    : copy.labels.pendingOutcome;

  const nearVal = completedForCurrent
    ? copy.nearLabels[completedForCurrent.near]
    : copy.labels.pendingOutcome;

  const showHiddenWarning = Boolean(completedForCurrent?.hiddenWarning);
  const isSeekingHistoricalStep =
    completedForCurrent !== null &&
    activeRunMatchesConfig &&
    view.step < completedForCurrent.finalStep;

  const controls = (
    <>
      <div className="tf-seek-bar">
        <label className="tf-seek-bar__label" htmlFor={seekId}>
          <span>{copy.labels.seekLabel}</span>
          <span className="tf-num">
            {toLocaleDigits(String(activeRunMatchesConfig ? view.step : 0), locale)} /{" "}
            {toLocaleDigits(String(activeRunMatchesConfig ? view.furthest : 0), locale)}
          </span>
        </label>
        <input
          id={seekId}
          type="range"
          className="tf-slider"
          min={0}
          max={Math.max(0, activeRunMatchesConfig ? view.furthest : 0)}
          step={1}
          value={Math.min(
            activeRunMatchesConfig ? view.step : 0,
            activeRunMatchesConfig ? view.furthest : 0,
          )}
          disabled={!activeRunMatchesConfig || view.furthest === 0 || !can(view.status, "seek")}
          aria-label={copy.labels.seekLabel}
          onChange={(e) => {
            const target = Number(e.target.value);
            if (Number.isInteger(target)) session?.seek(target);
          }}
        />
        {busy && can(view.status, "cancel") ? (
          <button
            type="button"
            className="tf-btn tf-btn--compact"
            onClick={() => session?.cancel()}
          >
            {copy.labels.cancelBtn}
          </button>
        ) : null}
      </div>

      {workerUnavailable ? (
        <div className="tf-panel-pad">
          <Notice
            kind="error"
            title={copy.labels.workerStoppedTitle}
            message={
              view.status === "interrupted"
                ? copy.labels.workerInterruptedMsg
                : copy.labels.workerLoadFailedMsg
            }
            actionLabel={copy.labels.retryWorkerBtn}
            onAction={handleResetRun}
          />
          <Notice
            kind="info"
            title={copy.labels.precomputedFallbackTitle}
            message={copy.labels.precomputedFallbackNote}
          />
        </div>
      ) : view.error ? (
        <div className="tf-panel-pad">
          <Notice
            kind="error"
            title={copy.labels.workerStoppedTitle}
            message={localizeRuntimeError(view.error.message, locale)}
          />
        </div>
      ) : null}

      {completedForCurrent && explainChallenge ? (
        <section className="tf-explain-panel" aria-labelledby="l05-explain-heading">
          <div className="tf-explain-panel__head">
            <h3 className="tf-subheading" id="l05-explain-heading">
              {copy.labels.explainHeading}
            </h3>
            <span className="tf-badge tf-badge--computed">{copy.labels.computedBadge}</span>
          </div>

          <div className="tf-explain-compare">
            <div className="tf-explain-compare__row">
              <strong>{copy.labels.explainOriginalPredLabel}:</strong>{" "}
              <span>
                {completedForCurrent.originalPrediction
                  ? completedForCurrent.originalPrediction.summary
                  : copy.labels.modeExplorationLabel}
              </span>
            </div>
            <div className="tf-explain-compare__row">
              <strong>{copy.labels.explainObservedLabel}:</strong>{" "}
              <span>
                {completedForCurrent.behaviourLabel} ({copy.labels.lossUnit}:{" "}
                <span className="tf-num">
                  {formatNumber(completedForCurrent.finalLoss, { digits: 4, locale })}
                </span>
                )
              </span>
            </div>
          </div>

          {predictionComparison ? (
            <Notice
              kind={predictionComparison.kind}
              title={copy.labels.explainCompareTitle}
              message={predictionComparison.text}
            />
          ) : null}

          <div className="tf-explain-challenge">
            <fieldset className="tf-fieldset-reset">
              <legend className="tf-transfer-card__prompt">{explainChallenge.prompt}</legend>
              <div className="tf-radio-list">
                {explainChallenge.choices.map((ch) => (
                  <label
                    key={ch.id}
                    className="tf-radio-item"
                    data-selected={selectedExplainId === ch.id ? "true" : "false"}
                  >
                    <input
                      type="radio"
                      name={`explain-${completedForCurrent.key}`}
                      value={ch.id}
                      checked={selectedExplainId === ch.id}
                      onChange={() => {
                        setExplainChoiceByKey((prev) => ({
                          ...prev,
                          [completedForCurrent.key]: ch.id,
                        }));
                        setExplainCheckedByKey((prev) => ({
                          ...prev,
                          [completedForCurrent.key]: false,
                        }));
                      }}
                    />
                    <span>{ch.label}</span>
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="tf-btn tf-btn--compact"
                disabled={!selectedExplainId}
                onClick={() => {
                  setExplainCheckedByKey((prev) => ({
                    ...prev,
                    [completedForCurrent.key]: true,
                  }));
                  // B3: Unlock Free Exploration only after completing a full predicted cycle (Predict -> Run -> Explain)
                  if (completedForCurrent.mode === "prediction") {
                    setGate((prev) => finishRun(prev, hypKey));
                    const saved = loadLessonState();
                    saveLessonState({
                      predictedHypotheses: Array.from(
                        new Set([...saved.predictedHypotheses, hypKey]),
                      ),
                    });
                  }
                }}
              >
                {copy.labels.explainCheckBtn}
              </button>
              {isExplainChecked && selectedExplainObj ? (
                <Notice
                  kind={selectedExplainObj.matches ? "success" : "warning"}
                  title={
                    selectedExplainObj.matches
                      ? copy.labels.transferCorrect
                      : copy.labels.transferIncorrect
                  }
                  message={selectedExplainObj.feedback}
                />
              ) : null}
            </fieldset>
          </div>

          <label className="tf-draw-point-field" htmlFor={reflectionId}>
            <span>{copy.labels.explainReflectionLabel}</span>
            <textarea
              id={reflectionId}
              className="tf-input"
              rows={2}
              placeholder={copy.labels.explainReflectionPlaceholder}
              value={reflectionByKey[completedForCurrent.key] ?? ""}
              onChange={(e) =>
                setReflectionByKey((prev) => ({
                  ...prev,
                  [completedForCurrent.key]: e.target.value,
                }))
              }
            />
            <span className="tf-muted">{copy.labels.explainReflectionNote}</span>
          </label>
        </section>
      ) : null}

      <div className="tf-preset-row">
        <fieldset className="tf-segmented tf-fieldset-reset">
          <legend className="tf-param__label">{copy.labels.surfaceLegend}</legend>
          {SURFACES.map((surf) => (
            <button
              key={surf}
              type="button"
              className={`tf-btn tf-btn--compact tf-segmented__btn ${config.surface === surf ? "tf-btn--selected" : ""}`}
              aria-pressed={config.surface === surf}
              onClick={() => {
                if (surf === config.surface) return;
                applyConfigUpdate({ ...config, surface: surf });
              }}
            >
              {copy.surfaces[surf].name}
            </button>
          ))}
        </fieldset>

        <fieldset className="tf-segmented tf-fieldset-reset">
          <legend className="tf-param__label">{copy.labels.presetsLegend}</legend>
          {copy.presets.map((p) => {
            const active =
              p.config.surface === config.surface &&
              p.config.x0 === config.x0 &&
              p.config.y0 === config.y0 &&
              p.config.lr === config.lr &&
              p.config.steps === config.steps;
            return (
              <button
                key={p.id}
                type="button"
                className={`tf-btn tf-btn--compact tf-segmented__btn ${active ? "tf-btn--selected" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  if (active) return;
                  applyConfigUpdate(p.config);
                }}
              >
                {p.label}
              </button>
            );
          })}
        </fieldset>
      </div>

      <div className="tf-param-grid">
        <ParameterControl
          locale={locale}
          label={copy.labels.lrLabel}
          value={config.lr}
          min={RANGES.lr[0]}
          max={RANGES.lr[1]}
          step={0.001}
          defaultValue={DEFAULT_CONFIG.lr}
          onChange={(lr) => applyConfigUpdate({ ...config, lr })}
        />
        <ParameterControl
          locale={locale}
          label={copy.labels.stepsLabel}
          value={config.steps}
          min={RANGES.steps[0]}
          max={RANGES.steps[1]}
          step={1}
          defaultValue={DEFAULT_CONFIG.steps}
          onChange={(steps) => applyConfigUpdate({ ...config, steps: Math.round(steps) })}
        />
        <ParameterControl
          locale={locale}
          label={copy.labels.x0Label}
          value={config.x0}
          min={RANGES.start[0]}
          max={RANGES.start[1]}
          step={0.05}
          defaultValue={DEFAULT_CONFIG.x0}
          onChange={(x0) => applyConfigUpdate({ ...config, x0 })}
        />
        <ParameterControl
          locale={locale}
          label={copy.labels.y0Label}
          value={config.y0}
          min={RANGES.start[0]}
          max={RANGES.start[1]}
          step={0.05}
          defaultValue={DEFAULT_CONFIG.y0}
          onChange={(y0) => applyConfigUpdate({ ...config, y0 })}
        />
      </div>

      {isSeekingHistoricalStep && completedForCurrent ? (
        <div className="tf-panel-pad">
          <Notice
            kind="info"
            title={locale === "bn" ? "ঐতিহাসিক ধাপ পরিদর্শন" : "Inspecting historical step"}
            message={copy.labels.inspectedStepNote(view.step, completedForCurrent.finalStep)}
          />
        </div>
      ) : null}

      {showHiddenWarning ? (
        <div className="tf-panel-pad">
          <Notice
            kind="warning"
            title={copy.labels.hiddenWarningTitle}
            message={copy.hiddenWarning}
          />
        </div>
      ) : null}

      <StateInspector
        title={`${copy.labels.inspectorPrefix} ${toLocaleDigits(String(activeRunMatchesConfig ? view.step : 0), locale)} (${copy.labels.computedBadge})`}
        locale={locale}
        entries={[
          { key: "x", label: "x", value: currentStepState.x },
          { key: "y", label: "y", value: currentStepState.y },
          { key: "loss", label: copy.labels.lossUnit, value: currentStepState.loss },
          { key: "gx", label: "∂f / ∂x", value: currentStepState.gx },
          { key: "gy", label: "∂f / ∂y", value: currentStepState.gy },
          { key: "update", label: "‖Δp‖", value: currentStepState.update },
          { key: "behaviour", label: copy.labels.behaviourLabel, value: behaviourVal },
          { key: "near", label: copy.labels.nearLabel, value: nearVal },
          {
            key: "trace",
            label: copy.labels.workerStatsLabel,
            value: `${toLocaleDigits(String(view.trace.snapshots), locale)} ${copy.labels.snapshotsUnit} · ${toLocaleDigits(String(view.trace.bytes), locale)} B`,
          },
        ]}
      />

      {completedForCurrent && importedClaim && importedClaim.configKey === activeCfgKey ? (
        <div className="tf-panel-pad">
          <Notice
            kind="info"
            title={copy.labels.importedClaimHeading}
            message={`${copy.labels.importedClaimNote} (${copy.labels.lossUnit}: ${formatNumber(importedClaim.loss, { digits: 4, locale })}, x: ${formatNumber(importedClaim.x, { digits: 4, locale })}, y: ${formatNumber(importedClaim.y, { digits: 4, locale })}, ${copy.labels.stepsLabel}: ${toLocaleDigits(String(importedClaim.steps), locale)})`}
          />
        </div>
      ) : null}

      <section className="tf-record-panel" aria-label={copy.labels.recordSectionTitle}>
        <div className="tf-record-panel__head">
          <h3 className="tf-subheading">{copy.labels.recordSectionTitle}</h3>
          <button
            type="button"
            className="tf-btn tf-btn--compact"
            disabled={!completedForCurrent}
            onClick={handleExportRecord}
          >
            {copy.labels.exportJsonBtn}
          </button>
        </div>
        <div className="tf-record-panel__controls">
          <label className="tf-draw-point-field" htmlFor={importFileId}>
            <span>{copy.labels.importJsonLabel}</span>
            <input
              id={importFileId}
              type="file"
              accept="application/json,.json"
              className="tf-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > MAX_RECORD_BYTES) {
                  setImportError(localizeRuntimeError("file: exceeds 1 MB limit", locale));
                  return;
                }
                void file.text().then((txt) => {
                  setImportText(txt);
                  applyImportedSource(txt);
                });
              }}
            />
          </label>
          <label className="tf-draw-point-field" htmlFor={importPasteId}>
            <span>{copy.labels.importPasteLabel}</span>
            <textarea
              id={importPasteId}
              className="tf-input tf-input--mono"
              rows={2}
              placeholder={copy.labels.importPastePlaceholder}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="tf-btn tf-btn--compact"
            onClick={() => applyImportedSource(importText)}
          >
            {copy.labels.importApplyBtn}
          </button>
        </div>
        {lastExportedJson ? (
          <output className="tf-sr-only" data-testid="last-exported-record">
            {lastExportedJson}
          </output>
        ) : null}
        {importError ? (
          <Notice kind="error" title={copy.labels.importRejectedTitle} message={importError} />
        ) : null}
        {importedNotice ? (
          <Notice kind="info" title={copy.labels.importLoadedTitle} message={importedNotice} />
        ) : null}
        {importedReadOnly ? (
          <p className="tf-muted">
            {importedReadOnly.record.lab} v{importedReadOnly.record.kernelVersion} (
            {importedReadOnly.reason})
          </p>
        ) : null}
      </section>
    </>
  );

  const guidance = (
    <>
      <MathFormula
        latex={`${surfaceMeta.latex};\\quad p_{t+1} = p_t - \\eta \\cdot \\nabla f(p_t)`}
        spokenText={`${surfaceMeta.spoken} ${locale === "bn" ? "আপডেট নিয়ম: পি টি প্লাস ওয়ান সমান পি টি বিয়োগ ইটা গুণ গ্রেডিয়েন্ট এফ অফ পি টি।" : "Update rule: p at step t plus 1 equals p at step t minus eta times the gradient of f at p at step t."}`}
        locale={locale}
        activeTermId={linked.activeTermId}
        pinnedTermId={linked.pinnedTermId}
        onTermHover={linked.onHover}
        onTermPin={linked.onTogglePin}
        onTermClear={linked.onClear}
        linkedTerms={[
          { id: "theta", symbol: "pₜ", meaning: locale === "bn" ? "অবস্থান" : "position" },
          { id: "eta", symbol: "η", meaning: locale === "bn" ? "লার্নিং রেট" : "learning rate" },
          { id: "grad", symbol: "∇f", meaning: locale === "bn" ? "গ্রেডিয়েন্ট" : "gradient" },
          { id: "loss", symbol: "f(x, y)", meaning: locale === "bn" ? "ক্ষতি" : "loss" },
        ]}
      >
        <mtable>
          <mtr>
            <mtd>
              <LinkedMathTerm
                termId="loss"
                activeTermId={linked.activeTermId}
                onTermHover={linked.onHover}
                onTermPin={linked.onTogglePin}
              >
                {renderSurfaceMathMl(config.surface)}
              </LinkedMathTerm>
            </mtd>
          </mtr>
          <mtr>
            <mtd>
              <mrow>
                <LinkedMathTerm
                  termId="theta"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <msub>
                    <mi>p</mi>
                    <mrow>
                      <mi>t</mi>
                      <mo>+</mo>
                      <mn>1</mn>
                    </mrow>
                  </msub>
                </LinkedMathTerm>
                <mo>=</mo>
                <LinkedMathTerm
                  termId="theta"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <msub>
                    <mi>p</mi>
                    <mi>t</mi>
                  </msub>
                </LinkedMathTerm>
                <mo>−</mo>
                <LinkedMathTerm
                  termId="eta"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <mi>η</mi>
                </LinkedMathTerm>
                <mo>⋅</mo>
                <LinkedMathTerm
                  termId="grad"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <mo>∇</mo>
                  <mi>f</mi>
                  <mo>(</mo>
                  <msub>
                    <mi>p</mi>
                    <mi>t</mi>
                  </msub>
                  <mo>)</mo>
                </LinkedMathTerm>
              </mrow>
            </mtd>
          </mtr>
        </mtable>
      </MathFormula>

      <CodeView
        title={copy.labels.codeTitle}
        code={surfaceMeta.pythonCode}
        language="python"
        activeLine={activeLine}
        termLinks={GD_TERM_LINKS}
        activeTermId={linked.activeTermId}
        pinnedTermId={linked.pinnedTermId}
        onTermHover={linked.onHover}
        onTermPin={linked.onTogglePin}
        locale={locale}
      />

      <HintLadder
        key={`${hypKey}|${config.steps}`}
        locale={locale}
        title={copy.labels.hintTitle}
        allowSolution={canRevealSolution}
        solutionLockedReason={copy.labels.hintLockedReason}
        hints={surfaceMeta.hints}
        fullSolution={scopedSolutionText}
      />

      {completedRuns.length >= 2 ? (
        (() => {
          const runB = completedRuns[completedRuns.length - 1] as CompletedRunRecord;
          const runA = completedRuns[completedRuns.length - 2] as CompletedRunRecord;
          return (
            <ComparisonTable
              locale={locale}
              title={copy.labels.compareTitle}
              runALabel={runA.label}
              runBLabel={runB.label}
              rows={[
                {
                  id: "surface",
                  label: copy.labels.surfaceLegend,
                  runA: copy.surfaces[runA.config.surface].name,
                  runB: copy.surfaces[runB.config.surface].name,
                },
                {
                  id: "lr",
                  label: copy.labels.lrLabel,
                  runA: toLocaleDigits(String(runA.config.lr), locale),
                  runB: toLocaleDigits(String(runB.config.lr), locale),
                },
                {
                  id: "steps",
                  label: copy.labels.stepsLabel,
                  runA: toLocaleDigits(String(runA.finalStep), locale),
                  runB: toLocaleDigits(String(runB.finalStep), locale),
                },
                {
                  id: "mode",
                  label: copy.labels.compareModeRow,
                  runA:
                    runA.mode === "prediction"
                      ? copy.labels.modePredictionLabel
                      : copy.labels.modeExplorationLabel,
                  runB:
                    runB.mode === "prediction"
                      ? copy.labels.modePredictionLabel
                      : copy.labels.modeExplorationLabel,
                },
                {
                  id: "prediction",
                  label: copy.labels.comparePredictionRow,
                  runA: runA.originalPrediction?.summary ?? "—",
                  runB: runB.originalPrediction?.summary ?? "—",
                },
                {
                  id: "behaviour",
                  label: copy.labels.compareBehaviourRow,
                  runA: runA.behaviourLabel,
                  runB: runB.behaviourLabel,
                },
                {
                  id: "loss",
                  label: copy.labels.lossUnit,
                  runA: formatNumber(runA.finalLoss, { digits: 6, locale }),
                  runB: formatNumber(runB.finalLoss, { digits: 6, locale }),
                },
                {
                  id: "pos",
                  label: "(x, y)",
                  runA: `(${formatNumber(runA.finalX, { digits: 4, locale })}, ${formatNumber(runA.finalY, { digits: 4, locale })})`,
                  runB: `(${formatNumber(runB.finalX, { digits: 4, locale })}, ${formatNumber(runB.finalY, { digits: 4, locale })})`,
                },
              ]}
            />
          );
        })()
      ) : completedForCurrent ? (
        <p className="tf-disabled-reason tf-compare-hint">{copy.labels.compareWaitNote}</p>
      ) : null}

      <section className="tf-transfer-panel" aria-labelledby="l05-transfer-heading">
        <h3 className="tf-subheading" id="l05-transfer-heading">
          {copy.transferHeading}
        </h3>
        {!hasAnyCompletedPredictedRun ? (
          <p className="tf-disabled-reason">{copy.transferLockedNote}</p>
        ) : (
          <>
            <p className="tf-muted">{copy.transferIntro}</p>
            {copy.transferQuestions.map((q) => {
              const picked = transferAnswers[q.id] ?? "";
              const checked = Boolean(transferChecked[q.id]);
              const isCorrect = picked === q.correctId;
              return (
                <div key={q.id} className="tf-transfer-card">
                  <fieldset className="tf-fieldset-reset">
                    <legend className="tf-transfer-card__prompt">{q.prompt}</legend>
                    {q.contextTable ? (
                      <div className="tf-transfer-table-wrap">
                        <div className="tf-transfer-table-meta">
                          <span
                            className="tf-badge tf-badge--precomputed"
                            data-provenance={q.contextTable.provenance}
                          >
                            {q.contextTable.provenanceLabel}
                          </span>
                          <span className="tf-muted">{q.contextTable.provenanceSource}</span>
                        </div>
                        <div className="tf-table-scroll">
                          <table className="tf-data-table">
                            <thead>
                              <tr>
                                {q.contextTable.headers.map((h) => (
                                  <th key={h} scope="col">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {q.contextTable.rows.map((row) => (
                                <tr key={row.join("|")}>
                                  {row.map((cell) => (
                                    <td key={cell} className="tf-num">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : null}
                    <div className="tf-radio-list">
                      {q.options.map((opt) => (
                        <label
                          key={opt.id}
                          className="tf-radio-item"
                          data-selected={picked === opt.id ? "true" : "false"}
                        >
                          <input
                            type="radio"
                            name={`transfer-${q.id}`}
                            value={opt.id}
                            checked={picked === opt.id}
                            onChange={() => {
                              setTransferAnswers((prev) => ({ ...prev, [q.id]: opt.id }));
                              setTransferChecked((prev) => ({ ...prev, [q.id]: false }));
                            }}
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="tf-btn tf-btn--compact"
                      disabled={!picked}
                      onClick={() => setTransferChecked((prev) => ({ ...prev, [q.id]: true }))}
                    >
                      {copy.labels.transferCheckBtn}
                    </button>
                    {checked ? (
                      <Notice
                        kind={isCorrect ? "success" : "warning"}
                        title={
                          isCorrect ? copy.labels.transferCorrect : copy.labels.transferIncorrect
                        }
                        message={q.explanation}
                      />
                    ) : null}
                  </fieldset>
                </div>
              );
            })}
          </>
        )}
      </section>
    </>
  );

  return (
    <WorkspaceShell
      locale={locale}
      siteName={siteName}
      title={`${copy.lessonCode} · ${copy.heading}`}
      badgeLabel={copy.labels.computedBadge}
      badgeTone="computed"
      statusHref={copy.statusHref}
      switchLanguageHref={copy.switchHref}
      conceptSteps={conceptSteps}
      preGrid={preGrid}
      visual={visual}
      prediction={predictionSlot}
      runBar={runBar}
      controls={controls}
      guidance={guidance}
      variant="lesson"
    />
  );
}
