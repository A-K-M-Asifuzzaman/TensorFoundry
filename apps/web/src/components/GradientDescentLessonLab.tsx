import {
  evaluate,
  type GradientDescentConfig,
  gradientDescent,
  RANGES,
  SURFACES,
} from "@tensorfoundry/kernels";
import { can } from "@tensorfoundry/runtime";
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
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { LESSON_COPY } from "../content/gradient-descent-lesson.ts";
import {
  type CompletedRunSnapshot,
  canExecuteRun,
  canRevealSolution,
  canUnlockExploration,
  canUnlockTransfer,
  compareClaim,
  configKeyOf,
  createInitialStore,
  getActiveStageIndex,
  isPredictionLockedAfterObservation,
  isSubstantiveRun,
  makeResult,
  reduceAttemptStore,
} from "../lib/attempt-machine.ts";
import { drawLimit, drawSteps as stepsToDraw } from "../lib/drawing.ts";
import {
  buildMechanismChallenge,
  buildScopedSolution,
  evaluatePrediction,
  localizeRuntimeError,
} from "../lib/explanation-engine.ts";
import {
  currentLedger,
  loadLessonState,
  type RestoreReport,
  readLedger,
  STORAGE_KEY,
  saveLessonState,
} from "../lib/lesson-state.ts";
import { workerReplay } from "../lib/worker-replay.ts";
import { RecordPanel } from "./RecordPanel.tsx";
import { SurfaceMath } from "./SurfaceMath.tsx";
import { type PathPoint, PLOT_HEIGHT, TrajectoryPathChart } from "./TrajectoryPathChart.tsx";
import { TransferExercises } from "./TransferExercises.tsx";

export interface GradientDescentLessonLabProps {
  readonly locale: Locale;
  readonly siteName: string;
  /** Goal and method, above the laboratory. */
  readonly preGrid?: ReactNode;
  /** Theory, below it, because it gives the answer away. */
  readonly postGrid?: ReactNode;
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

const STAGE_TARGETS = [
  "stage-predict",
  "stage-run",
  "stage-observe",
  "stage-explain",
  "stage-transfer",
] as const;

function goTo(id: (typeof STAGE_TARGETS)[number] | "settings"): void {
  const target = document.getElementById(id);
  target?.scrollIntoView({ block: "start" });
  target?.focus({ preventScroll: true });
}

const noop = () => () => {};

/**
 * An id for this tab that a reload keeps (sessionStorage) and another tab does not share. The
 * attempts of this tab start with it, so that the work of two tabs never collides. Not secret; it
 * only names a tab.
 */
function tabId(): string {
  const make = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  try {
    const known = window.sessionStorage.getItem("tf-lesson/tab");
    if (known && /^[0-9a-f]{8}$/.test(known)) return known;
    const id = make();
    window.sessionStorage.setItem("tf-lesson/tab", id);
    return id;
  } catch {
    return make();
  }
}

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

/** The steps of a run as the charts and the inspector need them. */
interface Steps {
  readonly columns: readonly string[];
  readonly rows: Float64Array;
  /** The last computed step. */
  readonly furthest: number;
  /** The next step had a number that is too large. */
  readonly overflow: boolean;
}

/** Step 0 follows from the settings alone, so it can be shown before the worker answers. */
function stepZero({ surface, x0, y0 }: GradientDescentConfig): Steps {
  const { loss, gx, gy } = evaluate(surface, x0, y0);
  return {
    columns: ["x", "y", "loss", "gx", "gy"],
    rows: Float64Array.of(x0, y0, loss, gx, gy),
    furthest: 0,
    overflow: false,
  };
}

function readSteps({ columns, rows, furthest, overflow }: Steps) {
  const at = (step: number, name: string): number | null => {
    const column = columns.indexOf(name);
    const v = column < 0 ? undefined : rows[step * columns.length + column];
    return v !== undefined && Number.isFinite(v) ? v : null;
  };
  const loss: DataPoint[] = [];
  const path: PathPoint[] = [];
  for (let step = 0; step <= furthest; step++) {
    loss.push({ x: step, y: at(step, "loss") });
    path.push({ step, x: at(step, "x") ?? Number.NaN, y: at(step, "y") ?? Number.NaN });
  }
  if (overflow) loss.push({ x: furthest + 1, y: null });
  return { at, loss, path };
}

export function GradientDescentLessonLab({
  locale,
  siteName,
  preGrid,
  postGrid,
}: GradientDescentLessonLabProps) {
  const copy = LESSON_COPY[locale];
  const t = copy.labels;
  const bn = locale === "bn";
  const digits = (v: number | string) => toLocaleDigits(String(v).replace("-", "−"), locale);
  const number = (v: number | null, n = 4) => formatNumber(v, { digits: n, locale });
  const linked = useLinkedTerm();
  const [session, view] = useLiveSession();
  const id = useId();

  // Everything about the learner's attempts is decided in this state machine. On the server
  // there is no tab, and nothing is restored there.
  const [tab] = useState(() => (typeof window === "undefined" ? "server" : tabId()));
  const [store, dispatch] = useReducer(reduceAttemptStore, undefined, () =>
    createInitialStore(DEFAULT_CONFIG, DEFAULT_SEED, `${tab}-`),
  );
  const { active } = store;
  const { config, seed, completed } = active;

  const [chart, setChart] = useState<"path" | "loss">("path");
  /** The step that is looked at in a finished run. Null: its last step. */
  const [inspected, setInspected] = useState<{ attempt: string; step: number } | null>(null);
  const [restored, setRestored] = useState(false);
  const [report, setReport] = useState<RestoreReport | null>(null);
  const [unsaved, setUnsaved] = useState(false);

  // Work from before a reload or a change of language. Its finished runs are computed again by a
  // worker of their own (ADR-0002). Saved only after it was read.
  useEffect(() => {
    let left = false;
    const replay = workerReplay(createPl04Worker);
    void loadLessonState(locale, `${tab}-`, replay.compute, () => left).then((saved) => {
      replay.dispose();
      if (left) return;
      if (saved?.store) dispatch({ type: "RESTORE", store: saved.store });
      const ledger = currentLedger(locale);
      if (ledger) dispatch(ledger);
      if (saved && (saved.report.refused > 0 || saved.report.uncomputed > 0))
        setReport(saved.report);
      setRestored(true);
      document.documentElement.removeAttribute("data-lesson-saved");
    });
    return () => {
      left = true;
      replay.dispose();
    };
  }, [locale, tab]);
  // Before the browser paints: a step that can be seen is already saved as seen (no reload gap).
  useLayoutEffect(() => {
    if (restored) setUnsaved(!saveLessonState(store));
  }, [restored, store]);
  // What another tab of this browser has seen since, as soon as it says so.
  useEffect(() => {
    const listen = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const ledger = readLedger(e.newValue, locale);
      if (ledger) dispatch(ledger);
    };
    window.addEventListener("storage", listen);
    return () => window.removeEventListener("storage", listen);
  }, [locale]);

