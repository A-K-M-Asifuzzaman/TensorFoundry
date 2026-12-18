import type { GradientDescentConfig } from "@tensorfoundry/kernels";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import {
  type AttemptAction,
  type AttemptStore,
  answerOf,
  type CompletedRunSnapshot,
  reduceAttemptStore,
  toRuntimePrediction,
} from "../../src/lib/attempt-machine.ts";
import { replay } from "../../src/lib/lesson-state.ts";

export const DEFAULT: GradientDescentConfig = {
  surface: "quadratic",
  x0: 5,
  y0: 1,
  lr: 0.07,
  steps: 20,
};

export const choice = (choiceId: string): PredictionSubmission => ({
  mode: "choose",
  choiceId,
  confidence: 3,
  unknown: false,
  summary: choiceId,
});

export const unsure: PredictionSubmission = {
  mode: "choose",
  confidence: 1,
  unknown: true,
  summary: "I don't know yet",
};

/** A finished run of the real kernel. */
export function finished(
  config: GradientDescentConfig,
  prediction: PredictionSubmission | null = null,
): CompletedRunSnapshot {
  return {
    ...replay(config, 42),
    attemptId: "test",
    mode: prediction ? "prediction" : "exploration",
    originalPrediction: prediction,
    runtimePrediction: prediction && toRuntimePrediction(prediction),
  };
}

export const act = (store: AttemptStore, ...actions: AttemptAction[]): AttemptStore =>
  actions.reduce(reduceAttemptStore, store);

/** Runs the active attempt to its end, the way the page does. */
export function runToEnd(store: AttemptStore): AttemptStore {
  const { config, seed, configKey } = store.active;
  return act(
    store,
    { type: "WORKER_RESET_CONFIRMED" },
    { type: "MARK_RUN_STARTED" },
    { type: "OBSERVE_STEP", furthest: 1, configKey },
    { type: "COMPLETE_RUN", snapshot: replay(config, seed) },
  );
}

/** Predicts, runs and, if asked, explains the run with the true statement. */
export function cycle(store: AttemptStore, prediction = unsure, explain = true): AttemptStore {
  const ran = runToEnd(act(store, { type: "SAVE_PREDICTION", submission: prediction }));
  if (!explain || !ran.active.completed) return ran;
  return act(
    ran,
    { type: "SELECT_EXPLANATION", choiceId: answerOf(ran.active.completed) },
    { type: "CHECK_EXPLANATION" },
  );
}
