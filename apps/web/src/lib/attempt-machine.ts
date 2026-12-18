import type { Behaviour, GradientDescentConfig } from "@tensorfoundry/kernels";
import type { ExperimentRecord, Prediction as RuntimePrediction } from "@tensorfoundry/runtime";
import { hypothesis } from "@tensorfoundry/runtime";
import type { DataPoint, PredictionSubmission } from "@tensorfoundry/ui";
import { judge, type StepEvidence, stepEvidence } from "./truth-model.ts";

/**
 * The learning cycle as a pure state machine. Panel, stage strip, comparison and export all read
 * the same attempt, so they cannot disagree.
 *
 * 1. An attempt is one run of one configuration. A finished attempt never changes again, except that
 *    its question can still be answered.
 * 2. A prediction can be changed until the run starts, and never afterwards.
 * 3. `mode` says what happened: an attempt with a prediction saved before its run is "prediction",
 *    and any other is "exploration". The exploration switch only decides whether the next attempt
 *    starts without a prediction; it cannot relabel an attempt that has one.
 * 4. A prediction belongs to a hypothesis: surface, start and rate (document 07). Other steps,
 *    another seed, the same run again or the same settings from a file keep it. Once its result was
 *    seen it comes back locked. If it was seen without a prediction, every later run of it is
 *    exploration. So nothing that was written down afterwards can be called a prediction.
 * 5. Exercises and exploration are open if `isFullCycle` holds for some attempt. Nothing stores "is
 *    unlocked", so nothing can set it: not a reload, not an import, not a switch.
 * 6. Other tabs of the same browser share what was seen (MERGE_LEDGER). A hypothesis that another
 *    tab ran first keeps the prediction made there before its run, or none; an attempt here that has
 *    shown no step yet takes that over, and says so.
 */

export type AttemptPhase =
  "draft" | "predicted" | "running" | "observed" | "completed" | "explained";

export type RunMode = "prediction" | "exploration";

/** What a run computed. It never changes, and it does not need the worker any more. */
export interface RunResult {
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly hypKey: string;
  readonly configKey: string;
  readonly end: ExperimentRecord["result"]["end"];
  readonly finalStep: number;
  readonly finalLoss: number | null;
  readonly finalX: number | null;
  readonly finalY: number | null;
  /** The kernel's classification by the gradient at the last point. Kept for the record only. */
  readonly behaviour: Behaviour;
  readonly near: "minimum" | "saddle" | "none";
  /** What the executed steps did. Everything that the lesson says or grades comes from here. */
  readonly evidence: StepEvidence;
  readonly summary: Readonly<Record<string, number | string | null>>;
  /** Names and values of every metric of every step, one row per step. */
  readonly columns: readonly string[];
  readonly rows: Float64Array;
  /** Position and loss from step 0 to the last finite step, read from `rows`. */
  readonly path: readonly { readonly x: number; readonly y: number }[];
  readonly fullLossSeries: readonly DataPoint[];
}

export interface CompletedRunSnapshot extends RunResult {
  readonly attemptId: string;
  readonly mode: RunMode;
  readonly originalPrediction: PredictionSubmission | null;
  readonly runtimePrediction: RuntimePrediction | null;
}

export interface ExplanationProgress {
  readonly selectedId: string;
  readonly checked: boolean;
  readonly correct: boolean;
  readonly reflection: string;
}

export interface ExperimentAttempt {
  readonly attemptId: string;
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly hypKey: string;
  readonly configKey: string;
  readonly phase: AttemptPhase;
  readonly mode: RunMode;
  readonly originalPrediction: PredictionSubmission | null;
  readonly runtimePrediction: RuntimePrediction | null;
  /** An earlier attempt showed a result for this hypothesis, so no prediction can be made now. */
  readonly carried: boolean;
  /** Highest computed step that was shown. */
  readonly observedSteps: number;
  /** The prediction form is open (locks Run). */
  readonly editingDraft: boolean;
  readonly completed: CompletedRunSnapshot | null;
  readonly explanation: ExplanationProgress;
}

export interface ImportedClaim {
  readonly configKey: string;
  readonly summary: Readonly<Record<string, number | string | null>>;
  readonly steps: number;
  readonly end: string;
  /** The surface that the file names as its dataset; it must be the surface of its settings. */
  readonly dataset: string;
}