  // A focused control is shown whole and never stays under the pinned run bar (R04-05, WCAG 2.4.11).
  // Chromium does this with scroll-padding; Firefox and Safari ignore it when Tab moves the focus,
  // and leave a control that is partly in view where it is.
  useEffect(() => {
    let frame = 0;
    const keepClear = (e: FocusEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = e.target as Element | null;
        const bar = document.querySelector(".tf-workspace__runbar-slot");
        if (!(el instanceof Element) || !bar || bar.contains(el)) return;
        if (getComputedStyle(bar).position !== "sticky") return;
        const r = el.getBoundingClientRect();
        const b = bar.getBoundingClientRect();
        // The chart half scrolls on its own and can hide a control that is inside the window.
        const half = el.closest(".tf-workspace__visual")?.getBoundingClientRect();
        const top = Math.max(0, half?.top ?? 0);
        const bottom = Math.min(window.innerHeight, half?.bottom ?? window.innerHeight);
        if (r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) {
          window.scrollBy(0, r.bottom - b.top + 8);
        } else if ((r.top < top || r.bottom > bottom) && r.height < b.top) {
          // All boxes that hold it, not the page alone.
          el.scrollIntoView({ block: "nearest" });
        }
      });
    };
    document.addEventListener("focusin", keepClear);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", keepClear);
    };
  }, []);

  // A new attempt, or a change of its settings, starts the worker at step 0. A finished run does
  // not need the worker any more.
  const { attemptId } = active;
  const finished = completed !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another attempt can have equal settings
  useEffect(() => {
    if (session && restored && !finished) session.init(gradientDescent, config, seed);
  }, [session, restored, finished, attemptId, config, seed]);

  const viewConfig = view.config as GradientDescentConfig | null;
  const isOurs = viewConfig !== null && configKeyOf(viewConfig, view.seed) === active.configKey;
  const runAfterReset = useRef(false);

  // What the worker reports goes to the state machine, which ignores it if it is about another run.
  // A layout effect, so that a step is recorded as seen in the same frame in which it is drawn.
  useLayoutEffect(() => {
    if (!isOurs || finished) return;
    if (store.awaitingWorkerReset) {
      if (view.status !== "ready" || view.furthest !== 0) return;
      dispatch({ type: "WORKER_RESET_CONFIRMED" });
      if (runAfterReset.current) {
        dispatch({ type: "MARK_RUN_STARTED" });
        session?.run();
      }
      runAfterReset.current = false;
      return;
    }
    const { status, furthest, columns, rows, summary } = view;
    if (furthest > 0) {
      dispatch({ type: "OBSERVE_STEP", furthest, configKey: active.configKey });
    }
    const ended =
      status === "completed" || status === "limited" || (status === "failed" && furthest > 0);
    if (ended && summary) {
      dispatch({
        type: "COMPLETE_RUN",
        snapshot: makeResult({ config, seed, end: status, furthest, columns, rows, summary }),
      });
    }
  }, [view, isOurs, finished, store.awaitingWorkerReset, active.configKey, config, seed, session]);

  const live = isOurs && !store.awaitingWorkerReset;
  const steps = useMemo<Steps>(() => {
    if (completed) {
      const { columns, rows, finalStep, end } = completed;
      return { columns, rows, furthest: finalStep, overflow: end === "failed" };
    }
    if (!live || view.rows.length < Math.max(1, view.columns.length)) return stepZero(config);
    return { columns: view.columns, rows: view.rows, furthest: view.furthest, overflow: false };
  }, [completed, live, view.columns, view.rows, view.furthest, config]);
  const { at, loss, path } = useMemo(() => readSteps(steps), [steps]);

  const step = completed
    ? inspected?.attempt === attemptId
      ? inspected.step
      : completed.finalStep
    : live
      ? Math.min(view.step, steps.furthest)
      : 0;
  const look = (to: number) => {
    const target = Math.max(0, Math.min(steps.furthest, to));
    if (completed) setInspected({ attempt: attemptId, step: target });
    else if (live) session?.seek(target);
  };

  const workerGone =
    !finished &&
    (view.status === "interrupted" || (view.status === "failed" && view.furthest === 0));
  const running =
    !finished &&
    (view.status === "running" || view.status === "pausing" || view.status === "cancelling");
  const canRun = canExecuteRun(store, workerGone);
  const stage = getActiveStageIndex(store);
  const locked = isPredictionLockedAfterObservation(active);
  const transferOpen = canUnlockTransfer(store);

  /**
   * Before a run, and before a prediction is saved: what other tabs have seen until now. If another
   * tab ran these settings first, the attempt takes over what was decided there and does not run.
   */
  const settle = (): boolean => {
    const ledger = currentLedger(locale);
    if (!ledger) return true;
    const after = reduceAttemptStore(store, ledger);
    dispatch(ledger);
    return after.active === store.active;
  };
  const run = () => {
    if (finished) {
      runAfterReset.current = true;
      dispatch({ type: "REPEAT_RUN" });
      return;
    }
    if (!canRun || !settle()) return;
    dispatch({ type: "MARK_RUN_STARTED" });
    session?.run();
  };
  const reset = () => {
    if (completed) {
      look(0);
      return;
    }
    dispatch({ type: "RESET_PLAYBACK" });
    if (workerGone) session?.init(gradientDescent, config, seed);
    else session?.reset();
  };
  const change = (next: Partial<GradientDescentConfig>) =>
    dispatch({ type: "UPDATE_CONFIG", config: { ...config, ...next } });

  const surface = copy.surfaces[config.surface];
  const describeConfig = (c: GradientDescentConfig) =>
    `${copy.surfaces[c.surface].name} · (${digits(c.x0)}, ${digits(c.y0)}) · η = ${digits(c.lr)} · ${digits(c.steps)} ${bn ? "ধাপ" : c.steps === 1 ? "step" : "steps"}`;

  const conceptSteps: readonly ConceptStep[] = bn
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

  const prediction = active.originalPrediction;
  const drawSteps = useMemo(() => stepsToDraw(config.steps), [config.steps]);

  const challenge = useMemo(
    () => (completed ? buildMechanismChallenge(completed, locale) : null),
    [completed, locale],
  );
  const verdict = useMemo(
    () =>
      completed
        ? evaluatePrediction(completed, copy.behaviours[completed.evidence.observed], locale)
        : null,
    [completed, copy, locale],
  );

  // The line of the reference code that belongs to the step on the screen.
  const lines = surface.codeLines;
  const activeLine =
    linked.activeTermId === "grad"
      ? lines.grad
      : linked.activeTermId === "theta" || linked.activeTermId === "eta"
        ? lines.update
        : linked.activeTermId === "loss"
          ? lines.loss
          : step === 0
            ? lines.init
            : at(step, "gx") === 0 && at(step, "gy") === 0
              ? lines.grad
              : steps.overflow && step === steps.furthest
                ? lines.loss
                : lines.update;

  const announcement = completed
    ? bn
      ? `রান শেষ: ${digits(completed.finalStep)} ধাপ, শেষ ক্ষতি ${number(completed.finalLoss)}। ${copy.behaviours[completed.evidence.observed]}।`
      : `Run finished: ${completed.finalStep} steps, final loss ${number(completed.finalLoss)}. ${copy.behaviours[completed.evidence.observed]}.`
    : "";

  const stageStrip = (
    <nav className="tf-stage-strip" aria-label={t.stageGroup}>
      <ol className="tf-stage-strip__list">
        {t.stageLabels.map((label, i) => {
          // The exercises stay open, whatever the attempt on the screen is doing.
          const state =
            i === stage
              ? "current"
              : i < stage
                ? "done"
                : i === 4 && transferOpen
                  ? "open"
                  : "upcoming";
          return (
            <li key={label}>
              <button
                type="button"
                className="tf-stage-pill"
                data-stage-state={state}
                aria-current={state === "current" ? "step" : undefined}
                onClick={() => goTo(STAGE_TARGETS[i] as (typeof STAGE_TARGETS)[number])}
              >
                <span aria-hidden="true">{state === "done" ? "✓" : digits(i + 1)}</span>
                <span>{label}</span>
                {state === "done" ? (
                  <span className="tf-sr-only"> ({t.stageCompletedSr})</span>
                ) : state === "upcoming" && i === 4 ? (
                  <span className="tf-sr-only"> ({t.stageLocked})</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  const visual = (
    <section
      className="tf-live-visual-stack"
      data-chart={chart}
      id="stage-observe"
      tabIndex={-1}
      aria-label={t.stageLabels[2]}
    >
      <fieldset className="tf-chart-choice tf-fieldset-reset">
        <legend className="tf-sr-only">{t.chartChoice}</legend>
        {(["path", "loss"] as const).map((c) => (
          <button
            key={c}
            type="button"
            className={`tf-btn tf-btn--touch ${chart === c ? "tf-btn--selected" : ""}`}
            aria-pressed={chart === c}
            onClick={() => setChart(c)}
          >
            {c === "path" ? t.pathChartTitle : t.lossChartTitle}
          </button>
        ))}
      </fieldset>
      <div className="tf-chart-deck">
        <div className="tf-chart-slot tf-chart-slot--path">
          <TrajectoryPathChart
            surface={config.surface}
            surfaceTitle={surface.name}
            locale={locale}
            provenanceLabel={t.computedBadge}
            provenanceTooltip={t.computedNote}
            points={path}
            activeStep={step}
            activeGrad={{ gx: at(step, "gx") ?? 0, gy: at(step, "gy") ?? 0 }}
            onMoveStart={(x0, y0) => change({ x0, y0 })}
            finished={finished}
            disabled={running}
          />
        </div>
        <div className="tf-chart-slot tf-chart-slot--loss">
          <ChartFrame
            title={t.lossChartTitle}
            locale={locale}
            provenance="computed"
            provenanceNote={t.computedNote}
            compact
            plotHeight={PLOT_HEIGHT}
            xLabel={t.stepUnit}
            yLabel={t.lossUnit}
            xDomain={[0, config.steps]}
            resultSeries={loss}
            predictionSeries={prediction?.unknown ? [] : (prediction?.drawnSeries ?? [])}
            activeIndex={step}
            activeTermId={linked.activeTermId}
            summary={
              bn
                ? `ধাপ ${digits(step)}-এ ক্ষতি ${number(at(step, "loss"), 6)}।`
                : `Loss at step ${step}: ${number(at(step, "loss"), 6)}.`
            }
          />
        </div>
      </div>
      <div className="tf-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>
    </section>
  );

  const status: RunStatus = finished
    ? completed.end === "failed" && step === completed.finalStep
      ? "diverged"
      : completed.end === "limited" && step === completed.finalStep
        ? "limit-reached"
        : "idle"
    : view.status === "running"
      ? "running"
      : view.status === "pausing" || view.status === "cancelling"
        ? "computing-slow"
        : view.status === "interrupted"
          ? "interrupted"
          : "idle";
  const overflowText = localizeRuntimeError("loss is not finite", locale);

  const runBar = (
    <section
      className="tf-live-run-stack"
      id="stage-run"
      tabIndex={-1}
      aria-label={t.stageLabels[1]}
    >
      <RunBar
        locale={locale}
        step={step}
        totalSteps={finished ? completed.finalStep : config.steps}
        status={status}
        runLabel={
          finished
            ? t.runAgain
            : bn
              ? `${digits(config.steps)}টি ধাপ চালান`
              : `Run ${config.steps} ${config.steps === 1 ? "step" : "steps"}`
        }
        runAtEnd={finished}
        {...(finished ? { resetLabel: t.rewind } : {})}
        locked={!finished && !canRun}
        lockedReasonId={`${id}-state`}
        {...(status === "diverged" ? { statusSummary: overflowText } : {})}
        onRun={run}
        onPause={() => (can(view.status, "pause") ? session?.pause() : session?.cancel())}
        onStep={() => {
          if (finished) look(step + 1);
          else if (canRun && settle()) {
            dispatch({ type: "MARK_RUN_STARTED" });
            session?.step(1);
          }
        }}
        onBack={() => look(step - 1)}
        onReset={reset}
      />
    </section>
  );

  const predictionSlot = (
    <section
      className="tf-prediction-stack"
      id="stage-predict"
      tabIndex={-1}
      aria-label={t.stageLabels[0]}
    >
      {store.settledElsewhere ? (
        <Notice
          kind="warning"
          title={t.settledElsewhereTitle}
          message={prediction ? t.settledElsewherePredicted : t.settledElsewhereExplore}
        />
      ) : null}
      {report ? (
        <Notice
          kind="warning"
          title={t.restoreReportTitle}
          message={[
            report.uncomputed ? t.restoreUncomputed(report.uncomputed) : "",
            report.refused ? t.restoreRefused(report.refused) : "",
          ]
            .filter(Boolean)
            .join(" ")}
        />
      ) : null}
      {unsaved ? <Notice kind="info" title={t.recordTitle} message={t.unsavedNote} /> : null}
      {locked && !prediction ? (
        <div className="tf-gate">
          <span className="tf-gate__eyebrow">{t.modeExplorationLabel}</span>
          <p>{t.noPredictionNote}</p>
          <button type="button" className="tf-btn" onClick={() => goTo("settings")}>
            {t.newAttemptBtn}
          </button>
        </div>
      ) : (
        <PredictionGate
          locale={locale}
          headingLevel={2}
          hypothesisKey={attemptId}
          prompt={copy.predictionPrompt(
            surface.name,
            digits(config.x0),
            digits(config.y0),
            digits(config.lr),
          )}
          allowedModes={["choose", "draw", "type"]}
          choices={copy.predictionChoices}
          choicesNote={copy.predictionNote}
          initialDrawPoints={INITIAL_DRAW_POINTS}
          drawMaxY={drawLimit(config)}
          drawSteps={drawSteps}
          submitted={prediction}
          lockedAfterObservation={locked}
          lockedAfterObservationNote={t.lockedAfterObsNote}
          onStartNewAttempt={() => goTo("settings")}
          newAttemptLabel={t.newAttemptBtn}
          onEditingChange={(editing) => dispatch({ type: "SET_EDITING_DRAFT", editing })}
          onSubmit={(submission) => {
            settle();
            dispatch({ type: "SAVE_PREDICTION", submission });
          }}
        />
      )}
      {canUnlockExploration(store) ? (
        <label className="tf-radio-item tf-free-explore">
          <input
            type="checkbox"
            checked={store.exploring}
            onChange={(e) => dispatch({ type: "SET_EXPLORING", exploring: e.target.checked })}
          />
          <span>
            <strong>{t.freeExploreLabel}.</strong> {t.freeExploreHelp}
          </span>
        </label>
      ) : null}
    </section>
  );

  const runName = (r: CompletedRunSnapshot) =>
    `${describeConfig(r.config)} · ${r.mode === "prediction" ? t.modePredictionLabel : t.modeExplorationLabel}`;
  const history = store.completedAttempts;

  const controls = (
    <>
      <div className="tf-run-row">
        <div className="tf-run-next">
          {finished ? (
            isSubstantiveRun(completed) ? (
              <button
                type="button"
                className="tf-btn tf-btn--touch tf-btn--primary"
                onClick={() =>
                  goTo(active.explanation.correct ? "stage-transfer" : "stage-explain")
                }
              >
                {active.explanation.correct ? t.toTransfer : t.toExplain}
              </button>
            ) : (
              <p>{t.oneStepNote}</p>
            )
          ) : (
            <p className="tf-muted" id={`${id}-state`}>
              {workerGone
                ? t.workerStoppedTitle
                : !canRun
                  ? t.predictFirst
                  : running
                    ? t.computingNote
                    : steps.furthest > 0
                      ? t.pausedNote
                      : t.readyNote}
            </p>
          )}
        </div>
        <div className="tf-seek-bar">
          <label className="tf-seek-bar__label" htmlFor={`${id}-seek`}>
            {t.seekLabel}
          </label>
          <input
            id={`${id}-seek`}
            type="range"
            className="tf-slider tf-slider--touch"
            min={0}
            max={steps.furthest}
            step={1}
            value={step}
            aria-valuetext={digits(step)}
            disabled={steps.furthest === 0 || (!finished && !can(view.status, "seek"))}
            onChange={(e) => look(Number(e.target.value))}
          />
          {running && can(view.status, "cancel") ? (
            <button type="button" className="tf-btn" onClick={() => session?.cancel()}>
              {t.cancelBtn}
            </button>
          ) : null}
        </div>
      </div>
      {workerGone ? (
        <div className="tf-panel-pad">
          <Notice
            kind="error"
            title={t.workerStoppedTitle}
            message={view.status === "interrupted" ? t.workerInterruptedMsg : t.workerLoadFailedMsg}
            actionLabel={t.retryWorkerBtn}
            onAction={reset}
          />
          <Notice
            kind="info"
            title={t.precomputedFallbackTitle}
            message={t.precomputedFallbackNote}
          />
        </div>
      ) : null}
      <section
        id="settings"
        tabIndex={-1}
        className="tf-settings"
        aria-labelledby={`${id}-settings`}
      >
        <h2 className="tf-subheading" id={`${id}-settings`}>
          {t.settingsTitle}
        </h2>
        <ParameterControl
          locale={locale}
          label={t.lrLabel}
          value={config.lr}
          min={RANGES.lr[0]}
          max={RANGES.lr[1]}
          step={0.001}
          defaultValue={DEFAULT_CONFIG.lr}
          onChange={(lr) => change({ lr })}
        />
        <div className="tf-settings__choices">
          <fieldset className="tf-segmented tf-fieldset-reset">
            <legend className="tf-param__label">{t.surfaceLegend}</legend>
            {SURFACES.map((name) => (
              <button
                key={name}
                type="button"
                className={`tf-btn tf-segmented__btn ${config.surface === name ? "tf-btn--selected" : ""}`}
                aria-pressed={config.surface === name}
                onClick={() => change({ surface: name })}
              >
                {copy.surfaces[name].name}
              </button>
            ))}
          </fieldset>
          <fieldset className="tf-segmented tf-fieldset-reset">
            <legend className="tf-param__label">{t.presetsLegend}</legend>
            {copy.presets.map((p) => {
              const selected = configKeyOf(p.config, seed) === active.configKey;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`tf-btn tf-segmented__btn ${selected ? "tf-btn--selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() => change(p.config)}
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
            label={t.x0Label}
            value={config.x0}
            min={RANGES.start[0]}
            max={RANGES.start[1]}
            step={0.05}
            defaultValue={DEFAULT_CONFIG.x0}
            onChange={(x0) => change({ x0 })}
          />
          <ParameterControl
            locale={locale}
            label={t.y0Label}
            value={config.y0}
            min={RANGES.start[0]}
            max={RANGES.start[1]}
            step={0.05}
            defaultValue={DEFAULT_CONFIG.y0}
            onChange={(y0) => change({ y0 })}
          />
          <ParameterControl
            locale={locale}
            label={t.stepsLabel}
            value={config.steps}
            min={RANGES.steps[0]}
            max={RANGES.steps[1]}
            step={1}
            defaultValue={DEFAULT_CONFIG.steps}
            onChange={(n) => change({ steps: Math.round(n) })}
          />
        </div>
        <details className="tf-settings__seed">
          <summary>
            {t.seedLabel}: {digits(seed)}
          </summary>
          <label htmlFor={`${id}-seed`}>{t.seedNote}</label>
          <input
            id={`${id}-seed`}
            type="number"
            className="tf-input tf-input--mono"
            min={0}
            max={4294967295}
            step={1}
            value={seed}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (
                e.target.value !== "" &&
                Number.isInteger(next) &&
                next >= 0 &&
                next <= 0xffffffff
              )
                dispatch({ type: "UPDATE_SEED", seed: next });
            }}
          />
        </details>
      </section>

      <StateInspector
        title={`${t.inspectorPrefix} ${digits(step)} (${t.computedBadge})`}
        locale={locale}
        entries={[
          { key: "x", label: "x", value: at(step, "x") },
          { key: "y", label: "y", value: at(step, "y") },
          { key: "loss", label: t.lossUnit, value: at(step, "loss") },
          { key: "gx", label: "∂f / ∂x", value: at(step, "gx") },
          { key: "gy", label: "∂f / ∂y", value: at(step, "gy") },
          { key: "update", label: "‖Δp‖", value: at(step, "update") },
          {
            key: "behaviour",
            label: t.behaviourLabel,
            value: completed ? copy.behaviours[completed.evidence.observed] : t.behaviourHidden,
          },
          {
            key: "near",
            label: t.nearLabel,
            value: completed ? copy.nearLabels[completed.near] : t.behaviourHidden,
          },
        ]}
      />
    </>
  );

  const { selectedId, checked, correct, reflection } = active.explanation;
  const claim = store.importedClaim;

  const guidance = (
    <>
      <section
        className="tf-explain-panel"
        id="stage-explain"
        tabIndex={-1}
        aria-labelledby="l05-explain-heading"
      >
        <h2 className="tf-subheading" id="l05-explain-heading">
          {t.explainHeading}
        </h2>
        {completed && isSubstantiveRun(completed) && challenge && verdict ? (
          <>
            <p className="tf-explain-result">
              <strong>{t.explainObservedLabel}:</strong>{" "}
              {copy.behaviours[completed.evidence.observed]} ({t.lossUnit}:{" "}
              <span className="tf-num">{number(completed.finalLoss)}</span>){" "}
              <span className="tf-badge tf-badge--computed" data-provenance="computed">
                {t.computedBadge}
              </span>
            </p>
            <Notice
              kind={verdict.noticeKind}
              title={t.explainCompareTitle}
              message={verdict.text}
            />
            {completed.evidence.hidden ? (
              <Notice kind="warning" title={t.hiddenWarningTitle} message={copy.hiddenWarning} />
            ) : null}
            <fieldset className="tf-fieldset-reset">
              <legend className="tf-transfer-card__prompt">{challenge.prompt}</legend>
              <div className="tf-radio-list">
                {challenge.choices.map((ch) => (
                  <label
                    key={ch.id}
                    className="tf-radio-item"
                    data-selected={selectedId === ch.id ? "true" : "false"}
                  >
                    <input
                      type="radio"
                      name={`explain-${attemptId}`}
                      value={ch.id}
                      checked={selectedId === ch.id}
                      disabled={correct && selectedId !== ch.id}
                      onChange={() => dispatch({ type: "SELECT_EXPLANATION", choiceId: ch.id })}
                    />
                    <span>{ch.label}</span>
                  </label>
                ))}
              </div>
              <div className="tf-action-row">
                <button
                  type="button"
                  className="tf-btn tf-btn--touch tf-btn--primary"
                  disabled={!selectedId || correct}
                  onClick={() => dispatch({ type: "CHECK_EXPLANATION" })}
                >
                  {t.explainCheckBtn}
                </button>
              </div>
            </fieldset>
            {checked ? (
              <Notice
                kind={correct ? "success" : "warning"}
                title={correct ? t.explainCorrectTitle : t.explainIncorrectTitle}
                message={correct ? challenge.correctFeedback : challenge.wrongFeedback}
                {...(correct && transferOpen
                  ? { actionLabel: t.toTransfer, onAction: () => goTo("stage-transfer") }
                  : {})}
              />
            ) : null}
            {claim && claim.configKey === active.configKey
              ? (() => {
                  const differs = compareClaim(claim, completed);
                  const name = (f: string) =>
                    f.startsWith("summary.")
                      ? `${t.claimFields.summary} ${f.slice(8)}`
                      : t.claimFields[f as "end" | "steps" | "dataset"];
                  return (
                    <Notice
                      kind={differs.length ? "warning" : "success"}
                      title={t.importedClaimHeading}
                      message={differs.length ? t.claimDiffers : t.claimSame}
                    >
                      {differs.length ? (
                        <ul className="tf-claim-list">
                          {differs.map((d) => (
                            <li key={d.field}>
                              {name(d.field)}: {t.claimRecordWord} {digits(d.record)},{" "}
                              {t.claimComputedWord} {digits(d.computed)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </Notice>
                  );
                })()
              : null}
            {correct ? (
              <label className="tf-draw-point-field" htmlFor={`${id}-reflection`}>
                <span>{t.explainReflectionLabel}</span>
                <textarea
                  id={`${id}-reflection`}
                  className="tf-input"
                  rows={2}
                  placeholder={t.explainReflectionPlaceholder}
                  value={reflection}
                  onChange={(e) => dispatch({ type: "SET_REFLECTION", text: e.target.value })}
                />
                <span className="tf-muted">{t.explainReflectionNote}</span>
              </label>
            ) : null}
          </>
        ) : (
          <p className="tf-muted">{completed ? t.oneStepNote : t.explainWait}</p>
        )}
      </section>

      <HintLadder
        key={`${attemptId}|${locked}`}
        locale={locale}
        title={t.hintTitle}
        allowSolution={canRevealSolution(store)}
        solutionLockedReason={t.hintLockedReason}
        hints={locked ? surface.hints : surface.preRunHints}
        fullSolution={completed ? buildScopedSolution(completed, locale) : ""}
      />

      <MathFormula
        latex={`${surface.latex};\\quad p_{t+1} = p_t - \\eta \\cdot \\nabla f(p_t)`}
        spokenText={`${surface.spoken} ${locale === "bn" ? "আপডেট নিয়ম: পি টি প্লাস ওয়ান সমান পি টি বিয়োগ ইটা গুণ গ্রেডিয়েন্ট এফ অফ পি টি।" : "Update rule: p at step t plus 1 equals p at step t minus eta times the gradient of f at p at step t."}`}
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
                <SurfaceMath surface={config.surface} />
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
        title={t.codeTitle}
        code={surface.pythonCode}
        language="python"
        activeLine={activeLine}
        termLinks={GD_TERM_LINKS}
        activeTermId={linked.activeTermId}
        pinnedTermId={linked.pinnedTermId}
        onTermHover={linked.onHover}
        onTermPin={linked.onTogglePin}
        locale={locale}
      />
    </>
  );

  const [runA, runB] = history.slice(-2).map((a) => a.completed as CompletedRunSnapshot);
  const compare = (
    key: string,
    label: string,
    show: (r: CompletedRunSnapshot) => string,
  ): { id: string; label: string; runA: string; runB: string }[] =>
    runA && runB ? [{ id: key, label, runA: show(runA), runB: show(runB) }] : [];

  const after = (
    <>
      <TransferExercises copy={copy} unlocked={transferOpen} />
      {history.length > 0 ? (
        <section className="tf-runs" aria-labelledby={`${id}-runs`}>
          <h2 className="tf-subheading" id={`${id}-runs`}>
            {t.runsTitle}
          </h2>
          <p className="tf-muted">
            {t.runsNote} {history.length === 1 ? t.compareWaitNote : ""} {t.retentionNote}
          </p>
          <ul className="tf-runs__list">
            {[...history, ...(store.parked ? [store.parked] : [])].map((a, i) => (
              <li key={a.attemptId}>
                <button
                  type="button"
                  className={`tf-btn tf-btn--touch ${a.attemptId === attemptId ? "tf-btn--selected" : ""}`}
                  aria-pressed={a.attemptId === attemptId}
                  disabled={running}
                  onClick={() => {
                    dispatch({ type: "OPEN_ATTEMPT", attemptId: a.attemptId });
                    goTo("stage-observe");
                  }}
                >
                  {a.completed ? `${digits(i + 1)}. ${runName(a.completed)}` : t.currentAttempt}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {runA && runB ? (
        <ComparisonTable
          locale={locale}
          title={`${t.compareTitle} (${t.computedBadge})`}
          runALabel={`${digits(history.length - 1)}. ${describeConfig(runA.config)}`}
          runBLabel={`${digits(history.length)}. ${describeConfig(runB.config)}`}
          rows={[
            ...compare("surface", t.surfaceLegend, (r) => copy.surfaces[r.config.surface].name),
            ...compare(
              "start",
              "(x₀, y₀)",
              (r) => `(${digits(r.config.x0)}, ${digits(r.config.y0)})`,
            ),
            ...compare("lr", t.lrLabel, (r) => digits(r.config.lr)),
            ...compare("steps", t.stepsLabel, (r) => digits(r.finalStep)),
            ...compare("mode", t.compareModeRow, (r) =>
              r.mode === "prediction" ? t.modePredictionLabel : t.modeExplorationLabel,
            ),
            ...compare(
              "prediction",
              t.comparePredictionRow,
              (r) => r.originalPrediction?.summary ?? "—",
            ),
            ...compare(
              "behaviour",
              t.compareBehaviourRow,
              (r) => copy.behaviours[r.evidence.observed],
            ),
            ...compare("loss", t.lossUnit, (r) => number(r.finalLoss, 6)),
            ...compare("pos", "(x, y)", (r) => `(${number(r.finalX)}, ${number(r.finalY)})`),
          ]}
        />
      ) : null}
      <RecordPanel
        copy={copy}
        finished={completed}
        describe={describeConfig}
        onStart={(next, nextSeed, nextClaim) => {
          dispatch({ type: "IMPORT_RECORD", config: next, seed: nextSeed, claim: nextClaim });
          goTo("stage-predict");
        }}
      />
      {postGrid}
    </>
  );

  return (
    <WorkspaceShell
      locale={locale}
      siteName={siteName}
      title={copy.heading}
      code={copy.lessonCode}
      statusHref={copy.statusHref}
      switchLanguageHref={copy.switchHref}
      conceptSteps={conceptSteps}
      preGrid={
        <>
          {preGrid}
          {stageStrip}
        </>
      }
      visual={visual}
      prediction={predictionSlot}
      runBar={runBar}
      controls={controls}
      guidance={guidance}
      after={after}
      variant="lesson"
    />
  );
}
