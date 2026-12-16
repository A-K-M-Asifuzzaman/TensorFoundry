import {
  type Behaviour,
  type GradientDescentConfig,
  gradientDescent,
  RANGES,
  SURFACES,
} from "@tensorfoundry/kernels";
import {
  can,
  type ExperimentRecord,
  hypothesis,
  type Imported,
  isBusy,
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
  type PredictionSubmission,
  RunBar,
  type RunStatus,
  StateInspector,
  type TermLinkRule,
  toLocaleDigits,
  useLinkedTerm,
  WorkspaceShell,
} from "@tensorfoundry/ui";
import { type ReactNode, useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { LESSON_COPY } from "../content/gradient-descent-lesson.ts";
import { loadLessonState, saveLessonState } from "../lib/lesson-state.ts";
import { type PathPoint, TrajectoryPathChart } from "./TrajectoryPathChart.tsx";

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
  if (view.status === "running" || view.status === "initializing" || view.status === "seeking") {
    return "running";
  }
  if (view.status === "pausing" || view.status === "cancelling") return "computing-slow";
  if (view.status === "failed") return "diverged";
  if (view.status === "limited") return "limit-reached";
  return "idle";
}

function isTerminalStatus(status: SessionView["status"]): boolean {
  return (
    status === "completed" ||
    status === "stopped" ||
    status === "limited" ||
    status === "failed" ||
    status === "interrupted"
  );
}

interface CompletedRunRecord {
  readonly key: string;
  readonly label: string;
  readonly config: GradientDescentConfig;
  readonly finalStep: number;
  readonly finalLoss: number | null;
  readonly finalX: number | null;
  readonly finalY: number | null;
  readonly behaviour: string;
}

export interface GradientDescentLessonLabProps {
  readonly locale: Locale;
  readonly siteName: string;
  readonly children?: ReactNode;
}