/** What a file says about its run, against the same run computed here. */
export interface ClaimField {
  readonly field: "end" | "steps" | "dataset" | `summary.${string}`;
  readonly record: string;
  readonly computed: string;
}

/**
 * Every result that a record asserts, compared with the run computed from its settings: how the
 * run ended, how many steps it has, which surface it names, and each value of its summary. A field
 * that only one of them has is a difference too. Equal numbers may differ by rounding (1e-9).
 */
export function compareClaim(claim: ImportedClaim, run: RunResult): readonly ClaimField[] {
  const text = (v: unknown) => (v === undefined ? "—" : String(v));
  const out: ClaimField[] = [];
  if (claim.end !== run.end) out.push({ field: "end", record: claim.end, computed: run.end });
  if (claim.steps !== run.finalStep)
    out.push({ field: "steps", record: String(claim.steps), computed: String(run.finalStep) });
  if (claim.dataset !== run.config.surface)
    out.push({ field: "dataset", record: claim.dataset, computed: run.config.surface });
  for (const key of new Set([...Object.keys(claim.summary), ...Object.keys(run.summary)])) {
    const a = Object.hasOwn(claim.summary, key) ? claim.summary[key] : undefined;
    const b = Object.hasOwn(run.summary, key) ? run.summary[key] : undefined;
    const same =
      typeof a === "number" && typeof b === "number"
        ? Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)) + 1e-300
        : a === b;
    if (!same) out.push({ field: `summary.${key}`, record: text(a), computed: text(b) });
  }
  return out;
}

export interface AttemptStore {
  /** Start of every attempt id: one for each tab, so that ids from several tabs never collide. */
  readonly tab: string;
  readonly nextAttemptSeq: number;
  readonly active: ExperimentAttempt;
  /** All finished attempts in the order of their runs. Nothing is removed or replaced by another. */
  readonly completedAttempts: readonly ExperimentAttempt[];
  /** The unfinished attempt that was left to look at a finished one. */
  readonly parked: ExperimentAttempt | null;
  /** For each hypothesis the prediction, if there is one, and whether its result was seen. */
  readonly predictions: Readonly<
    Record<string, { readonly submission: PredictionSubmission | null; readonly seen: boolean }>
  >;
  /** New attempts start without a prediction. */
  readonly exploring: boolean;
  /** Ignores what the worker still reports about the run before, until it is back at step 0. */
  readonly awaitingWorkerReset: boolean;
  /** What an imported file says about its run. Shown only beside a finished run of the same kind. */
  readonly importedClaim: ImportedClaim | null;
  /**
   * Hypotheses that were seen, but whose prediction is no longer kept (a digest of their keys), and
   * whether even that list ran full. Such a hypothesis can only be explored, never predicted again.
   */
  readonly forgotten: ReadonlySet<string>;
  readonly saturated: boolean;
  /** Another tab ran the settings of the active attempt first, and its prediction was taken over. */
  readonly settledElsewhere: boolean;
}

