import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import { Experiment } from "@tensorfoundry/runtime";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import {
  type AttemptAction,
  type AttemptStore,
  answerOf,
  type CompletedRunSnapshot,
  makeResult,
  type RunResult,
  reduceAttemptStore,
  toRuntimePrediction,
} from "../../src/lib/attempt-machine.ts";
import { nextDoc, readDoc, restoreDoc, runsToCompute } from "../../src/lib/lesson-state.ts";

/**
 * A run computed in this process. Only for tests: the page computes in a worker (ADR-0002), and
 * worker-replay.test.ts checks that both give the same result.
 */
export function replay(config: GradientDescentConfig, seed: number): RunResult {
  const run = new Experiment(gradientDescent, config, seed);
  while (run.advance());
  const view = run.view();
  return makeResult({
    config,
    seed,
    end:
      view.status === "completed" || view.status === "limited" || view.status === "failed"
        ? view.status
        : "stopped",
    furthest: view.furthest,
    columns: run.columns,
    rows: run.trace.rows(0, view.furthest),
    summary: view.summary,
  });
}

/** What a save writes, merged into what is stored. */
export const serialize = (store: AttemptStore, stored: string | null = null, now = 1) =>
  nextDoc(stored, store, now);

/** What a load puts back, with every finished run computed in this process. */
export function parse(raw: string | null, locale: "en" | "bn" = "en", tab = "attempt-") {
  const doc = readDoc(raw);
  if (!doc) return null;
  const results = new Map(runsToCompute(doc).map((e) => [e.id, replay(e.config, e.seed)]));
  return restoreDoc(doc, tab, locale, results).store;
}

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
