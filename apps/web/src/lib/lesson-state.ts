import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import { Experiment } from "@tensorfoundry/runtime";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import type { DataPoint, Locale } from "@tensorfoundry/ui/format";
import { describePrediction } from "@tensorfoundry/ui/format/prediction";
import { LESSON_COPY } from "../content/gradient-descent-lesson.ts";
import {
  type AttemptStore,
  canUnlockExploration,
  createInitialStore,
  type ExperimentAttempt,
  hypothesisKeyOf,
  isFullCycle,
  makeResult,
  next,
  type RunResult,
  reduceAttemptStore,
} from "./attempt-machine.ts";

/**
 * Keeps the learner's own work across a reload and a change of language, in this browser only.
 *
 * What is stored is what the learner did: settings, the prediction, how many steps were seen and the
 * chosen explanation. No result and no "unlocked" is stored. On loading, each finished run is
 * computed again from its settings and goes through the state machine like the first time, so
 * exercises open only if the stored work earns it. Anything that does not pass is left out.
 *
 * This is not protection against cheating: whoever edits the storage can also store a correct
 * answer. It is protection against a wrong state after an old, broken or incomplete entry.
 *
 * Text that the learner typed is not stored, because it may contain personal data.
 */

const STORAGE_KEY = "tf-lesson/pl-04/2";
/** Version 1 only stored which settings were predicted. That proves nothing, so it is removed. */
const OLD_KEY = "tf_lesson_state_v1";
const LONGEST = 64 * 1024;
const MOST_ATTEMPTS = 8;
/** Older runs are dropped, but not that their result was seen. 200 short entries fit in 64 KB. */
const MOST_SEEN = 200;

/** The run again, from its settings alone: at most 500 short steps, well below a millisecond each. */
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

interface StoredAttempt {
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly prediction: PredictionSubmission | null;
  /** The prediction was made in an earlier attempt whose result was seen. */
  readonly carried: boolean;
  readonly seen: number;
  readonly done: boolean;
  readonly answer: string;
}

type Plain = Readonly<Record<string, unknown>>;
const isObject = (v: unknown): v is Plain =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function readPrediction(v: unknown, locale: Locale): PredictionSubmission | null {
  if (!isObject(v)) return null;
  const { mode, confidence, unknown, choiceId, points } = v;
  if (mode !== "choose" && mode !== "draw" && mode !== "type") return null;
  if (!Number.isInteger(confidence) || Number(confidence) < 1 || Number(confidence) > 5)
    return null;
  const base = { mode, confidence: Number(confidence), unknown: unknown === true } as const;
  const done = (more: Partial<PredictionSubmission>) => {
    const p = { ...base, ...more };
    return { ...p, summary: describePrediction(p, LESSON_COPY[locale].predictionChoices, locale) };
  };
  if (base.unknown || mode === "type") return done({});
  if (mode === "choose") {
    const known = LESSON_COPY[locale].predictionChoices.some((c) => c.id === choiceId);
    return known ? done({ choiceId: String(choiceId) }) : null;
  }
  if (!Array.isArray(points) || points.length === 0 || points.length > 16) return null;
  const drawnSeries: DataPoint[] = [];
  for (const p of points) {
    if (!Array.isArray(p) || p.length !== 2 || !p.every((n) => Number.isFinite(n))) return null;
    drawnSeries.push({ x: p[0], y: p[1] });
  }
  return done({ drawnSeries });
}