/** A short digest of a hypothesis key (FNV-1a, 32 bits). A collision can only lock, never open. */
export function digestOf(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** What is known about a hypothesis: its prediction, if any, and whether its result was seen. */
function knownOf(
  store: Pick<AttemptStore, "predictions" | "forgotten" | "saturated">,
  hypKey: string,
): { readonly submission: PredictionSubmission | null; readonly seen: boolean } | undefined {
  const known = store.predictions[hypKey];
  if (known) return known;
  return store.saturated || store.forgotten.has(digestOf(hypKey))
    ? { submission: null, seen: true }
    : undefined;
}

export function hypothesisKeyOf(cfg: GradientDescentConfig): string {
  return hypothesis({ surface: cfg.surface, x0: cfg.x0, y0: cfg.y0, lr: cfg.lr });
}

export function configKeyOf(cfg: GradientDescentConfig, seed: number): string {
  return `${cfg.surface}|${cfg.x0}|${cfg.y0}|${cfg.lr}|${cfg.steps}|${seed}`;
}

/** Builds the result of a run from the rows that the runtime recorded. */
export function makeResult(run: {
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly end: RunResult["end"];
  readonly furthest: number;
  readonly columns: readonly string[];
  readonly rows: Float64Array;
  readonly summary: RunResult["summary"];
}): RunResult {
  const { config, seed, end, furthest, columns, summary } = run;
  const width = columns.length;
  const rows = run.rows.slice(0, (furthest + 1) * width);
  const column = (name: string) => {
    const at = columns.indexOf(name);
    return Array.from({ length: furthest + 1 }, (_, step) => rows[step * width + at] ?? Number.NaN);
  };
  const ys = column("y");
  const number = (key: string) => {
    const v = summary[key];
    return typeof v === "number" ? v : null;
  };
  const lossSeries: DataPoint[] = column("loss").map((y, x) => ({ x, y }));
  if (end === "failed") lossSeries.push({ x: furthest + 1, y: null });
  const path = column("x").map((x, step) => ({ x, y: ys[step] as number }));
  return {
    config,
    seed,
    hypKey: hypothesisKeyOf(config),
    configKey: configKeyOf(config, seed),
    end,
    finalStep: furthest,
    finalLoss: number("loss"),
    finalX: number("x"),
    finalY: number("y"),
    behaviour: (summary.behaviour ?? "undecided") as Behaviour,
    near: summary.near === "minimum" || summary.near === "saddle" ? summary.near : "none",
    evidence: stepEvidence({ config, path, overflow: end === "failed" }),
    summary,
    columns,
    rows,
    path,
    fullLossSeries: lossSeries,
  };
}

export function toRuntimePrediction(sub: PredictionSubmission): RuntimePrediction {
  const confidence = Math.min(5, Math.max(1, Math.round(sub.confidence)));
  if (sub.unknown) {
    return { kind: "choice", value: "unsure", confidence };
  }
  if (sub.mode === "choose" && sub.choiceId) {
    const clean = sub.choiceId
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/^-+/, "");
    return { kind: "choice", value: (clean || "choice").slice(0, 64), confidence };
  }
  if (sub.mode === "draw") {
    return { kind: "choice", value: "drawn-curve", confidence };
  }
  return { kind: "choice", value: "typed-note", confidence };
}

const NO_EXPLANATION: ExplanationProgress = {
  selectedId: "",
  checked: false,
  correct: false,
  reflection: "",
};

/** A new attempt. It takes over a known prediction for its hypothesis, unless exploring. */
function mint(
  store: Pick<
    AttemptStore,
    "tab" | "nextAttemptSeq" | "predictions" | "exploring" | "forgotten" | "saturated"
  >,
  config: GradientDescentConfig,
  seed: number,
): ExperimentAttempt {
  const hypKey = hypothesisKeyOf(config);
  const known = knownOf(store, hypKey);
  const prediction = store.exploring ? null : (known?.submission ?? null);
  const seen = known?.seen ?? false;
  const mode = store.exploring || (seen && !prediction) ? "exploration" : "prediction";
  return {
    attemptId: `${store.tab}${store.nextAttemptSeq}`,
    config,
    seed,
    hypKey,
    configKey: configKeyOf(config, seed),
    phase: prediction ? "predicted" : "draft",
    mode,
    originalPrediction: prediction,
    runtimePrediction: prediction && toRuntimePrediction(prediction),
    carried: seen,
    observedSteps: 0,
    editingDraft: mode === "prediction" && !prediction,
    completed: null,
    explanation: NO_EXPLANATION,
  };
}

/** Replaces the active attempt by a new one. Finished attempts stay in the list. */
export function next(
  store: AttemptStore,
  config: GradientDescentConfig,
  seed: number,
  change: Partial<Pick<AttemptStore, "exploring" | "predictions" | "importedClaim">> = {},
): AttemptStore {
  const base = { ...store, ...change };
  return {
    ...base,
    nextAttemptSeq: store.nextAttemptSeq + 1,
    parked: null,
    awaitingWorkerReset: true,
    settledElsewhere: false,
    active: mint(base, config, seed),
  };
}

export function createInitialStore(
  config: GradientDescentConfig,
  seed: number,
  tab = "attempt-",
): AttemptStore {
  const empty = {
    tab,
    nextAttemptSeq: 1,
    predictions: {},
    exploring: false,
    forgotten: new Set<string>(),
    saturated: false,
  };
  return {
    ...empty,
    nextAttemptSeq: 2,
    active: mint(empty, config, seed),
    completedAttempts: [],
    parked: null,
    awaitingWorkerReset: false,
    importedClaim: null,
    settledElsewhere: false,
  };
}

