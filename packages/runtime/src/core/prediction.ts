/**
 * When a learner is asked for a prediction (document 07): once for each hypothesis, not for each
 * run. The laboratory says which values belong to the hypothesis. Steps, the seed and the same run
 * again do not change it. After one full cycle the learner may explore without predictions.
 */
export type Prediction = {
  readonly kind: "choice";
  readonly value: string;
  /** 1 (a guess) to 5 (certain). */
  readonly confidence: number;
};

export type Gate = {
  /** Hypothesis -> the first prediction for it. A prediction is never changed afterwards. */
  readonly predictions: Readonly<Record<string, Prediction>>;
  /** A predicted run has ended, so exploring is allowed. */
  readonly cycleDone: boolean;
  readonly exploring: boolean;
};

export const EMPTY_GATE: Gate = { predictions: {}, cycleDone: false, exploring: false };

/** The same text for the same values, in whatever order they are given. */
export function hypothesis(values: Readonly<Record<string, number | string>>): string {
  return JSON.stringify(Object.entries(values).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export function predictionFor(gate: Gate, key: string): Prediction | null {
  return Object.hasOwn(gate.predictions, key) ? (gate.predictions[key] ?? null) : null;
}

export function needsPrediction(gate: Gate, key: string): boolean {
  return !gate.exploring && predictionFor(gate, key) === null;
}

/** Does nothing if there already is a prediction for this hypothesis. */
export function predict(gate: Gate, key: string, prediction: Prediction): Gate {
  if (predictionFor(gate, key)) return gate;
  return { ...gate, predictions: { ...gate.predictions, [key]: prediction } };
}

/** Call when a run has ended. */
export function finishRun(gate: Gate, key: string): Gate {
  return predictionFor(gate, key) && !gate.cycleDone ? { ...gate, cycleDone: true } : gate;
}

export function explore(gate: Gate, exploring: boolean): Gate {
  return { ...gate, exploring: exploring && gate.cycleDone };
}

/** How to mark a run. Exploration is not counted as a prediction. */
export function modeOf(gate: Gate, key: string): "prediction" | "exploration" {
  return gate.exploring || !predictionFor(gate, key) ? "exploration" : "prediction";
}
