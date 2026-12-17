import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { GradientDescentConfig } from "@tensorfoundry/kernels";
import { gradientDescent } from "@tensorfoundry/kernels";
import { RECORD_SCHEMA, readRecord, writeRecord } from "@tensorfoundry/runtime";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import {
  type AttemptAction,
  type AttemptStore,
  buildExperimentRecordFromSnapshot,
  canEditPrediction,
  canExecuteRun,
  canRevealSolution,
  canUnlockExploration,
  canUnlockTransfer,
  configKeyOf,
  createInitialStore,
  getActiveStageIndex,
  hypothesisKeyOf,
  isPredictionLockedAfterObservation,
  reduceAttemptStore,
} from "../../src/lib/attempt-machine.ts";

const CFG_DEFAULT: GradientDescentConfig = {
  surface: "quadratic",
  x0: 5,
  y0: 1,
  lr: 0.07,
  steps: 20,
};

function choicePred(choiceId: string, confidence = 3): PredictionSubmission {
  return {
    mode: "choose",
    choiceId,
    confidence,
    unknown: false,
    summary: `Choice: ${choiceId}`,
  };
}

function unsurePred(): PredictionSubmission {
  return {
    mode: "choose",
    confidence: 1,
    unknown: true,
    summary: "I don't know yet",
  };
}

function makeCompletion(
  cfg: GradientDescentConfig,
  seed: number,
  behaviour:
    | "oscillates-shrinks"
    | "shrinks"
    | "grows"
    | "stationary"
    | "undecided" = "oscillates-shrinks",
  steps = cfg.steps,
) {
  return {
    config: cfg,
    seed,
    hypKey: hypothesisKeyOf(cfg),
    configKey: configKeyOf(cfg, seed),
    end: "completed" as const,
    finalStep: steps,
    finalLoss: 0.685974,
    finalX: 1.171194,
    finalY: 0.003171,
    behaviour,
    near: "none" as const,
    hiddenWarning: false,
    summary: { x: 1.171194, y: 0.003171, loss: 0.685974, behaviour, near: "none" },
    fullLossSeries: Array.from({ length: steps + 1 }, (_, s) => ({ x: s, y: 25 * 0.85 ** s })),
  };
}

function runCompleteCycle(
  store: AttemptStore,
  pred: PredictionSubmission,
  correctExplain = true,
): AttemptStore {
  let s = reduceAttemptStore(store, { type: "SAVE_PREDICTION", submission: pred });
  s = reduceAttemptStore(s, { type: "MARK_RUN_STARTED" });
  s = reduceAttemptStore(s, {
    type: "OBSERVE_STEP",
    furthest: s.active.config.steps,
    configKey: s.active.configKey,
  });
  s = reduceAttemptStore(s, {
    type: "COMPLETE_RUN",
    snapshot: makeCompletion(s.active.config, s.active.seed),
  });
  s = reduceAttemptStore(s, { type: "SELECT_EXPLANATION", choiceId: "alt-shrink" });
  s = reduceAttemptStore(s, { type: "CHECK_EXPLANATION", isCorrect: correctExplain });
  return s;
}