/**
 * Enough steps to say something: two or more, or a run that a number too large for the computer
 * ended sooner. A start where nothing moves is no exception: the published rule asks for two steps.
 */
export function isSubstantiveRun(snap: CompletedRunSnapshot | null): boolean {
  if (!snap) return false;
  return snap.finalStep >= 2 || snap.end === "failed";
}

/** Predicted, run and correctly explained. The only thing that opens exercises and exploration. */
export function isFullCycle({ completed, explanation }: ExperimentAttempt): boolean {
  return (
    completed !== null &&
    completed.mode === "prediction" &&
    completed.originalPrediction !== null &&
    isSubstantiveRun(completed) &&
    explanation.checked &&
    explanation.selectedId === answerOf(completed)
  );
}

/** The id of the statement that explains a finished run. */
export function answerOf(snap: CompletedRunSnapshot): string {
  return judge({ config: snap.config, path: snap.path, overflow: snap.end === "failed" }).answer;
}

export function canEditPrediction(a: ExperimentAttempt): boolean {
  return !a.carried && (a.phase === "draft" || a.phase === "predicted") && a.observedSteps === 0;
}

export function isPredictionLockedAfterObservation(a: ExperimentAttempt): boolean {
  return a.carried || a.observedSteps > 0 || a.completed !== null;
}

export function canExecuteRun(store: AttemptStore, workerUnavailable: boolean): boolean {
  const a = store.active;
  if (workerUnavailable || a.completed !== null) return false;
  return a.mode === "exploration" || (a.originalPrediction !== null && !a.editingDraft);
}

export function canRevealSolution(store: AttemptStore): boolean {
  return isSubstantiveRun(store.active.completed);
}

export function canUnlockTransfer(store: AttemptStore): boolean {
  return store.completedAttempts.some(isFullCycle);
}

export const canUnlockExploration = canUnlockTransfer;

/** 0 predict, 1 run, 2 observe, 3 explain, 4 transfer. */
export function getActiveStageIndex({ active: a }: AttemptStore): number {
  if (a.mode === "prediction" && (a.originalPrediction === null || a.editingDraft)) return 0;
  if (a.observedSteps === 0 && a.completed === null) return 1;
  if (!isSubstantiveRun(a.completed)) return 2;
  return a.explanation.correct ? 4 : 3;
}

export type AttemptAction =
  | { readonly type: "SAVE_PREDICTION"; readonly submission: PredictionSubmission }
  | { readonly type: "SET_EDITING_DRAFT"; readonly editing: boolean }
  | { readonly type: "MARK_RUN_STARTED" }
  | { readonly type: "WORKER_RESET_CONFIRMED" }
  | { readonly type: "OBSERVE_STEP"; readonly furthest: number; readonly configKey: string }
  | { readonly type: "COMPLETE_RUN"; readonly snapshot: RunResult }
  | { readonly type: "RESET_PLAYBACK" }
  | { readonly type: "REPEAT_RUN" }
  | { readonly type: "OPEN_ATTEMPT"; readonly attemptId: string }
  | { readonly type: "UPDATE_CONFIG"; readonly config: GradientDescentConfig }
  | { readonly type: "UPDATE_SEED"; readonly seed: number }
  | { readonly type: "SET_EXPLORING"; readonly exploring: boolean }
  | { readonly type: "SELECT_EXPLANATION"; readonly choiceId: string }
  | { readonly type: "CHECK_EXPLANATION" }
  | { readonly type: "SET_REFLECTION"; readonly text: string }
  | {
      readonly type: "IMPORT_RECORD";
      readonly config: GradientDescentConfig;
      readonly seed: number;
      readonly claim: ImportedClaim;
    }
  | { readonly type: "RESTORE"; readonly store: AttemptStore }
  | {
      readonly type: "MERGE_LEDGER";
      /** Hypotheses whose result another tab has seen, with the prediction made before it. */
      readonly seen: Readonly<Record<string, PredictionSubmission | null>>;
      readonly forgotten: readonly string[];
      readonly saturated: boolean;
    };

/** Changes the answer to the question of a finished attempt, here and in the list. */
function explain(store: AttemptStore, change: Partial<ExplanationProgress>): AttemptStore {
  const explanation = { ...store.active.explanation, ...change };
  const active: ExperimentAttempt = {
    ...store.active,
    explanation,
    phase: explanation.correct ? "explained" : "completed",
  };
  return {
    ...store,
    active,
    completedAttempts: store.completedAttempts.map((a) =>
      a.attemptId === active.attemptId ? active : a,
    ),
  };
}

