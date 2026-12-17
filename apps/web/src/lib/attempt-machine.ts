import type { Behaviour, GradientDescentConfig } from "@tensorfoundry/kernels";
import type { ExperimentRecord, Prediction as RuntimePrediction } from "@tensorfoundry/runtime";
import { hypothesis } from "@tensorfoundry/runtime";
import type { DataPoint, PredictionSubmission } from "@tensorfoundry/ui";

/**
 * Pure, single-source-of-truth educational attempt state machine (Workstream A, closes M1/A3, R3, R4, B3).
 *
 * Architectural invariants:
 * 1. Every experiment lifecycle is an explicit `ExperimentAttempt` with a unique monotonic `attemptId`.
 * 2. UI feedback, ComparisonTable, PredictionGate, and Export JSON (`tf-experiment/1`) all read
 *    `originalPrediction`, `runtimePrediction`, and `mode` from the EXACT SAME `ExperimentAttempt`.
 * 3. Pre-observation edits (`observedSteps === 0`) replace the attempt's prediction everywhere.
 * 4. Once ANY computed step is observed (`observedSteps > 0` or `phase === "completed" | "explained"`),
 *    `originalPrediction` is permanently immutable for that attempt. Resetting playback to step 0
 *    NEVER unlocks retroactive editing of the observed attempt.
 * 5. Starting a `New prediction attempt` mints a fresh `attemptId`, clears the visible completed
 *    snapshot immediately, and sets `awaitingWorkerReset = true` so stale terminal snapshots from the
 *    previous worker run can never re-hydrate onto the new attempt.
 * 6. Changing parameters (including `steps`) after observation creates a fresh attempt requiring a
 *    new prediction (unless Free Exploration is active) — never silently unlocking the prior prediction.
 * 7. `completedAttempts` is append-only (keyed by `attemptId`). Running an Exploration attempt on
 *    previously tested settings NEVER overwrites or erases an earlier predicted attempt, and NEVER
 *    re-locks Transfer exercises.
 * 8. `Transfer exercises` and `Free exploration` unlock ONLY after completing a genuine predicted
 *    cycle: a non-exploration predicted run of `>= 2` steps (or stationary/overflow stop) followed by
 *    a CORRECT explanation check.
 */

export type AttemptPhase =
  "draft" | "predicted" | "running" | "observed" | "completed" | "explained";

export interface CompletedRunSnapshot {
  readonly attemptId: string;
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly hypKey: string;
  readonly configKey: string;
  readonly mode: "prediction" | "exploration";
  readonly originalPrediction: PredictionSubmission | null;
  readonly runtimePrediction: RuntimePrediction | null;
  readonly end: ExperimentRecord["result"]["end"];
  readonly finalStep: number;
  readonly finalLoss: number | null;
  readonly finalX: number | null;
  readonly finalY: number | null;
  readonly behaviour: Behaviour;
  readonly near: "minimum" | "saddle" | "none";
  readonly hiddenWarning: boolean;
  readonly summary: Readonly<Record<string, number | string | null>>;
  /** Full immutable loss series from step 0..finalStep so drawn-prediction feedback never shifts with slider (M5). */
  readonly fullLossSeries: readonly DataPoint[];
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
  /** Frozen when execution starts; cannot flip from "prediction" to "exploration" after completion. */
  readonly mode: "prediction" | "exploration";
  readonly originalPrediction: PredictionSubmission | null;
  readonly runtimePrediction: RuntimePrediction | null;
  /** Highest computed step observed in this attempt; once > 0, originalPrediction is locked forever. */
  readonly observedSteps: number;
  /** True while the user is actively editing a pre-observation prediction (locks Run). */
  readonly editingDraft: boolean;
  /** Immutable snapshot populated once when this attempt reaches a genuine computed terminal state. */
  readonly completed: CompletedRunSnapshot | null;
  readonly explanation: ExplanationProgress;
}

export interface ImportedClaim {
  readonly configKey: string;
  readonly steps: number;
  readonly end: string;
  readonly loss: number | null;
  readonly x: number | null;
  readonly y: number | null;
  readonly behaviour: string | null;
}

