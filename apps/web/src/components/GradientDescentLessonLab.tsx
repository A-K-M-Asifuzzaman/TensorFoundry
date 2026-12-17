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
  type ExperimentRecord,
  type Imported,
  MAX_RECORD_BYTES,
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
  useReducer,
  useState,
  useSyncExternalStore,
} from "react";
import { LESSON_COPY } from "../content/gradient-descent-lesson.ts";
import {
  buildExperimentRecordFromSnapshot,
  canExecuteRun,
  canRevealSolution,
  canUnlockExploration,
  canUnlockTransfer,
  configKeyOf,
  createInitialStore,
  type ExperimentAttempt,
  getActiveStageIndex,
  isPredictionLockedAfterObservation,
  reduceAttemptStore,
} from "../lib/attempt-machine.ts";
import {
  buildMechanismChallenge,
  buildScopedSolution,
  evaluatePrediction,
  localizeRuntimeError,
} from "../lib/explanation-engine.ts";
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

const DEFAULT_SEED = 42;

const GD_TERM_LINKS: readonly TermLinkRule[] = [
  { termId: "eta", match: "eta" },
  { termId: "grad", match: "gx" },
  { termId: "grad", match: "gy" },
  { termId: "theta", match: "x1" },
  { termId: "theta", match: "y1" },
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

/** Extracts the FULL computed loss series 0..furthest (never truncated to playback slider view.step — M5). */
function extractFullLossSeries(view: SessionView): readonly DataPoint[] {
  const cols = view.columns;
  const stride = cols.length;
  const lossIdx = cols.indexOf("loss");
  if (stride <= 0 || lossIdx < 0 || view.rows.length < stride) return [];
  const maxStep = Math.min(view.furthest, Math.floor(view.rows.length / stride) - 1);
  const out: DataPoint[] = [];
  for (let s = 0; s <= maxStep; s++) {
    const val = view.rows[s * stride + lossIdx] ?? Number.NaN;
    out.push({ x: s, y: Number.isFinite(val) ? val : null });
  }
  if (view.status === "failed" && view.furthest > 0) {
    out.push({ x: maxStep + 1, y: null });
  }
  return out;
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
  const lossTabId = useId();
  const pathTabId = useId();
  const lossPanelId = useId();
  const pathPanelId = useId();

  // Single-source-of-truth educational attempt state machine (Workstream A — closes M1/A3, R3, R4, B3)
  const [store, dispatch] = useReducer(reduceAttemptStore, undefined, () =>
    createInitialStore(DEFAULT_CONFIG, DEFAULT_SEED),
  );

  const active = store.active;
  const config = active.config;
  const seed = active.seed;
  const completedForCurrent = active.completed;

  // Landscape phone chart tab (A5, R7)
  const [landscapeChartTab, setLandscapeChartTab] = useState<"path" | "loss">("path");

  // Experiment record import / export UI state (tf-experiment/1, C3, R7)
  const [importText, setImportText] = useState<string>("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importedNotice, setImportedNotice] = useState<string | null>(null);
  const [importedReadOnly, setImportedReadOnly] = useState<Imported | null>(null);
  const [lastExportedJson, setLastExportedJson] = useState<string | null>(null);

  // Transfer exercises state (unlocked strictly after full predicted cycle with CORRECT explain — A2, R3)
  const [transferAnswers, setTransferAnswers] = useState<Readonly<Record<string, string>>>({});
  const [transferChecked, setTransferChecked] = useState<Readonly<Record<string, boolean>>>({});

  // Restore non-PII local learning state after hydration (only if a genuine full cycle was previously completed)
  useEffect(() => {
    const saved = loadLessonState();
    if (saved.predictedHypotheses.length > 0) {
      dispatch({ type: "RESTORE_CYCLE", exploring: Boolean(saved.freeExploration) });
    }
  }, []);

  // Initialize PL-04 in the Web Worker whenever config or seed changes
  useEffect(() => {
    if (!session) return;
    session.init(gradientDescent, config, seed);
  }, [session, config, seed]);

  const activeRunMatchesConfig =
    view.config !== null &&
    view.config.surface === config.surface &&
    view.config.x0 === config.x0 &&
    view.config.y0 === config.y0 &&
    view.config.lr === config.lr &&
    view.config.steps === config.steps;

  // Confirm worker reset once worker reports step 0 idle/ready for the active config
  useEffect(() => {
    if (!store.awaitingWorkerReset) return;
    if (
      activeRunMatchesConfig &&
      view.furthest === 0 &&
      (view.status === "ready" || view.status === "idle")
    ) {
      dispatch({ type: "WORKER_RESET_CONFIRMED" });
    }
  }, [store.awaitingWorkerReset, activeRunMatchesConfig, view.furthest, view.status]);

  // Record observation progress strictly when worker matches active config and is not awaiting reset
  useEffect(() => {
    if (store.awaitingWorkerReset || !activeRunMatchesConfig) return;
    if (view.furthest > 0) {
      dispatch({
        type: "OBSERVE_STEP",
        furthest: view.furthest,
        configKey: active.configKey,
      });
    }
  }, [store.awaitingWorkerReset, activeRunMatchesConfig, view.furthest, active.configKey]);

  // Capture immutable CompletedRunSnapshot ONCE when worker reaches terminal state
  useEffect(() => {
    if (store.awaitingWorkerReset || !activeRunMatchesConfig) return;
    if (!isComputedTerminal(view) || !view.summary || active.completed !== null) return;
    const summary = view.summary;
    const finalLoss = typeof summary.loss === "number" ? summary.loss : null;
    const finalX = typeof summary.x === "number" ? summary.x : null;
    const finalY = typeof summary.y === "number" ? summary.y : null;
    const behRaw: Behaviour =
      typeof summary.behaviour === "string" ? (summary.behaviour as Behaviour) : "undecided";
    const nearRaw: "minimum" | "saddle" | "none" =
      summary.near === "minimum" ? "minimum" : summary.near === "saddle" ? "saddle" : "none";
    const endMap: Record<string, ExperimentRecord["result"]["end"]> = {
      completed: "completed",
      stopped: "stopped",
      limited: "limited",
      failed: "failed",
    };
    dispatch({
      type: "COMPLETE_RUN",
      snapshot: {
        config,
        seed,
        hypKey: active.hypKey,
        configKey: active.configKey,
        end: endMap[view.status] ?? "completed",
        finalStep: view.furthest,
        finalLoss,
        finalX,
        finalY,
        behaviour: behRaw,
        near: nearRaw,
        hiddenWarning: summary.hidden === "part-does-not-shrink",
        summary,
        fullLossSeries: extractFullLossSeries(view),
      },
    });
  }, [
    store.awaitingWorkerReset,
    activeRunMatchesConfig,
    view,
    active.completed,
    active.hypKey,
    active.configKey,
    config,
    seed,
  ]);

  const workerUnavailable =
    view.status === "interrupted" || (view.status === "failed" && view.furthest === 0);
  const runLocked = !canExecuteRun(store, workerUnavailable);

  // Extract live computed loss & 2D (x, y) series only when view matches active config & not awaiting reset
  const showWorkerTrajectory = activeRunMatchesConfig && !store.awaitingWorkerReset;
  const { lossSeries, pathPoints, currentStepState } = useMemo(() => {
    if (!showWorkerTrajectory) {
      // While awaiting worker reset after New attempt / Reset / Config change, show step-0 start cleanly
      const startLoss =
        config.surface === "quadratic"
          ? 0.5 * (config.x0 * config.x0 + 25 * config.y0 * config.y0)
          : null;
      return {
        lossSeries:
          startLoss !== null && Number.isFinite(startLoss)
            ? ([{ x: 0, y: startLoss }] as DataPoint[])
            : ([] as DataPoint[]),
        pathPoints: [{ step: 0, x: config.x0, y: config.y0 }] as PathPoint[],
        currentStepState: {
          x: config.x0 as number | null,
          y: config.y0 as number | null,
          loss: startLoss,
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
  }, [
    showWorkerTrajectory,
    config.surface,
    config.x0,
    config.y0,
    view.columns,
    view.rows,
    view.step,
    view.status,
    view.furthest,
  ]);

  const surfaceMeta = copy.surfaces[config.surface];

  const applyConfigUpdate = (next: GradientDescentConfig) => {
    setImportedReadOnly(null);
    dispatch({ type: "UPDATE_CONFIG", config: next });
  };

  const handleResetRun = () => {
    dispatch({ type: "RESET_PLAYBACK" });
    if (workerUnavailable) {
      session?.init(gradientDescent, config, seed);
    } else {
      session?.reset();
    }
  };

  const handleStartNewAttempt = () => {
    // A3/M1: Mints fresh attemptId immediately, clears old results, resets worker to step 0
    dispatch({ type: "START_NEW_ATTEMPT" });
    if (workerUnavailable) {
      session?.init(gradientDescent, config, seed);
    } else {
      session?.reset();
    }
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

  const currentPrediction = active.originalPrediction;
  const drawnPredictionSeries: readonly DataPoint[] =
    currentPrediction &&
    !currentPrediction.unknown &&
    currentPrediction.mode === "draw" &&
    currentPrediction.drawnSeries
      ? currentPrediction.drawnSeries
      : [];

  const textualPredictionNote =
    currentPrediction && currentPrediction.mode !== "draw" ? currentPrediction.summary : undefined;

  // Export canonical tf-experiment/1 JSON directly from single-source CompletedRunSnapshot (M1)
  const handleExportRecord = () => {
    if (!completedForCurrent) return;
    const record = buildExperimentRecordFromSnapshot(
      completedForCurrent,
      gradientDescent.id,
      gradientDescent.version,
      RECORD_SCHEMA,
      detectEngine(),
    );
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
      const sum = parsed.record.result.summary;
      dispatch({
        type: "IMPORT_RECORD",
        config: nextCfg,
        seed: nextSeed,
        claim: {
          configKey: configKeyOf(nextCfg, nextSeed),
          steps: parsed.record.result.steps,
          end: parsed.record.result.end,
          loss: typeof sum.loss === "number" ? sum.loss : null,
          x: typeof sum.x === "number" ? sum.x : null,
          y: typeof sum.y === "number" ? sum.y : null,
          behaviour: typeof sum.behaviour === "string" ? sum.behaviour : null,
        },
      });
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
    if (!showWorkerTrajectory || view.step === 0) return lines.init;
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
    showWorkerTrajectory,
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

  // Deterministic, evidence-grounded Explain engine (Workstreams B & D — closes M2, M5)
  const explainChallenge = useMemo(
    () => (completedForCurrent ? buildMechanismChallenge(completedForCurrent, locale) : null),
    [completedForCurrent, locale],
  );

  const predictionComparison = useMemo(
    () =>
      completedForCurrent
        ? evaluatePrediction(
            completedForCurrent,
            copy.behaviours[completedForCurrent.behaviour] ?? completedForCurrent.behaviour,
            locale,
          )
        : null,
    [completedForCurrent, copy.behaviours, locale],
  );

  const scopedSolutionText = useMemo(
    () =>
      completedForCurrent
        ? buildScopedSolution(
            completedForCurrent,
            copy.behaviours[completedForCurrent.behaviour] ?? completedForCurrent.behaviour,
            locale,
          )
        : "",
    [completedForCurrent, copy.behaviours, locale],
  );

  const allowSolution = canRevealSolution(store);
  const transferUnlocked = canUnlockTransfer(store);
  const explorationUnlocked = canUnlockExploration(store);
  const activeStageIndex = getActiveStageIndex(store);
  const hasObservedOrCompleted = isPredictionLockedAfterObservation(active);

  // Live ARIA announcement when a run completes (C5)
  const liveRunAnnouncement = completedForCurrent
    ? locale === "bn"
      ? `রান সম্পন্ন হয়েছে: ${toLocaleDigits(String(completedForCurrent.finalStep), "bn")} ধাপ, শেষ ক্ষতি ${formatNumber(completedForCurrent.finalLoss, { digits: 4, locale: "bn" })}, আচরণ: ${copy.behaviours[completedForCurrent.behaviour]}।`
      : `Run completed: ${completedForCurrent.finalStep} steps, final loss ${formatNumber(completedForCurrent.finalLoss, { digits: 4, locale })}, observed behaviour: ${copy.behaviours[completedForCurrent.behaviour]}.`
    : "";

  const visual = (
    <div className="tf-live-visual-stack" data-landscape-tab={landscapeChartTab}>
      <nav
        className="tf-stage-strip"
        aria-label={locale === "bn" ? "বৈজ্ঞানিক শিখন ধাপ" : "Scientific learning cycle"}
      >
        {copy.labels.stageLabels.map((lbl, idx) => {
          const state =
            idx < activeStageIndex ? "done" : idx === activeStageIndex ? "current" : "upcoming";
          return (
            <span
              key={lbl}
              className="tf-stage-pill"
              data-stage-state={state}
              aria-current={state === "current" ? "step" : undefined}
            >
              {state === "done" ? (
                <>
                  <span aria-hidden="true">✓ </span>
                  {lbl}
                  <span className="tf-sr-only"> ({copy.labels.stageCompletedSr})</span>
                </>
              ) : (
                lbl
              )}
            </span>
          );
        })}
        {store.exploring ? (
          <span className="tf-badge tf-badge--illustrative">{copy.labels.explorationBadge}</span>
        ) : null}
      </nav>

      <div
        className="tf-landscape-chart-tabs"
        role="tablist"
        aria-label={locale === "bn" ? "চার্ট পরিবর্তন" : "Switch chart view"}
      >
        <button
          id={pathTabId}
          type="button"
          role="tab"
          aria-selected={landscapeChartTab === "path"}
          aria-controls={pathPanelId}
          className={`tf-btn tf-btn--compact ${landscapeChartTab === "path" ? "tf-btn--selected" : ""}`}
          onClick={() => setLandscapeChartTab("path")}
        >
          {copy.labels.chartTabPath}
        </button>
        <button
          id={lossTabId}
          type="button"
          role="tab"
          aria-selected={landscapeChartTab === "loss"}
          aria-controls={lossPanelId}
          className={`tf-btn tf-btn--compact ${landscapeChartTab === "loss" ? "tf-btn--selected" : ""}`}
          onClick={() => setLandscapeChartTab("loss")}
        >
          {copy.labels.chartTabLoss}
        </button>
      </div>

      <div className="tf-chart-deck">
        <div
          id={pathPanelId}
          role="tabpanel"
          aria-labelledby={pathTabId}
          className="tf-chart-slot tf-chart-slot--path"
        >
          <TrajectoryPathChart
            surface={config.surface}
            surfaceTitle={surfaceMeta.name}
            locale={locale}
            provenanceLabel={copy.labels.computedBadge}
            provenanceTooltip={copy.labels.computedNote}
            points={pathPoints}
            activeStep={showWorkerTrajectory ? view.step : 0}
            activeGrad={
              currentStepState.gx !== null && currentStepState.gy !== null
                ? { gx: currentStepState.gx, gy: currentStepState.gy }
                : null
            }
            onPickStart={(x0, y0) => applyConfigUpdate({ ...config, x0, y0 })}
            interactiveDisabled={busy}
          />
        </div>

        <div
          id={lossPanelId}
          role="tabpanel"
          aria-labelledby={lossTabId}
          className="tf-chart-slot tf-chart-slot--loss"
        >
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
              showWorkerTrajectory ? view.step : 0,
              Math.max(0, lossSeries.length - 1),
            )}
            activeTermId={linked.activeTermId}
            summary={
              locale === "bn"
                ? `হিসাবকৃত ডেটা (${surfaceMeta.name}, η = ${toLocaleDigits(String(config.lr), locale)}): ধাপ ${toLocaleDigits(String(showWorkerTrajectory ? view.step : 0), locale)}-এ ক্ষতি ${formatNumber(currentStepState.loss, { digits: 6, locale })}।`
                : `Computed data (${surfaceMeta.name}, η = ${config.lr}): at step ${showWorkerTrajectory ? view.step : 0}, loss is ${formatNumber(currentStepState.loss, { digits: 6, locale })}.`
            }
          />
        </div>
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
        step={showWorkerTrajectory ? view.step : 0}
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
          dispatch({ type: "MARK_RUN_STARTED" });
          session.run();
        }}
        onPause={() => session?.pause()}
        onStep={() => {
          if (!session || runLocked) return;
          dispatch({ type: "MARK_RUN_STARTED" });
          session.step(1);
        }}
        onBack={() => {
          if (!session || !showWorkerTrajectory || view.step <= 0) return;
          session.seek(view.step - 1);
        }}
        onReset={handleResetRun}
        onSeedChange={(nextSeed) => {
          const clamped = Math.max(0, Math.min(4_294_967_295, Math.trunc(nextSeed)));
          dispatch({ type: "UPDATE_SEED", seed: clamped });
        }}
      />
    </div>
  );

  const predictionSlot = (
    <div className="tf-prediction-stack">
      <PredictionGate
        locale={locale}
        hypothesisKey={active.attemptId}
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
        lockedAfterObservation={hasObservedOrCompleted}
        lockedAfterObservationNote={copy.labels.lockedAfterObsNote}
        onStartNewAttempt={handleStartNewAttempt}
        newAttemptLabel={copy.labels.newAttemptBtn}
        onEditingChange={(ed) => dispatch({ type: "SET_EDITING_DRAFT", editing: ed })}
        onSubmit={(sub) => dispatch({ type: "SAVE_PREDICTION", submission: sub })}
      />
      {explorationUnlocked ? (
        <label className="tf-radio-item tf-free-explore">
          <input
            type="checkbox"
            checked={store.exploring}
            onChange={(e) => {
              const checked = e.target.checked;
              dispatch({ type: "SET_EXPLORING", exploring: checked });
              const saved = loadLessonState();
              saveLessonState({
                predictedHypotheses: Array.from(
                  new Set([...saved.predictedHypotheses, active.hypKey]),
                ),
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
    ? (copy.behaviours[completedForCurrent.behaviour] ?? completedForCurrent.behaviour)
    : copy.labels.pendingOutcome;

  const nearVal = completedForCurrent
    ? copy.nearLabels[completedForCurrent.near]
    : copy.labels.pendingOutcome;

  const showHiddenWarning = Boolean(completedForCurrent?.hiddenWarning);
  const isSeekingHistoricalStep =
    completedForCurrent !== null &&
    showWorkerTrajectory &&
    view.step < completedForCurrent.finalStep;

  // Controls slot sits IMMEDIATELY below the 2D Path + Loss charts & RunBar (0 px separation — R5!)
  const controls = (
    <>
      <div className="tf-seek-bar">
        <label className="tf-seek-bar__label" htmlFor={seekId}>
          <span>{copy.labels.seekLabel}</span>
          <span className="tf-num">
            {toLocaleDigits(String(showWorkerTrajectory ? view.step : 0), locale)} /{" "}
            {toLocaleDigits(String(showWorkerTrajectory ? view.furthest : 0), locale)}
          </span>
        </label>
        <input
          id={seekId}
          type="range"
          className="tf-slider tf-slider--touch"
          min={0}
          max={Math.max(0, showWorkerTrajectory ? view.furthest : 0)}
          step={1}
          value={Math.min(
            showWorkerTrajectory ? view.step : 0,
            showWorkerTrajectory ? view.furthest : 0,
          )}
          disabled={!showWorkerTrajectory || view.furthest === 0 || !can(view.status, "seek")}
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
            const isActivePreset =
              p.config.surface === config.surface &&
              p.config.x0 === config.x0 &&
              p.config.y0 === config.y0 &&
              p.config.lr === config.lr &&
              p.config.steps === config.steps;
            return (
              <button
                key={p.id}
                type="button"
                className={`tf-btn tf-btn--compact tf-segmented__btn ${isActivePreset ? "tf-btn--selected" : ""}`}
                aria-pressed={isActivePreset}
                onClick={() => {
                  if (isActivePreset) return;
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
        title={`${copy.labels.inspectorPrefix} ${toLocaleDigits(String(showWorkerTrajectory ? view.step : 0), locale)} (${copy.labels.computedBadge})`}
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

      {completedForCurrent &&
      store.importedClaim &&
      store.importedClaim.configKey === active.configKey ? (
        <div className="tf-panel-pad">
          <Notice
            kind="info"
            title={copy.labels.importedClaimHeading}
            message={`${copy.labels.importedClaimNote} (${copy.labels.lossUnit}: ${formatNumber(store.importedClaim.loss, { digits: 4, locale })}, x: ${formatNumber(store.importedClaim.x, { digits: 4, locale })}, y: ${formatNumber(store.importedClaim.y, { digits: 4, locale })}, ${copy.labels.stepsLabel}: ${toLocaleDigits(String(store.importedClaim.steps), locale)})`}
          />
        </div>
      ) : null}

      <section className="tf-record-panel" aria-label={copy.labels.recordSectionTitle}>
        <div className="tf-record-panel__head">
          <h3 className="tf-subheading">{copy.labels.recordSectionTitle}</h3>
          <button
            type="button"
            className="tf-btn tf-btn--compact tf-btn--touch"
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
            className="tf-btn tf-btn--compact tf-btn--touch"
            onClick={() => applyImportedSource(importText)}
          >
            {copy.labels.importApplyBtn}
          </button>
        </div>
        {/* R7: Never dump 800-char exported JSON into an aria-live <output> region! */}
        {lastExportedJson ? (
          <div hidden aria-hidden="true" data-testid="last-exported-record">
            {lastExportedJson}
          </div>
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

  // Guidance column sits cleanly alongside the visual instrument (directly below PredictionGate)
  // so Observe & Explain NEVER separates the charts from the parameter sliders (R5)!
  const selectedExplainId = active.explanation.selectedId;
  const isExplainChecked = active.explanation.checked;
  const explainIsCorrect = active.explanation.correct;

  const guidance = (
    <>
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
                {copy.behaviours[completedForCurrent.behaviour]} ({copy.labels.lossUnit}:{" "}
                <span className="tf-num">
                  {formatNumber(completedForCurrent.finalLoss, { digits: 4, locale })}
                </span>
                )
              </span>
            </div>
          </div>

          {predictionComparison ? (
            <Notice
              kind={predictionComparison.noticeKind}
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
                      name={`explain-${active.attemptId}`}
                      value={ch.id}
                      checked={selectedExplainId === ch.id}
                      onChange={() => dispatch({ type: "SELECT_EXPLANATION", choiceId: ch.id })}
                    />
                    <span>{ch.label}</span>
                  </label>
                ))}
              </div>
              <div className="tf-action-row">
                <button
                  type="button"
                  className="tf-btn tf-btn--compact tf-btn--touch"
                  disabled={!selectedExplainId}
                  onClick={() => {
                    const isCorrect = selectedExplainId === explainChallenge.correctId;
                    dispatch({ type: "CHECK_EXPLANATION", isCorrect });
                    if (isCorrect && completedForCurrent.mode === "prediction") {
                      const saved = loadLessonState();
                      saveLessonState({
                        predictedHypotheses: Array.from(
                          new Set([...saved.predictedHypotheses, active.hypKey]),
                        ),
                      });
                    }
                  }}
                >
                  {copy.labels.explainCheckBtn}
                </button>
              </div>
              {isExplainChecked ? (
                <Notice
                  kind={explainIsCorrect ? "success" : "warning"}
                  title={
                    explainIsCorrect
                      ? copy.labels.explainCorrectTitle
                      : copy.labels.explainIncorrectTitle
                  }
                  message={
                    explainIsCorrect
                      ? explainChallenge.correctFeedback
                      : explainChallenge.wrongFeedback
                  }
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
              value={active.explanation.reflection}
              onChange={(e) => dispatch({ type: "SET_REFLECTION", text: e.target.value })}
            />
            <span className="tf-muted">{copy.labels.explainReflectionNote}</span>
          </label>
        </section>
      ) : null}

      <MathFormula
        latex={`${surfaceMeta.latex};\\quad p_{t+1} = p_t - \\eta \\cdot \\nabla f(p_t)`}
        spokenText={`${surfaceMeta.spoken} ${locale === "bn" ? "আপডেট নিয়ম: পি টি প্লাস ওয়ান সমান পি টি বিয়োগ ইটা গুণ গ্রেডিয়েন্ট এফ অফ পি টি।" : "Update rule: p at step t plus 1 equals p at step t minus eta times the gradient of f at p at step t."}`}
        locale={locale}
        collapseLatex={true}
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
        key={`${active.attemptId}|${hasObservedOrCompleted ? "post" : "pre"}`}
        locale={locale}
        title={copy.labels.hintTitle}
        allowSolution={allowSolution}
        solutionLockedReason={copy.labels.hintLockedReason}
        hints={hasObservedOrCompleted ? surfaceMeta.hints : surfaceMeta.preRunHints}
        fullSolution={scopedSolutionText}
      />

      {store.completedAttempts.length >= 2 ? (
        (() => {
          const attB = store.completedAttempts[
            store.completedAttempts.length - 1
          ] as ExperimentAttempt;
          const attA = store.completedAttempts[
            store.completedAttempts.length - 2
          ] as ExperimentAttempt;
          const runA = attA.completed;
          const runB = attB.completed;
          if (!runA || !runB) return null;
          const labelFor = (r: NonNullable<ExperimentAttempt["completed"]>) =>
            `${copy.surfaces[r.config.surface].name} · η = ${toLocaleDigits(String(r.config.lr), locale)} (${r.mode === "prediction" ? copy.labels.modePredictionLabel : copy.labels.modeExplorationLabel})`;
          return (
            <ComparisonTable
              locale={locale}
              title={copy.labels.compareTitle}
              runALabel={labelFor(runA)}
              runBLabel={labelFor(runB)}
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
                  runA: copy.behaviours[runA.behaviour],
                  runB: copy.behaviours[runB.behaviour],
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
        {!transferUnlocked ? (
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
                          <table className="tf-data-table tf-log-table">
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
                                  {row.map((cell, ci) => {
                                    const headerKey = q.contextTable?.headers[ci] ?? cell;
                                    return (
                                      <td
                                        key={`${row[0]}-${headerKey}`}
                                        className={ci === 0 ? "tf-num tf-log-step" : "tf-num"}
                                      >
                                        {cell}
                                      </td>
                                    );
                                  })}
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
                    <div className="tf-action-row">
                      <button
                        type="button"
                        className="tf-btn tf-btn--compact tf-btn--touch"
                        disabled={!picked}
                        onClick={() => setTransferChecked((prev) => ({ ...prev, [q.id]: true }))}
                      >
                        {copy.labels.transferCheckBtn}
                      </button>
                    </div>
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