export function reduceAttemptStore(store: AttemptStore, action: AttemptAction): AttemptStore {
  const { active } = store;
  const idle = active.originalPrediction === null ? "draft" : "predicted";

  switch (action.type) {
    case "SAVE_PREDICTION": {
      if (!canEditPrediction(active)) return store;
      const { submission } = action;
      return {
        ...store,
        predictions: { ...store.predictions, [active.hypKey]: { submission, seen: false } },
        active: {
          ...active,
          mode: "prediction",
          phase: "predicted",
          originalPrediction: submission,
          runtimePrediction: toRuntimePrediction(submission),
          editingDraft: false,
        },
      };
    }

    case "SET_EDITING_DRAFT": {
      if (active.editingDraft === action.editing || !canEditPrediction(active)) return store;
      return { ...store, active: { ...active, editingDraft: action.editing } };
    }

    case "MARK_RUN_STARTED": {
      if (!canExecuteRun(store, false)) return store;
      return {
        ...store,
        awaitingWorkerReset: false,
        active: { ...active, phase: "running", editingDraft: false },
      };
    }

    case "WORKER_RESET_CONFIRMED":
      return store.awaitingWorkerReset ? { ...store, awaitingWorkerReset: false } : store;

    case "OBSERVE_STEP": {
      const expected = action.configKey === active.configKey && !store.awaitingWorkerReset;
      if (!expected || active.completed || action.furthest <= active.observedSteps) return store;
      if (active.mode === "prediction" && active.originalPrediction === null) return store;
      return { ...seen(store), active: { ...active, ...observed, observedSteps: action.furthest } };
    }

    case "COMPLETE_RUN": {
      const expected = action.snapshot.configKey === active.configKey && !store.awaitingWorkerReset;
      if (!expected || active.completed) return store;
      if (active.mode === "prediction" && active.originalPrediction === null) return store;
      const { attemptId, mode, originalPrediction, runtimePrediction } = active;
      const finished: ExperimentAttempt = {
        ...active,
        ...observed,
        phase: "completed",
        observedSteps: Math.max(active.observedSteps, action.snapshot.finalStep),
        completed: {
          ...action.snapshot,
          attemptId,
          mode,
          originalPrediction,
          runtimePrediction,
        },
      };
      return {
        ...seen(store),
        active: finished,
        completedAttempts: [...store.completedAttempts, finished],
      };
    }

    // A run that did not finish starts again from step 0. A finished one is only looked at again
    // from the start, which is a matter for the page: there is nothing to undo.
    case "RESET_PLAYBACK": {
      if (active.completed) return store;
      const phase = active.observedSteps > 0 ? "observed" : idle;
      return { ...store, awaitingWorkerReset: true, active: { ...active, phase } };
    }

    case "REPEAT_RUN":
      return active.completed ? next(store, active.config, active.seed) : store;

    // Looking at another run changes none of them. An unfinished one starts again at step 0.
    case "OPEN_ATTEMPT": {
      const known = [...store.completedAttempts, ...(store.parked ? [store.parked] : [])];
      const found = known.find((a) => a.attemptId === action.attemptId);
      if (!found || found.attemptId === active.attemptId) return store;
      const parked = active.completed ? store.parked : active;
      const back = found === store.parked;
      return {
        ...store,
        awaitingWorkerReset: true,
        parked: back ? null : parked,
        active: found,
      };
    }

    case "UPDATE_CONFIG": {
      const configKey = configKeyOf(action.config, active.seed);
      if (configKey === active.configKey) return store;
      const untouched = active.observedSteps === 0 && active.completed === null;
      if (untouched && hypothesisKeyOf(action.config) === active.hypKey) {
        const changed = { ...active, config: action.config, configKey, phase: idle } as const;
        return { ...store, active: changed };
      }
      return next(store, action.config, active.seed);
    }

    case "UPDATE_SEED": {
      if (action.seed === active.seed) return store;
      if (active.observedSteps === 0 && active.completed === null) {
        const configKey = configKeyOf(active.config, action.seed);
        const changed = { ...active, seed: action.seed, configKey, phase: idle } as const;
        return { ...store, active: changed };
      }
      return next(store, active.config, action.seed);
    }

    case "SET_EXPLORING": {
      const { exploring } = action;
      if (store.exploring === exploring || (exploring && !canUnlockExploration(store)))
        return store;
      // An attempt that has a prediction, or that has begun, keeps its mode.
      const open =
        active.originalPrediction === null &&
        active.phase === "draft" &&
        active.completed === null &&
        active.observedSteps === 0;
      if (!open) return { ...store, exploring };
      const again = mint({ ...store, exploring }, active.config, active.seed);
      return { ...store, exploring, active: { ...again, attemptId: active.attemptId } };
    }

    // A correct answer is final, so what it opened has a lasting reason.
    case "SELECT_EXPLANATION":
      if (!active.completed || active.explanation.correct) return store;
      return explain(store, { selectedId: action.choiceId, checked: false });

    case "CHECK_EXPLANATION": {
      const { selectedId, correct } = active.explanation;
      if (!active.completed || !selectedId || correct) return store;
      return explain(store, { checked: true, correct: selectedId === answerOf(active.completed) });
    }

    case "SET_REFLECTION":
      return active.completed ? explain(store, { reflection: action.text }) : store;

    // The settings of a file, as if the learner had entered them. The prediction in the file is not
    // the learner's and is not used.
    case "IMPORT_RECORD":
      return next(store, action.config, action.seed, {
        exploring: false,
        importedClaim: action.claim,
      });

    // Saved work must not replace anything done since the page opened.
    case "RESTORE": {
      const fresh = active.phase === "draft" && store.completedAttempts.length === 0;
      return fresh ? action.store : store;
    }

    // What another tab saw is a fact here too. Nothing that this tab saw first is changed.
    case "MERGE_LEDGER": {
      const added = Object.entries(action.seen).filter(([k]) => !store.predictions[k]?.seen);
      const forgotten = action.forgotten.filter((d) => !store.forgotten.has(d));
      const saturated = action.saturated && !store.saturated;
      if (added.length === 0 && forgotten.length === 0 && !saturated) return store;
      const predictions = { ...store.predictions };
      for (const [key, submission] of added) predictions[key] = { submission, seen: true };
      const merged: AttemptStore = {
        ...store,
        predictions,
        forgotten: forgotten.length ? new Set([...store.forgotten, ...forgotten]) : store.forgotten,
        saturated: store.saturated || action.saturated,
      };
      const untouched = !active.carried && active.observedSteps === 0 && active.completed === null;
      if (!untouched || !knownOf(merged, active.hypKey)?.seen || active.phase === "running")
        return merged;
      const again = mint(merged, active.config, active.seed);
      const changed =
        JSON.stringify(again.originalPrediction) !== JSON.stringify(active.originalPrediction) ||
        again.mode !== active.mode;
      return {
        ...merged,
        active: { ...again, attemptId: active.attemptId },
        settledElsewhere: merged.settledElsewhere || changed,
      };
    }
  }
}