export function GradientDescentLessonLab({
  locale,
  siteName,
  children,
}: GradientDescentLessonLabProps) {
  const copy = LESSON_COPY[locale];
  const [session, view] = useLiveSession();
  const linked = useLinkedTerm();
  const seekId = useId();
  const importFileId = useId();
  const importPasteId = useId();

  const [config, setConfig] = useState<GradientDescentConfig>(DEFAULT_CONFIG);
  const [seed, setSeed] = useState<number>(42);
  const [greyscale, setGreyscale] = useState<boolean>(false);

  // Hypothesis-keyed predictions: keyed by { surface, x0, y0, lr } — steps and seed do NOT invalidate (Doc 07)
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
  const [predictionsByHyp, setPredictionsByHyp] = useState<
    Readonly<Record<string, PredictionSubmission>>
  >({});
  const [editingPrediction, setEditingPrediction] = useState<boolean>(true);
  const [freeExploration, setFreeExploration] = useState<boolean>(false);
  const [storedPredCount, setStoredPredCount] = useState<number>(0);

  // Completed runs map (honestly populated ONLY when a predicted run reaches a terminal status — R1)
  const [completedRuns, setCompletedRuns] = useState<readonly CompletedRunRecord[]>([]);

  // Experiment record import / export state (tf-experiment/1)
  const [importText, setImportText] = useState<string>("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importedNotice, setImportedNotice] = useState<string | null>(null);
  const [importedReadOnly, setImportedReadOnly] = useState<Imported | null>(null);

  // Transfer exercises state (L05)
  const [transferAnswers, setTransferAnswers] = useState<Readonly<Record<string, string>>>({});
  const [transferChecked, setTransferChecked] = useState<Readonly<Record<string, boolean>>>({});

  // Restore non-PII local learning state after hydration (never read storage during SSR)
  useEffect(() => {
    const saved = loadLessonState();
    setStoredPredCount(saved.predictedHypotheses.length);
    if (saved.freeExploration && saved.predictedHypotheses.length >= 3) {
      setFreeExploration(true);
    }
  }, []);

  // Initialize PL-04 in the Web Worker whenever config or seed changes
  useEffect(() => {
    if (!session) return;
    session.init(gradientDescent, config, seed);
  }, [session, config, seed]);

  const currentPrediction = predictionsByHyp[hypKey] ?? null;
  const predictedCount = Math.max(storedPredCount, Object.keys(predictionsByHyp).length);
  const freeExploreUnlocked = predictedCount >= 3;
  const needsPred = currentPrediction === null && !freeExploration;
  const runLocked = needsPred || (editingPrediction && !freeExploration);

  // Track genuinely completed runs (only when view matches active config & has reached a terminal state)
  const runEnded = isTerminalStatus(view.status) && view.run > 0;
  const activeRunMatchesConfig =
    view.config !== null &&
    view.config.surface === config.surface &&
    view.config.x0 === config.x0 &&
    view.config.y0 === config.y0 &&
    view.config.lr === config.lr &&
    view.config.steps === config.steps;

  const isCurrentRunCompleted = runEnded && activeRunMatchesConfig && !needsPred;

  useEffect(() => {
    if (!isCurrentRunCompleted || !view.summary) return;
    const summary = view.summary;
    const finalLoss = typeof summary.loss === "number" ? summary.loss : null;
    const finalX = typeof summary.x === "number" ? summary.x : null;
    const finalY = typeof summary.y === "number" ? summary.y : null;
    const behRaw = typeof summary.behaviour === "string" ? (summary.behaviour as Behaviour) : null;
    const behLabel = behRaw ? (copy.behaviours[behRaw] ?? behRaw) : "—";
    const runKey = `${hypKey}|steps=${config.steps}`;
    const label = `${copy.surfaces[config.surface].name} · η = ${toLocaleDigits(String(config.lr), locale)}`;

    setCompletedRuns((prev) => {
      const nextItem: CompletedRunRecord = {
        key: runKey,
        label,
        config,
        finalStep: view.furthest,
        finalLoss,
        finalX,
        finalY,
        behaviour: behLabel,
      };
      const idx = prev.findIndex((r) => r.key === runKey);
      if (idx >= 0) {
        const copyList = [...prev];
        copyList[idx] = nextItem;
        return copyList;
      }
      return [...prev, nextItem];
    });
  }, [isCurrentRunCompleted, view.summary, view.furthest, hypKey, config, copy, locale]);

  // Extract live computed loss & 2D (x, y) series directly from Web Worker Float64Array trace rows
  const { lossSeries, pathPoints, currentStepState } = useMemo(() => {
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
  }, [view.columns, view.rows, view.step]);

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
    setConfig(next);
    setImportedReadOnly(null);
    if (nextHyp !== hypKey) {
      setEditingPrediction(!predictionsByHyp[nextHyp]);
    }
  };

  const choices: readonly PredictionChoice[] =
    locale === "bn"
      ? [
          { id: "shrinks", label: "দোলন ছাড়াই ধাপগুলো ক্রমাগত ছোট হবে" },
          { id: "oscillates-shrinks", label: "একপাশ থেকে অন্যপাশে দুলবে এবং ধাপগুলো ছোট হতে থাকবে" },
          { id: "cycles", label: "সমান বিস্তারে দুই পাশে দুলতে থাকবে (চক্র)" },
          { id: "grows", label: "ধাপগুলো আরও বড় হয়ে দ্রুত বেড়ে যাবে" },
          { id: "stationary", label: "শুরুর বিন্দুতেই স্থির থাকবে" },
        ]
      : [
          { id: "shrinks", label: "Steps shrink monotonically without oscillating" },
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

  // Export valid tf-experiment/1 JSON record (uses runtime writeRecord — validated round-trip)
  const handleExportRecord = () => {
    if (!view.summary || !isCurrentRunCompleted) return;
    const endMap: Record<string, ExperimentRecord["result"]["end"]> = {
      completed: "completed",
      stopped: "stopped",
      limited: "limited",
      failed: "failed",
      interrupted: "stopped",
    };
    const record: ExperimentRecord = {
      schema: RECORD_SCHEMA,
      lab: gradientDescent.id,
      kernelVersion: gradientDescent.version,
      seed,
      config,
      dataset: { kind: "none", id: config.surface },
      prediction: currentPrediction
        ? {
            kind: "choice",
            value: currentPrediction.unknown
              ? "unsure"
              : currentPrediction.mode === "choose" && currentPrediction.choiceId
                ? currentPrediction.choiceId.toLowerCase().replace(/[^a-z0-9-]/g, "-")
                : currentPrediction.mode === "draw"
                  ? "drawn-curve"
                  : "typed-note",
            confidence: Math.min(5, Math.max(1, Math.round(currentPrediction.confidence))),
          }
        : null,
      mode: freeExploration ? "exploration" : "prediction",
      result: {
        label: "computed",
        end: endMap[view.status] ?? "completed",
        steps: view.furthest,
        summary: view.summary,
      },
      environment: { userAgentFamily: detectEngine() },
    };
    const json = writeRecord(record);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pl04-${config.surface}-lr-${config.lr}-steps-${view.furthest}.tf-experiment.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const applyImportedSource = (source: string) => {
    setImportError(null);
    setImportedNotice(null);
    setImportedReadOnly(null);
    if (source.length > MAX_RECORD_BYTES) {
      setImportError(
        locale === "bn"
          ? "ফাইলটি ১ মেগাবাইট সীমার চেয়ে বড় হওয়ায় প্রত্যাখ্যান করা হয়েছে।"
          : "Record rejected: file exceeds the 1 MB import limit.",
      );
      return;
    }
    try {
      const parsed = readRecord(source, [gradientDescent]);
      if (parsed.kernel === null) {
        setImportedReadOnly(parsed);
        setImportedNotice(copy.labels.importedReadOnlyNote);
        return;
      }
      const nextCfg = gradientDescent.parseConfig(parsed.record.config);
      setConfig(nextCfg);
      setSeed(parsed.record.seed);
      // Security & pedagogy (P02-F02): never reveal imported result.summary before learner predicts & runs!
      const nextHyp = hypothesis({
        surface: nextCfg.surface,
        x0: nextCfg.x0,
        y0: nextCfg.y0,
        lr: nextCfg.lr,
      });
      setEditingPrediction(!predictionsByHyp[nextHyp]);
      setImportedNotice(copy.labels.importedHiddenNote);
    } catch (e) {
      if (e instanceof RecordError) {
        setImportError(e.message);
      } else {
        setImportError(
          locale === "bn" ? "অবৈধ tf-experiment/1 রেকর্ড।" : "Invalid tf-experiment/1 record.",
        );
      }
    }
  };

  const activeLine = view.step === 0 ? 2 : view.status === "failed" ? 6 : 4;
  const runStatus = mapSessionStatus(view);
  const busy = isBusy(view.status);

  const workerStatusMessage = view.error
    ? view.error.message
    : view.status === "completed"
      ? locale === "bn"
        ? `সম্পন্ন হয়েছে (${toLocaleDigits(String(view.furthest), locale)} ধাপ, ${toLocaleDigits(view.timing.computeMs.toFixed(1), locale)} ms)`
        : `Completed (${view.furthest} steps in ${view.timing.computeMs.toFixed(1)} ms)`
      : view.status === "stopped"
        ? locale === "bn"
          ? `ধাপ ${toLocaleDigits(String(view.furthest), locale)}-এ বাতিল করা হয়েছে`
          : `Cancelled at step ${view.furthest}`
        : undefined;

  const visual = (
    <div className="tf-lesson-visuals">
      <ChartFrame
        title={`${copy.labels.lossChartTitle} · ${surfaceMeta.name}`}
        provenance="computed"
        provenanceNote={copy.labels.computedNote}
        locale={locale}
        xLabel={copy.labels.stepUnit}
        yLabel={copy.labels.lossUnit}
        xDomain={[0, config.steps]}
        resultSeries={lossSeries.length > 0 ? lossSeries : [{ x: 0, y: null }]}
        predictionSeries={drawnPredictionSeries}
        {...(textualPredictionNote ? { predictionTextNote: textualPredictionNote } : {})}
        activeIndex={view.step}
        activeTermId={linked.activeTermId}
        onTermSelect={linked.onHover}
        greyscale={greyscale}
        summary={
          locale === "bn"
            ? `গণনাকৃত ডেটা (${surfaceMeta.name}, η = ${toLocaleDigits(String(config.lr), locale)}): ধাপ ${toLocaleDigits(String(view.step), locale)}-এ ক্ষতি ${formatNumber(currentStepState.loss, { digits: 6, locale })}।`
            : `Computed data (${surfaceMeta.name}, η = ${config.lr}): at step ${view.step}, loss is ${formatNumber(currentStepState.loss, { digits: 6, locale })}.`
        }
        extraActions={
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${greyscale ? "tf-btn--selected" : ""}`}
            aria-pressed={greyscale}
            onClick={() => setGreyscale((g) => !g)}
          >
            {locale === "bn" ? "সাদা-কালো" : "Greyscale"}
          </button>
        }
      />

      <TrajectoryPathChart
        title={`${copy.labels.pathChartTitle} · ${surfaceMeta.name}`}
        locale={locale}
        provenanceLabel={copy.labels.computedBadge}
        provenanceNote={copy.labels.computedNote}
        points={pathPoints}
        activeStep={view.step}
        stationaryPoints={surfaceMeta.stationaryPoints}
        summary={
          locale === "bn"
            ? `গণনাকৃত দ্বিমাত্রিক গতিপথ: ধাপ ${toLocaleDigits(String(view.step), locale)}-এ অবস্থান (${formatNumber(currentStepState.x, { digits: 4, locale })}, ${formatNumber(currentStepState.y, { digits: 4, locale })})।`
            : `Computed 2D path: at step ${view.step}, position is (${formatNumber(currentStepState.x, { digits: 4, locale })}, ${formatNumber(currentStepState.y, { digits: 4, locale })}).`
        }
      />
    </div>
  );

  const runBar = (
    <div className="tf-live-run-stack">
      <RunBar
        locale={locale}
        step={view.step}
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
          locale === "bn"
            ? "নতুন সেটিংস চালানোর আগে আপনার অনুমান সংরক্ষণ করুন।"
            : "Save your prediction for this configuration before running."
        }
        {...(workerStatusMessage ? { statusSummary: workerStatusMessage } : {})}
        onRun={() => {
          if (!session || runLocked) return;
          if (view.status === "completed" && view.step === view.furthest) {
            session.reset();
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
          if (!session || view.step <= 0) return;
          session.seek(view.step - 1);
        }}
        onReset={() => {
          session?.reset();
        }}
        onSeedChange={(nextSeed) => {
          const clamped = Math.max(0, Math.min(4_294_967_295, Math.trunc(nextSeed)));
          setSeed(clamped);
        }}
      />
      <div className="tf-seek-bar">
        <label className="tf-seek-bar__label" htmlFor={seekId}>
          <span>{copy.labels.seekLabel}</span>
          <span className="tf-num">
            {toLocaleDigits(String(view.step), locale)} /{" "}
            {toLocaleDigits(String(view.furthest), locale)}
          </span>
        </label>
        <input
          id={seekId}
          type="range"
          className="tf-slider"
          min={0}
          max={Math.max(0, view.furthest)}
          step={1}
          value={Math.min(view.step, view.furthest)}
          disabled={view.furthest === 0 || !can(view.status, "seek")}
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
        onEditingChange={setEditingPrediction}
        onSubmit={(sub) => {
          setPredictionsByHyp((prev) => {
            const next = { ...prev, [hypKey]: sub };
            const keys = Object.keys(next);
            const saved = loadLessonState();
            const mergedKeys = Array.from(new Set([...saved.predictedHypotheses, ...keys]));
            setStoredPredCount(mergedKeys.length);
            saveLessonState({ predictedHypotheses: mergedKeys });
            return next;
          });
          setEditingPrediction(false);
        }}
      />
      {freeExploreUnlocked ? (
        <label className="tf-radio-item tf-free-explore">
          <input
            type="checkbox"
            checked={freeExploration}
            onChange={(e) => {
              const checked = e.target.checked;
              setFreeExploration(checked);
              saveLessonState({ freeExploration: checked });
            }}
          />
          <span>
            <strong>{copy.labels.freeExploreLabel}</strong> — {copy.labels.freeExploreHelp}
          </span>
        </label>
      ) : null}
    </div>
  );

  const behaviourVal =
    isCurrentRunCompleted && typeof view.summary?.behaviour === "string"
      ? (copy.behaviours[view.summary.behaviour as Behaviour] ?? view.summary.behaviour)
      : copy.labels.pendingOutcome;

  const nearVal =
    isCurrentRunCompleted && view.summary
      ? view.summary.near === "minimum"
        ? copy.nearLabels.minimum
        : view.summary.near === "saddle"
          ? copy.nearLabels.saddle
          : copy.nearLabels.none
      : copy.labels.pendingOutcome;

  const showHiddenWarning =
    isCurrentRunCompleted && view.summary?.hidden === "part-does-not-shrink";

  const controls = (
    <>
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

      {view.error ? (
        <Notice
          kind="error"
          title={locale === "bn" ? "গণনা থেমেছে" : "Computation stopped"}
          message={view.error.message}
        />
      ) : null}

      {showHiddenWarning ? (
        <Notice
          kind="warning"
          title={locale === "bn" ? "লুকানো অস্থিতিশীল দিক" : "Hidden non-shrinking direction"}
          message={copy.hiddenWarning}
        />
      ) : null}

      <StateInspector
        title={`${copy.labels.inspectorPrefix} ${toLocaleDigits(String(view.step), locale)} (${copy.labels.computedBadge})`}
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
            value: `${toLocaleDigits(String(view.trace.snapshots), locale)} snapshots · ${toLocaleDigits(String(view.trace.bytes), locale)} B`,
          },
        ]}
      />

      <section className="tf-record-panel" aria-label={copy.labels.recordSectionTitle}>
        <div className="tf-record-panel__head">
          <h3 className="tf-subheading">{copy.labels.recordSectionTitle}</h3>
          <button
            type="button"
            className="tf-btn tf-btn--compact"
            disabled={!isCurrentRunCompleted}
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
                  setImportError("file: exceeds 1 MB limit");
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
        {importError ? (
          <Notice
            kind="error"
            title={locale === "bn" ? "আমদানি প্রত্যাখ্যাত" : "Import rejected"}
            message={importError}
          />
        ) : null}
        {importedNotice ? (
          <Notice
            kind="info"
            title={locale === "bn" ? "রেকর্ড লোড হয়েছে" : "Record loaded"}
            message={importedNotice}
          />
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
        onTermClear={linked.onClear}
        locale={locale}
      />

      <HintLadder
        key={hypKey}
        locale={locale}
        title={copy.labels.hintTitle}
        allowSolution={isCurrentRunCompleted}
        solutionLockedReason={copy.labels.hintLockedReason}
        hints={surfaceMeta.hints}
        fullSolution={surfaceMeta.fullExplanation}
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
      ) : isCurrentRunCompleted ? (
        <p className="tf-disabled-reason tf-compare-hint">{copy.labels.compareWaitNote}</p>
      ) : null}

      <section className="tf-transfer-panel" aria-labelledby="l05-transfer-heading">
        <h3 className="tf-subheading" id="l05-transfer-heading">
          {copy.transferHeading}
        </h3>
        <p className="tf-muted">{copy.transferIntro}</p>
        {copy.transferQuestions.map((q) => {
          const picked = transferAnswers[q.id] ?? "";
          const checked = Boolean(transferChecked[q.id]);
          const isCorrect = picked === q.correctId;
          return (
            <fieldset key={q.id} className="tf-transfer-card tf-fieldset-reset">
              <legend className="tf-transfer-card__prompt">{q.prompt}</legend>
              {q.contextTable ? (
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
                  title={isCorrect ? copy.labels.transferCorrect : copy.labels.transferIncorrect}
                  message={q.explanation}
                />
              ) : null}
            </fieldset>
          );
        })}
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
      preGrid={children}
      visual={visual}
      prediction={predictionSlot}
      runBar={runBar}
      controls={controls}
      guidance={guidance}
    />
  );
}