export interface AttemptStore {
  readonly nextAttemptSeq: number;
  readonly active: ExperimentAttempt;
  /** Append-only log of all genuinely completed attempts (never overwrites prior attempts on same settings — R4). */
  readonly completedAttempts: readonly ExperimentAttempt[];
  /** True once the learner has completed at least one full predicted cycle (Predict -> Run >=2/stationary/overflow -> Correct Explain). */
  readonly completedFullCycle: boolean;
  /** Free exploration toggle (only toggleable once `completedFullCycle === true`). */
  readonly exploring: boolean;
  /** Guards against stale worker `completed` frames after Reset / New attempt / Import until worker reports step 0 idle. */
  readonly awaitingWorkerReset: boolean;
  /** Unverified claim from an imported record (kept hidden until predicted & recomputed). */
  readonly importedClaim: ImportedClaim | null;
}

export function hypothesisKeyOf(cfg: GradientDescentConfig): string {
  return hypothesis({ surface: cfg.surface, x0: cfg.x0, y0: cfg.y0, lr: cfg.lr });
}

export function configKeyOf(cfg: GradientDescentConfig, seed: number): string {
  return `${cfg.surface}|${cfg.x0}|${cfg.y0}|${cfg.lr}|${cfg.steps}|${seed}`;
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

function emptyExplanation(): ExplanationProgress {
  return { selectedId: "", checked: false, correct: false, reflection: "" };
}

function makeAttempt(
  seq: number,
  config: GradientDescentConfig,
  seed: number,
  exploring: boolean,
): ExperimentAttempt {
  return {
    attemptId: `attempt-${seq}`,
    config,
    seed,
    hypKey: hypothesisKeyOf(config),
    configKey: configKeyOf(config, seed),
    phase: "draft",
    mode: exploring ? "exploration" : "prediction",
    originalPrediction: null,
    runtimePrediction: null,
    observedSteps: 0,
    editingDraft: !exploring,
    completed: null,
    explanation: emptyExplanation(),
  };
}

export function createInitialStore(config: GradientDescentConfig, seed: number): AttemptStore {
  return {
    nextAttemptSeq: 2,
    active: makeAttempt(1, config, seed, false),
    completedAttempts: [],
    completedFullCycle: false,
    exploring: false,
    awaitingWorkerReset: false,
    importedClaim: null,
  };
}

/** True if this completed snapshot qualifies as a substantive run for solution & full-cycle gating (B3, R3). */
export function isSubstantiveRun(snap: CompletedRunSnapshot | null): boolean {
  if (!snap) return false;
  return snap.finalStep >= 2 || snap.behaviour === "stationary" || snap.end === "failed";
}

/** True if `Edit prediction` is allowed on the active attempt (strictly BEFORE any computed step is observed — A3/M1). */
export function canEditPrediction(attempt: ExperimentAttempt): boolean {
  return (
    attempt.originalPrediction !== null &&
    attempt.observedSteps === 0 &&
    attempt.completed === null &&
    attempt.phase === "predicted"
  );
}

/** True if the original prediction is permanently locked for the active attempt (after observation). */
export function isPredictionLockedAfterObservation(attempt: ExperimentAttempt): boolean {
  return attempt.observedSteps > 0 || attempt.completed !== null;
}

/** True if Run / Next step are unlocked for the active attempt. */
export function canExecuteRun(store: AttemptStore, workerUnavailable: boolean): boolean {
  if (workerUnavailable) return false;
  const a = store.active;
  if (a.mode === "exploration") return true;
  if (a.editingDraft) return false;
  return a.originalPrediction !== null;
}

/** True if `Show full solution` may be unlocked (requires substantive completed run of active attempt — A2, B3). */
export function canRevealSolution(store: AttemptStore): boolean {
  return isSubstantiveRun(store.active.completed);
}

/** True if Transfer exercises are unlocked (strictly after >= 1 full predicted cycle with CORRECT explanation — R3, R4). */
export function canUnlockTransfer(store: AttemptStore): boolean {
  return store.completedFullCycle;
}

/** True if Free Exploration toggle is available (strictly after >= 1 full predicted cycle — B3, R3). */
export function canUnlockExploration(store: AttemptStore): boolean {
  return store.completedFullCycle;
}

/** Current stage index (0=Predict, 1=Run, 2=Observe, 3=Explain, 4=Transfer) for the 5-stage stepper. */
export function getActiveStageIndex(store: AttemptStore): number {
  const a = store.active;
  if (a.mode === "prediction" && (a.originalPrediction === null || a.editingDraft)) return 0;
  if (!a.completed) return 1;
  if (!a.explanation.checked || !a.explanation.correct) return 3;
  return 4;
}

export type AttemptAction =
  | { readonly type: "SAVE_PREDICTION"; readonly submission: PredictionSubmission }
  | { readonly type: "SET_EDITING_DRAFT"; readonly editing: boolean }
  | { readonly type: "MARK_RUN_STARTED" }
  | { readonly type: "WORKER_RESET_CONFIRMED" }
  | { readonly type: "OBSERVE_STEP"; readonly furthest: number; readonly configKey: string }
  | {
      readonly type: "COMPLETE_RUN";
      readonly snapshot: Omit<
        CompletedRunSnapshot,
        "attemptId" | "mode" | "originalPrediction" | "runtimePrediction"
      >;
    }
  | { readonly type: "RESET_PLAYBACK" }
  | { readonly type: "START_NEW_ATTEMPT" }
  | { readonly type: "UPDATE_CONFIG"; readonly config: GradientDescentConfig }
  | { readonly type: "UPDATE_SEED"; readonly seed: number }
  | { readonly type: "SET_EXPLORING"; readonly exploring: boolean }
  | { readonly type: "SELECT_EXPLANATION"; readonly choiceId: string }
  | { readonly type: "CHECK_EXPLANATION"; readonly isCorrect: boolean }
  | { readonly type: "SET_REFLECTION"; readonly text: string }
  | {
      readonly type: "IMPORT_RECORD";
      readonly config: GradientDescentConfig;
      readonly seed: number;
      readonly claim: ImportedClaim;
    }
  | { readonly type: "RESTORE_CYCLE"; readonly exploring: boolean };

export function reduceAttemptStore(store: AttemptStore, action: AttemptAction): AttemptStore {
  const active = store.active;

  switch (action.type) {
    case "SAVE_PREDICTION": {
      // A3/M1: Never allow overwriting originalPrediction once any step has been observed!
      if (active.observedSteps > 0 || active.completed !== null) {
        return store;
      }
      const nextActive: ExperimentAttempt = {
        ...active,
        mode: "prediction",
        phase: "predicted",
        originalPrediction: action.submission,
        runtimePrediction: toRuntimePrediction(action.submission),
        editingDraft: false,
      };
      return { ...store, active: nextActive };
    }

    case "SET_EDITING_DRAFT": {
      // A3/M1: Cannot enter edit mode after any step is observed
      if (action.editing && (active.observedSteps > 0 || active.completed !== null)) {
        return store;
      }
      if (active.editingDraft === action.editing) return store;
      return {
        ...store,
        active: {
          ...active,
          editingDraft: action.editing,
          phase: action.editing
            ? "draft"
            : active.originalPrediction !== null
              ? "predicted"
              : "draft",
        },
      };
    }

    case "MARK_RUN_STARTED": {
      if (
        active.mode === "prediction" &&
        (active.originalPrediction === null || active.editingDraft)
      ) {
        return store;
      }
      return {
        ...store,
        awaitingWorkerReset: false,
        active: {
          ...active,
          phase: "running",
          editingDraft: false,
        },
      };
    }

    case "WORKER_RESET_CONFIRMED": {
      if (!store.awaitingWorkerReset) return store;
      return { ...store, awaitingWorkerReset: false };
    }

    case "OBSERVE_STEP": {
      if (store.awaitingWorkerReset) return store;
      if (action.configKey !== active.configKey) return store;
      if (action.furthest <= active.observedSteps) return store;
      return {
        ...store,
        active: {
          ...active,
          observedSteps: action.furthest,
          editingDraft: false,
          phase: active.completed ? active.phase : "observed",
        },
      };
    }

    case "COMPLETE_RUN": {
      if (store.awaitingWorkerReset) return store;
      if (action.snapshot.configKey !== active.configKey) return store;
      // Only accept completion if execution was actually permitted (has prediction or exploration mode)
      if (active.mode === "prediction" && active.originalPrediction === null) return store;
      // Record completion ONCE per attempt (never overwrite completed attempt on later state changes!)
      if (active.completed !== null) return store;

      const completed: CompletedRunSnapshot = {
        ...action.snapshot,
        attemptId: active.attemptId,
        mode: active.mode,
        originalPrediction: active.originalPrediction,
        runtimePrediction: active.runtimePrediction,
      };
      const nextActive: ExperimentAttempt = {
        ...active,
        phase: "completed",
        observedSteps: Math.max(active.observedSteps, completed.finalStep),
        editingDraft: false,
        completed,
      };
      const existingIdx = store.completedAttempts.findIndex(
        (a) => a.attemptId === nextActive.attemptId,
      );
      const nextCompletedAttempts =
        existingIdx >= 0
          ? store.completedAttempts.map((a, i) => (i === existingIdx ? nextActive : a))
          : [...store.completedAttempts, nextActive];
      return {
        ...store,
        active: nextActive,
        completedAttempts: nextCompletedAttempts,
      };
    }

    case "RESET_PLAYBACK": {
      // M1 & R4 FIX:
      // - If Free Exploration is enabled and the active attempt already completed, mint a fresh
      //   exploration attempt so running the same settings in Exploration mode NEVER overwrites
      //   the previous predicted attempt in `completedAttempts` (R4).
      // - Otherwise, reset worker playback to step 0 while PRESERVING `observedSteps > 0` and
      //   `originalPrediction` immutability if already observed (NEVER unlocks retroactive Edit — M1).
      if (store.exploring && active.completed !== null) {
        const nextSeq = store.nextAttemptSeq;
        const fresh = makeAttempt(nextSeq, active.config, active.seed, true);
        return {
          ...store,
          nextAttemptSeq: nextSeq + 1,
          awaitingWorkerReset: true,
          active: fresh,
        };
      }
      if (active.observedSteps === 0 && active.completed === null) {
        return { ...store, awaitingWorkerReset: true };
      }
      return {
        ...store,
        awaitingWorkerReset: true,
        active: {
          ...active,
          phase: "observed",
          observedSteps: Math.max(1, active.observedSteps),
          editingDraft: false,
          completed: null,
          explanation: emptyExplanation(),
        },
      };
    }

    case "START_NEW_ATTEMPT": {
      // M1 FIX: Mints a fresh prediction attemptId, turns off Free Exploration for this explicit
      // prediction attempt, clears old result & explanation immediately, and sets awaitingWorkerReset
      // so stale worker frames at step 20 cannot leak into the new attempt.
      const nextSeq = store.nextAttemptSeq;
      const fresh = makeAttempt(nextSeq, active.config, active.seed, false);
      return {
        ...store,
        nextAttemptSeq: nextSeq + 1,
        exploring: false,
        awaitingWorkerReset: true,
        active: fresh,
      };
    }

    case "UPDATE_CONFIG": {
      const same =
        action.config.surface === active.config.surface &&
        action.config.x0 === active.config.x0 &&
        action.config.y0 === active.config.y0 &&
        action.config.lr === active.config.lr &&
        action.config.steps === active.config.steps;
      if (same) return store;

      const nextHyp = hypothesisKeyOf(action.config);
      const nextCfgKey = configKeyOf(action.config, active.seed);

      // If ONLY `steps` changed BEFORE any observation AND user already saved a prediction for this hypothesis,
      // preserve the pre-observation prediction cleanly!
      if (nextHyp === active.hypKey && active.observedSteps === 0 && active.completed === null) {
        return {
          ...store,
          active: {
            ...active,
            config: action.config,
            configKey: nextCfgKey,
          },
        };
      }

      // Otherwise (different hypothesis, OR changing steps AFTER observation — M1 row 2!):
      // mint a fresh attempt so prior observed predictions can NEVER be edited retroactively!
      const nextSeq = store.nextAttemptSeq;
      const fresh = makeAttempt(nextSeq, action.config, active.seed, store.exploring);
      return {
        ...store,
        nextAttemptSeq: nextSeq + 1,
        awaitingWorkerReset: true,
        active: fresh,
      };
    }

    case "UPDATE_SEED": {
      if (action.seed === active.seed) return store;
      const nextCfgKey = configKeyOf(active.config, action.seed);
      // Changing seed alone before observation keeps the saved prediction (ADR / Doc 07 rule)
      if (active.observedSteps === 0 && active.completed === null) {
        return {
          ...store,
          active: {
            ...active,
            seed: action.seed,
            configKey: nextCfgKey,
          },
        };
      }
      // After observation, mint a fresh attempt keeping the same prediction locked if re-running same hypothesis?
      // Better: start a fresh attempt with the new seed so every attempt has one clean (config, seed, prediction).
      const nextSeq = store.nextAttemptSeq;
      const fresh = makeAttempt(nextSeq, active.config, action.seed, store.exploring);
      return {
        ...store,
        nextAttemptSeq: nextSeq + 1,
        awaitingWorkerReset: true,
        active: fresh,
      };
    }

    case "SET_EXPLORING": {
      if (!store.completedFullCycle && action.exploring) return store;
      if (store.exploring === action.exploring) return store;
      // R4 FIX: Toggling Free Exploration NEVER mutates an already completed or observed attempt!
      // If the active attempt has NOT started yet (`observedSteps === 0 && completed === null`), update its mode cleanly;
      // if it already ran/completed, keep it untouched in `completedAttempts` and switch mode for future attempts.
      if (active.observedSteps === 0 && active.completed === null) {
        const nextMode = action.exploring ? "exploration" : "prediction";
        return {
          ...store,
          exploring: action.exploring,
          active: {
            ...active,
            mode: nextMode,
            editingDraft: !action.exploring && active.originalPrediction === null,
          },
        };
      }
      return { ...store, exploring: action.exploring };
    }

    case "SELECT_EXPLANATION": {
      if (!active.completed) return store;
      return {
        ...store,
        active: {
          ...active,
          explanation: {
            ...active.explanation,
            selectedId: action.choiceId,
            checked: false,
            correct: false,
          },
        },
      };
    }

    case "CHECK_EXPLANATION": {
      if (!active.completed || !active.explanation.selectedId) return store;
      const nextExplanation: ExplanationProgress = {
        ...active.explanation,
        checked: true,
        correct: action.isCorrect,
      };
      // R3 & B3 FIX: Full cycle completes ONLY when:
      // 1) mode === "prediction" (not exploration),
      // 2) originalPrediction is genuine (not null, and not a 1-step "I don't know yet"),
      // 3) run is substantive (>= 2 steps or stationary/overflow stop), AND
      // 4) explanation check is CORRECT!
      const qualifiesFullCycle =
        active.mode === "prediction" &&
        active.originalPrediction !== null &&
        isSubstantiveRun(active.completed) &&
        action.isCorrect;

      const nextActive: ExperimentAttempt = {
        ...active,
        phase: action.isCorrect ? "explained" : active.phase,
        explanation: nextExplanation,
      };
      // Also sync the matching entry in completedAttempts
      const nextCompleted = store.completedAttempts.map((a) =>
        a.attemptId === active.attemptId ? nextActive : a,
      );
      return {
        ...store,
        active: nextActive,
        completedAttempts: nextCompleted,
        completedFullCycle: store.completedFullCycle || qualifiesFullCycle,
      };
    }

    case "SET_REFLECTION": {
      if (!active.completed) return store;
      const nextActive: ExperimentAttempt = {
        ...active,
        explanation: {
          ...active.explanation,
          reflection: action.text,
        },
      };
      return {
        ...store,
        active: nextActive,
        completedAttempts: store.completedAttempts.map((a) =>
          a.attemptId === active.attemptId ? nextActive : a,
        ),
      };
    }

    case "IMPORT_RECORD": {
      // M1 row 5 + C3: Mint a fresh prediction attempt for the imported config/seed,
      // clear old active view immediately, keep all prior completed attempts intact,
      // and store the unverified claim (hidden until predicted & recomputed).
      const nextSeq = store.nextAttemptSeq;
      const fresh = makeAttempt(nextSeq, action.config, action.seed, false);
      return {
        ...store,
        nextAttemptSeq: nextSeq + 1,
        exploring: false,
        awaitingWorkerReset: true,
        importedClaim: action.claim,
        active: fresh,
      };
    }

    case "RESTORE_CYCLE": {
      const nextExploring = action.exploring;
      if (active.observedSteps === 0 && active.completed === null) {
        return {
          ...store,
          completedFullCycle: true,
          exploring: nextExploring,
          active: {
            ...active,
            mode: nextExploring ? "exploration" : "prediction",
            editingDraft: !nextExploring && active.originalPrediction === null,
          },
        };
      }
      return {
        ...store,
        completedFullCycle: true,
        exploring: nextExploring,
      };
    }
  }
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