function readAttempt(v: unknown, locale: Locale): StoredAttempt | null {
  if (!isObject(v)) return null;
  const { seed, seen, done, answer, carried } = v;
  if (!Number.isInteger(seed) || Number(seed) < 0 || Number(seed) > 0xffffffff) return null;
  if (typeof done !== "boolean" || typeof carried !== "boolean") return null;
  if (typeof answer !== "string" || answer.length > 40) return null;
  let config: GradientDescentConfig;
  try {
    config = gradientDescent.parseConfig(v.config);
  } catch {
    return null;
  }
  if (!Number.isInteger(seen) || Number(seen) < 0 || Number(seen) > config.steps) return null;
  const prediction = readPrediction(v.prediction, locale);
  if (v.prediction !== null && prediction === null) return null;
  return { config, seed: Number(seed), prediction, carried, seen: Number(seen), done, answer };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Does with the state machine what the learner did. What it refuses is left out. */
function redo(store: AttemptStore, a: StoredAttempt): AttemptStore {
  const ran = a.done || a.seen > 0;
  const exploring = a.prediction === null && ran;
  if (exploring && !canUnlockExploration(store)) return store;
  const key = hypothesisKeyOf(a.config);
  const known = store.predictions[key];
  if (a.prediction && known?.seen && !same(known.submission, a.prediction)) return store;
  const entry = { submission: a.prediction, seen: a.carried || known?.seen === true };
  const predictions = a.prediction ? { ...store.predictions, [key]: entry } : store.predictions;
  let s = next(store, a.config, a.seed, { exploring, predictions });
  s = reduceAttemptStore(s, { type: "WORKER_RESET_CONFIRMED" });
  if (!ran) return s;
  s = reduceAttemptStore(s, { type: "MARK_RUN_STARTED" });
  if (!a.done) {
    const { configKey } = s.active;
    return reduceAttemptStore(s, { type: "OBSERVE_STEP", furthest: a.seen, configKey });
  }
  const snapshot = replay(a.config, a.seed);
  if (snapshot.finalStep !== a.seen) return store; // not the run that was stored
  s = reduceAttemptStore(s, { type: "COMPLETE_RUN", snapshot });
  if (a.answer === "") return s;
  s = reduceAttemptStore(s, { type: "SELECT_EXPLANATION", choiceId: a.answer });
  return reduceAttemptStore(s, { type: "CHECK_EXPLANATION" });
}

/** The saved work as a store, or null if there is none that can be used. */
export function parseLessonState(raw: string | null, locale: Locale): AttemptStore | null {
  const work = restoring(raw, locale);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** Stops after each run, so that a page can do something else in between. */
function* restoring(
  raw: string | null,
  locale: Locale,
): Generator<undefined, AttemptStore | null, undefined> {
  if (!raw || raw.length > LONGEST) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== 2) return null;
  if (value.kernel !== gradientDescent.version || !Array.isArray(value.attempts)) return null;

  // These entries can only lock a prediction, never open anything.
  const predictions: Record<string, AttemptStore["predictions"][string]> = {};
  for (const entry of Array.isArray(value.seen) ? value.seen.slice(0, MOST_SEEN) : []) {
    if (!isObject(entry) || typeof entry.key !== "string" || entry.key.length > 200) continue;
    const submission = readPrediction(entry.prediction, locale);
    predictions[entry.key] = { submission, seen: true };
  }

  let store: AttemptStore | null = null;
  let current = "";
  for (const [i, entry] of value.attempts.slice(0, MOST_ATTEMPTS + 3).entries()) {
    const a = readAttempt(entry, locale);
    if (!a) continue;
    yield;
    const before: AttemptStore = store ?? {
      ...createInitialStore(a.config, a.seed),
      predictions,
    };
    const after = redo(before, a);
    if (after === before) continue;
    store = after;
    if (i === value.current) current = after.active.attemptId;
  }
  if (!store) return null;
  let s: AttemptStore = reduceAttemptStore(store, { type: "OPEN_ATTEMPT", attemptId: current });
  // The switch is set last, so it decides only about attempts that are still to come.
  s = { ...s, exploring: value.exploring === true && canUnlockExploration(s) };
  return { ...s, awaitingWorkerReset: s.active.completed === null };
}

const writePrediction = (p: PredictionSubmission | null) =>
  p && {
    mode: p.mode,
    confidence: p.confidence,
    unknown: p.unknown,
    choiceId: p.choiceId ?? null,
    points: p.drawnSeries?.map(({ x, y }) => [x, y]) ?? null,
  };

function write(a: ExperimentAttempt) {
  return {
    config: a.config,
    seed: a.seed,
    carried: a.carried,
    seen: a.completed ? a.completed.finalStep : a.observedSteps,
    done: a.completed !== null,
    answer: a.explanation.checked ? a.explanation.selectedId : "",
    prediction: writePrediction(a.originalPrediction),
  };
}

/** The newest runs, always one full cycle if there is one, and the attempt on the screen. */
export function serializeLessonState(store: AttemptStore): string {
  const { active, completedAttempts } = store;
  const recent = new Set(completedAttempts.slice(-MOST_ATTEMPTS).map((a) => a.attemptId));
  const cycle = completedAttempts.find(isFullCycle)?.attemptId;
  const kept = completedAttempts.filter(
    ({ attemptId: id }) => recent.has(id) || id === cycle || id === active.attemptId,
  );
  if (!active.completed) kept.push(active);
  return JSON.stringify({
    version: 2,
    kernel: gradientDescent.version,
    exploring: store.exploring,
    seen: Object.entries(store.predictions)
      .filter(([, known]) => known.seen)
      .slice(-MOST_SEEN)
      .map(([key, { submission }]) => ({ key, prediction: writePrediction(submission) })),
    current: kept.findIndex((a) => a.attemptId === active.attemptId),
    attempts: kept.map(write),
  });
}

/** Computes one saved run in each task, so that a slow phone stays responsive (QR-03). */
export async function loadLessonState(locale: Locale): Promise<AttemptStore | null> {
  let raw: string | null = null;
  try {
    window.localStorage.removeItem(OLD_KEY);
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage is blocked
  }
  const work = restoring(raw, locale);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    await new Promise((resolve) => setTimeout(resolve));
  }
}

export function saveLessonState(store: AttemptStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeLessonState(store));
  } catch {
    // Storage is blocked or full. The lesson works without it.
  }
}