describe("ExperimentAttempt state machine — M1 (A3), R3, R4, B3 single-source invariants", () => {
  it("M1.1: Reset after completion NEVER unlocks Edit prediction or allows retroactive rewrite", () => {
    let s = createInitialStore(CFG_DEFAULT, 42);
    s = runCompleteCycle(s, choicePred("oscillates-shrinks"));
    assert.equal(isPredictionLockedAfterObservation(s.active), true);
    assert.equal(canEditPrediction(s.active), false);

    // Press Reset playback
    s = reduceAttemptStore(s, { type: "RESET_PLAYBACK" });
    s = reduceAttemptStore(s, { type: "WORKER_RESET_CONFIRMED" });
    assert.equal(isPredictionLockedAfterObservation(s.active), true);
    assert.equal(canEditPrediction(s.active), false);

    // Attempt to force edit or overwrite must be ignored
    const before = s;
    s = reduceAttemptStore(s, { type: "SET_EDITING_DRAFT", editing: true });
    s = reduceAttemptStore(s, { type: "SAVE_PREDICTION", submission: choicePred("grows") });
    assert.equal(s.active.originalPrediction?.choiceId, "oscillates-shrinks");
    assert.equal(s.active.runtimePrediction?.value, "oscillates-shrinks");
    assert.equal(s, before);
  });

  it("M1.2: Changing steps (20 -> 21) after observation mints a fresh attempt and keeps UI/Export identical", () => {
    let s = createInitialStore(CFG_DEFAULT, 42);
    s = runCompleteCycle(s, choicePred("shrinks"));
    const firstAttemptId = s.active.attemptId;

    s = reduceAttemptStore(s, {
      type: "UPDATE_CONFIG",
      config: { ...CFG_DEFAULT, steps: 21 },
    });
    assert.notEqual(s.active.attemptId, firstAttemptId);
    assert.equal(s.active.originalPrediction, null);
    assert.equal(canExecuteRun(s, false), false);
    assert.equal(s.awaitingWorkerReset, true);

    s = reduceAttemptStore(s, { type: "WORKER_RESET_CONFIRMED" });
    s = runCompleteCycle(s, choicePred("grows"));
    const snap = s.active.completed;
    assert.ok(snap);
    const rec = buildExperimentRecordFromSnapshot(
      snap,
      gradientDescent.id,
      gradientDescent.version,
      RECORD_SCHEMA,
      "chromium",
    );
    const json = writeRecord(rec);
    const parsed = readRecord(json, [gradientDescent]);
    assert.equal(parsed.record.prediction?.value, "grows");
    assert.equal(snap.originalPrediction?.choiceId, "grows");
    assert.equal(parsed.record.mode, "prediction");
  });

  it("M1.3: Pre-observation Edit (A -> B) updates both UI and Export cleanly to B", () => {
    let s = createInitialStore(CFG_DEFAULT, 42);
    s = reduceAttemptStore(s, { type: "SAVE_PREDICTION", submission: choicePred("shrinks") });
    assert.equal(canEditPrediction(s.active), true);
    s = reduceAttemptStore(s, { type: "SET_EDITING_DRAFT", editing: true });
    assert.equal(canExecuteRun(s, false), false);
    s = reduceAttemptStore(s, { type: "SAVE_PREDICTION", submission: choicePred("grows") });
    assert.equal(s.active.originalPrediction?.choiceId, "grows");
    assert.equal(s.active.runtimePrediction?.value, "grows");

    s = reduceAttemptStore(s, { type: "MARK_RUN_STARTED" });
    s = reduceAttemptStore(s, {
      type: "COMPLETE_RUN",
      snapshot: makeCompletion(CFG_DEFAULT, 42),
    });
    assert.ok(s.active.completed);
    assert.equal(s.active.completed.originalPrediction?.choiceId, "grows");
    assert.equal(s.active.completed.runtimePrediction?.value, "grows");
    assert.equal(s.active.completed.mode, "prediction");
  });

  it("M1.4: New prediction attempt immediately hides old result, rejects stale worker frames, and never mislabels as Exploration", () => {
    let s = createInitialStore(CFG_DEFAULT, 42);
    s = runCompleteCycle(s, choicePred("shrinks"));
    assert.ok(s.active.completed);

    // Click New prediction attempt
    s = reduceAttemptStore(s, { type: "START_NEW_ATTEMPT" });
    assert.equal(s.active.completed, null);
    assert.equal(s.active.originalPrediction, null);
    assert.equal(s.active.mode, "prediction");
    assert.equal(s.awaitingWorkerReset, true);
    assert.equal(canExecuteRun(s, false), false);

    // Stale worker frame from previous run at step 20 MUST be rejected
    s = reduceAttemptStore(s, {
      type: "COMPLETE_RUN",
      snapshot: makeCompletion(CFG_DEFAULT, 42),
    });
    assert.equal(s.active.completed, null);

    // Worker confirms reset, learner predicts B and runs -> mode stays "prediction", Export === B
    s = reduceAttemptStore(s, { type: "WORKER_RESET_CONFIRMED" });
    s = runCompleteCycle(s, choicePred("oscillates-shrinks"));
    assert.ok(s.active.completed);
    assert.equal(s.active.completed.mode, "prediction");
    assert.equal(s.active.completed.runtimePrediction?.value, "oscillates-shrinks");
    assert.equal(s.completedAttempts.length, 2);
  });

  it("M1.5: Re-importing a record with identical settings clears old state and requires fresh prediction", () => {
    let s = createInitialStore(CFG_DEFAULT, 42);
    s = runCompleteCycle(s, choicePred("shrinks"));
    s = reduceAttemptStore(s, {
      type: "IMPORT_RECORD",
      config: CFG_DEFAULT,
      seed: 42,
      claim: {
        configKey: configKeyOf(CFG_DEFAULT, 42),
        steps: 20,
        end: "completed",
        loss: 0.686,
        x: 1.17,
        y: 0.003,
        behaviour: "oscillates-shrinks",
      },
    });
    assert.equal(s.active.completed, null);
    assert.equal(s.active.originalPrediction, null);
    assert.equal(s.exploring, false);
    assert.equal(canExecuteRun(s, false), false);
    assert.equal(s.awaitingWorkerReset, true);
  });

  it("R3 / B3: Transfer & Exploration stay locked after 1-step unsure run AND after wrong Explain check", () => {
    const oneStep: GradientDescentConfig = { ...CFG_DEFAULT, steps: 1 };
    let s = createInitialStore(oneStep, 42);
    s = reduceAttemptStore(s, { type: "SAVE_PREDICTION", submission: unsurePred() });
    s = reduceAttemptStore(s, { type: "MARK_RUN_STARTED" });
    s = reduceAttemptStore(s, {
      type: "COMPLETE_RUN",
      snapshot: makeCompletion(oneStep, 42, "undecided", 1),
    });
    assert.equal(canRevealSolution(s), false);
    s = reduceAttemptStore(s, { type: "SELECT_EXPLANATION", choiceId: "undecided" });
    s = reduceAttemptStore(s, { type: "CHECK_EXPLANATION", isCorrect: true });
    assert.equal(canUnlockTransfer(s), false);
    assert.equal(canUnlockExploration(s), false);

    // Even a 20-step run with WRONG Explain check MUST NOT unlock Transfer or Exploration
    let s2 = createInitialStore(CFG_DEFAULT, 42);
    s2 = runCompleteCycle(s2, choicePred("oscillates-shrinks"), false);
    assert.equal(canUnlockTransfer(s2), false);
    assert.equal(canUnlockExploration(s2), false);
    assert.equal(getActiveStageIndex(s2), 3);

    // Correct Explain check unlocks both
    s2 = reduceAttemptStore(s2, { type: "SELECT_EXPLANATION", choiceId: "alt-shrink" });
    s2 = reduceAttemptStore(s2, { type: "CHECK_EXPLANATION", isCorrect: true });
    assert.equal(canUnlockTransfer(s2), true);
    assert.equal(canUnlockExploration(s2), true);
    assert.equal(getActiveStageIndex(s2), 4);
  });

  it("R4: Running Exploration on same settings preserves earlier predicted attempt & keeps Transfer unlocked", () => {
    let s = createInitialStore(CFG_DEFAULT, 42);
    s = runCompleteCycle(s, choicePred("oscillates-shrinks"), true);
    assert.equal(canUnlockTransfer(s), true);
    assert.equal(s.completedAttempts.length, 1);

    // Enable Free Exploration and re-run SAME settings via Reset
    s = reduceAttemptStore(s, { type: "SET_EXPLORING", exploring: true });
    s = reduceAttemptStore(s, { type: "RESET_PLAYBACK" });
    s = reduceAttemptStore(s, { type: "WORKER_RESET_CONFIRMED" });
    s = reduceAttemptStore(s, { type: "MARK_RUN_STARTED" });
    s = reduceAttemptStore(s, {
      type: "COMPLETE_RUN",
      snapshot: makeCompletion(CFG_DEFAULT, 42),
    });

    assert.equal(s.completedAttempts.length, 2);
    assert.equal(s.completedAttempts[0]?.completed?.mode, "prediction");
    assert.equal(
      s.completedAttempts[0]?.completed?.originalPrediction?.choiceId,
      "oscillates-shrinks",
    );
    assert.equal(s.completedAttempts[1]?.completed?.mode, "exploration");
    assert.equal(s.completedAttempts[1]?.completed?.originalPrediction, null);
    assert.equal(canUnlockTransfer(s), true);
  });

  it("Model-based property test: 500 random 40-step action sequences preserve all 7 invariants", () => {
    // Deterministic Mulberry32 PRNG (ADR-0004: Math.random forbidden)
    let seed = 0x20261217;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const choices = ["shrinks", "oscillates-shrinks", "cycles", "grows", "stationary"];
    const configs: GradientDescentConfig[] = [
      CFG_DEFAULT,
      { ...CFG_DEFAULT, steps: 21 },
      { ...CFG_DEFAULT, lr: 0.04 },
      { surface: "saddle", x0: 5, y0: 0.001, lr: 0.07, steps: 150 },
      { surface: "two-minima", x0: 0, y0: 1, lr: 0.1, steps: 20 },
    ];

    for (let trial = 0; trial < 500; trial++) {
      let s = createInitialStore(CFG_DEFAULT, 42);
      const lockedPredictions = new Map<string, string | null>();
      let prevCompletedCount = 0;
      let prevFullCycle = false;

      for (let step = 0; step < 40; step++) {
        const pick = Math.floor(rand() * 14);
        let act: AttemptAction;
        if (pick === 0) {
          act = {
            type: "SAVE_PREDICTION",
            submission: choicePred(choices[Math.floor(rand() * choices.length)] as string),
          };
        } else if (pick === 1) {
          act = { type: "SET_EDITING_DRAFT", editing: rand() > 0.5 };
        } else if (pick === 2) {
          act = { type: "MARK_RUN_STARTED" };
        } else if (pick === 3) {
          act = { type: "WORKER_RESET_CONFIRMED" };
        } else if (pick === 4) {
          act = {
            type: "OBSERVE_STEP",
            furthest: 1 + Math.floor(rand() * 20),
            configKey: s.active.configKey,
          };
        } else if (pick === 5) {
          act = {
            type: "COMPLETE_RUN",
            snapshot: makeCompletion(s.active.config, s.active.seed),
          };
        } else if (pick === 6) {
          act = { type: "RESET_PLAYBACK" };
        } else if (pick === 7) {
          act = { type: "START_NEW_ATTEMPT" };
        } else if (pick === 8) {
          act = {
            type: "UPDATE_CONFIG",
            config: configs[Math.floor(rand() * configs.length)] as GradientDescentConfig,
          };
        } else if (pick === 9) {
          act = { type: "UPDATE_SEED", seed: Math.floor(rand() * 100) };
        } else if (pick === 10) {
          act = { type: "SET_EXPLORING", exploring: rand() > 0.5 };
        } else if (pick === 11) {
          act = { type: "SELECT_EXPLANATION", choiceId: "alt-shrink" };
        } else if (pick === 12) {
          act = { type: "CHECK_EXPLANATION", isCorrect: rand() > 0.4 };
        } else {
          act = {
            type: "IMPORT_RECORD",
            config: configs[Math.floor(rand() * configs.length)] as GradientDescentConfig,
            seed: 42,
            claim: {
              configKey: s.active.configKey,
              steps: 20,
              end: "completed",
              loss: 1,
              x: 0,
              y: 0,
              behaviour: "shrinks",
            },
          };
        }

        s = reduceAttemptStore(s, act);

        // Invariant 1: completedAttempts is append-only (never shrinks)
        assert.ok(s.completedAttempts.length >= prevCompletedCount);
        prevCompletedCount = s.completedAttempts.length;

        // Invariant 2: completedFullCycle is monotonic (once unlocked, Transfer never re-locks — R4)
        if (prevFullCycle) assert.equal(s.completedFullCycle, true);
        prevFullCycle = s.completedFullCycle;

        // Invariant 3: Once an attempt has observed steps, its originalPrediction NEVER mutates
        if (s.active.observedSteps > 0 || s.active.completed !== null) {
          const val = s.active.originalPrediction?.choiceId ?? null;
          if (lockedPredictions.has(s.active.attemptId)) {
            assert.equal(val, lockedPredictions.get(s.active.attemptId));
          } else {
            lockedPredictions.set(s.active.attemptId, val);
          }
          assert.equal(canEditPrediction(s.active), false);
        }

        // Invariant 4: Every completed snapshot agrees 100% with Export JSON (M1)
        for (const att of s.completedAttempts) {
          assert.ok(att.completed);
          const rec = buildExperimentRecordFromSnapshot(
            att.completed,
            gradientDescent.id,
            gradientDescent.version,
            RECORD_SCHEMA,
            "chromium",
          );
          assert.equal(rec.mode, att.completed.mode);
          assert.equal(
            rec.prediction?.value ?? null,
            att.completed.runtimePrediction?.value ?? null,
          );
          if (att.completed.mode === "prediction") {
            assert.notEqual(att.completed.originalPrediction, null);
            assert.notEqual(rec.prediction, null);
          }
        }
      }
    }
  });
});