const observed = { phase: "observed", editingDraft: false } as const;

/**
 * The result for this hypothesis is known now. What was predicted before, or that nothing was, can
 * not change any more.
 */
function seen(store: AttemptStore): AttemptStore {
  const { hypKey, originalPrediction } = store.active;
  const known = store.predictions[hypKey];
  if (known?.seen) return store;
  const entry = { submission: originalPrediction, seen: true };
  return { ...store, predictions: { ...store.predictions, [hypKey]: entry } };
}

/**
 * Builds the canonical `tf-experiment/1` record directly from the single-source `CompletedRunSnapshot`
 * (guarantees 100% agreement between UI feedback, ComparisonTable, and Export JSON — M1).
 */
export function buildExperimentRecordFromSnapshot(
  snap: CompletedRunSnapshot,
  kernelId: string,
  kernelVersion: string,
  schema: ExperimentRecord["schema"],
  userAgentFamily: ExperimentRecord["environment"]["userAgentFamily"],
): ExperimentRecord {
  return {
    schema,
    lab: kernelId,
    kernelVersion,
    seed: snap.seed,
    config: snap.config as unknown as Record<string, number | string | boolean>,
    dataset: { kind: "none", id: snap.config.surface },
    prediction: snap.runtimePrediction,
    mode: snap.mode,
    result: {
      label: "computed",
      end: snap.end,
      steps: snap.finalStep,
      summary: snap.summary,
    },
    environment: { userAgentFamily },
  };
}
