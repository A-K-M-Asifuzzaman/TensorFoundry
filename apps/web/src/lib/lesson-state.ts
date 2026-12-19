import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import type { PredictionSubmission } from "@tensorfoundry/ui";
import type { DataPoint, Locale } from "@tensorfoundry/ui/format";
import { describePrediction } from "@tensorfoundry/ui/format/prediction";
import { LESSON_COPY } from "../content/gradient-descent-lesson.ts";
import {
  type AttemptStore,
  canUnlockExploration,
  createInitialStore,
  digestOf,
  type ExperimentAttempt,
  hypothesisKeyOf,
  type ImportedClaim,
  isFullCycle,
  next,
  type RunResult,
  reduceAttemptStore,
} from "./attempt-machine.ts";
import { drawLimit } from "./drawing.ts";

/**
 * Keeps the learner's own work across a reload, a change of language and several tabs, in this
 * browser only.
 *
 * What is stored is what the learner did: settings, the prediction, how many steps were seen, the
 * chosen explanation, and which hypotheses were seen with which prediction. No result and no
 * "unlocked" is stored. On loading, each finished run is computed again from its settings, by the
 * worker (ADR-0002), and goes through the state machine like the first time, so exercises open only
 * if the stored work earns it. Anything that does not pass is left out of the page, not out of the
 * storage, and the page says how much was left out.
 *
 * Several tabs: a save reads what is stored, merges and writes; it never writes a whole snapshot
 * over another tab's work. Each attempt has a durable id that starts with the id of the tab that
 * made it. A finished attempt is never changed, except that its question can be answered until the
 * answer is right. The ledger of seen hypotheses only grows: an entry that is there is never
 * replaced, so the first prediction made before a result was seen stays the prediction.
 *
 * Retention: the newest 12 finished runs, the first full cycle, and the runs that the 6 most recent
 * tabs show or keep aside. The 1,000 most recent seen hypotheses keep their prediction; older ones
 * keep only a digest of their key (up to 20,000), so they stay locked as exploration. Beyond that,
 * every hypothesis without a stored prediction counts as seen.
 *
 * This is not protection against cheating: whoever edits the storage can also store a correct
 * answer. It is protection against a wrong state after an old, broken, concurrent or incomplete
 * entry. Text that the learner typed is not stored, because it may contain personal data.
 */

export const STORAGE_KEY = "tf-lesson/pl-04/3";
/** Version 2 kept one tab's snapshot. It is read once and moved to version 3. */
const V2_KEY = "tf-lesson/pl-04/2";
/** Version 1 only stored which settings were predicted. That proves nothing, so it is removed. */
const OLD_KEY = "tf_lesson_state_v1";
const LONGEST = 512 * 1024;
export const RETAIN = { runs: 12, tabs: 6, ledger: 1000, digest: 20_000 } as const;

/** Computes a run from its settings. On the page this is the worker; tests may compute in-process. */
export type Compute = (config: GradientDescentConfig, seed: number) => Promise<RunResult>;

type StoredPrediction = {
  readonly mode: string;
  readonly confidence: number;
  readonly unknown: boolean;
  readonly choiceId: string | null;
  readonly points: readonly (readonly [number, number])[] | null;
};

interface Entry {
  readonly id: string;
  readonly tab: string;
  readonly at: number;
  readonly config: GradientDescentConfig;
  readonly seed: number;
  readonly prediction: StoredPrediction | null;
  /** The prediction was made in an earlier attempt whose result was seen. */
  readonly carried: boolean;
  readonly seen: number;
  readonly done: boolean;
  readonly answer: string;
  /** The answer was right when it was given. Only for retention: the page checks it again. */
  readonly right: boolean;
}

interface LedgerEntry {
  readonly key: string;
  readonly prediction: StoredPrediction | null;
  readonly at: number;
}

interface View {
  readonly tab: string;
  readonly at: number;
  readonly current: string;
  readonly parked: string | null;
  readonly exploring: boolean;
}

interface Doc {
  readonly version: 3;
  readonly kernel: string;
  readonly ledger: readonly LedgerEntry[];
  readonly digest: readonly string[];
  readonly saturated: boolean;
  readonly entries: readonly Entry[];
  readonly views: readonly View[];
  readonly claim: ImportedClaim | null;
}

type Plain = Readonly<Record<string, unknown>>;
const isObject = (v: unknown): v is Plain =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === "string" && /^[\w-]{1,40}$/.test(v);
const isTime = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;

function readStoredPrediction(v: unknown): StoredPrediction | null | undefined {
  if (v === null) return null;
  if (!isObject(v)) return undefined;
  const { mode, confidence, unknown, choiceId, points } = v;
  if (mode !== "choose" && mode !== "draw" && mode !== "type") return undefined;
  if (!Number.isInteger(confidence) || Number(confidence) < 1 || Number(confidence) > 5) return;
  if (typeof unknown !== "boolean") return undefined;
  if (choiceId !== null && (typeof choiceId !== "string" || choiceId.length > 40)) return undefined;
  if (points !== null && !Array.isArray(points)) return undefined;
  return {
    mode,
    confidence: Number(confidence),
    unknown,
    choiceId: choiceId as string | null,
    points: points as StoredPrediction["points"],
  };
}

/**
 * A stored prediction as the learner made it, or null if it cannot be one. Drawn points follow the
 * contract of the drawing: at most five, at distinct whole steps from 0 to 500, with a loss from 0
 * to the top of the drawing for this start (drawing.ts).
 */
function toSubmission(
  p: StoredPrediction,
  config: Pick<GradientDescentConfig, "surface" | "x0" | "y0">,
  locale: Locale,
): PredictionSubmission | null {
  const base = { mode: p.mode, confidence: p.confidence, unknown: p.unknown } as const;
  const done = (more: Partial<PredictionSubmission>) => {
    const s = { ...base, ...more } as PredictionSubmission;
    return { ...s, summary: describePrediction(s, LESSON_COPY[locale].predictionChoices, locale) };
  };
  if (p.unknown || p.mode === "type") return done({});
  if (p.mode === "choose") {
    const known = LESSON_COPY[locale].predictionChoices.some((c) => c.id === p.choiceId);
    return known ? done({ choiceId: String(p.choiceId) }) : null;
  }
  const points = p.points;
  if (!points || points.length === 0 || points.length > 5) return null;
  const top = drawLimit(config);
  const steps = new Set<number>();
  const drawnSeries: DataPoint[] = [];
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2) return null;
    const [x, y] = point;
    if (!Number.isInteger(x) || x < 0 || x > 500 || steps.has(x)) return null;
    if (typeof y !== "number" || !Number.isFinite(y) || y < 0 || y > top) return null;
    steps.add(x);
    drawnSeries.push({ x, y });
  }
  return done({ drawnSeries });
}

function readEntry(v: unknown): Entry | null {
  if (!isObject(v)) return null;
  const { id, tab, at, seed, seen, done, answer, carried, right } = v;
  if (!isId(id) || !isId(tab) || !isTime(at)) return null;
  if (!Number.isInteger(seed) || Number(seed) < 0 || Number(seed) > 0xffffffff) return null;
  if (typeof done !== "boolean" || typeof carried !== "boolean" || typeof right !== "boolean")
    return null;
  if (typeof answer !== "string" || answer.length > 40) return null;
  let config: GradientDescentConfig;
  try {
    config = gradientDescent.parseConfig(v.config);
  } catch {
    return null;
  }
  if (!Number.isInteger(seen) || Number(seen) < 0 || Number(seen) > config.steps) return null;
  const prediction = readStoredPrediction(v.prediction);
  if (prediction === undefined) return null;
  return {
    id,
    tab,
    at: Number(at),
    config,
    seed: Number(seed),
    prediction,
    carried,
    seen: Number(seen),
    done,
    answer,
    right,
  };
}

function readClaim(v: unknown): ImportedClaim | null {
  if (!isObject(v)) return null;
  const { configKey, steps, end, dataset, summary } = v;
  if (typeof configKey !== "string" || configKey.length > 200) return null;
  if (!Number.isInteger(steps) || typeof end !== "string" || end.length > 20) return null;
  if (typeof dataset !== "string" || dataset.length > 40 || !isObject(summary)) return null;
  const fields = Object.entries(summary);
  if (fields.length > 32) return null;
  for (const [, value] of fields) {
    if (value !== null && typeof value !== "number" && typeof value !== "string") return null;
    if (typeof value === "string" && value.length > 64) return null;
  }
  return {
    configKey,
    steps: Number(steps),
    end,
    dataset,
    summary: summary as ImportedClaim["summary"],
  };
}

/** The stored document, with each broken part left out. Null if it is not version 3 of PL-04. */
export function readDoc(raw: string | null): Doc | null {
  if (!raw || raw.length > LONGEST) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(value) || value.version !== 3 || value.kernel !== gradientDescent.version)
    return null;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const ledger: LedgerEntry[] = [];
  const keys = new Set<string>();
  for (const e of list(value.ledger)) {
    if (!isObject(e) || typeof e.key !== "string" || e.key.length > 200 || !isTime(e.at)) continue;
    const prediction = readStoredPrediction(e.prediction);
    if (prediction === undefined || keys.has(e.key)) continue;
    keys.add(e.key);
    ledger.push({ key: e.key, prediction, at: Number(e.at) });
  }
  const ids = new Set<string>();
  const entries: Entry[] = [];
  for (const e of list(value.entries)) {
    const entry = readEntry(e);
    if (!entry || ids.has(entry.id)) continue;
    ids.add(entry.id);
    entries.push(entry);
  }
  const views: View[] = [];
  for (const v of list(value.views)) {
    if (!isObject(v) || !isId(v.tab) || !isTime(v.at) || !isId(v.current)) continue;
    if (v.parked !== null && !isId(v.parked)) continue;
    if (views.some((w) => w.tab === v.tab)) continue;
    views.push({
      tab: v.tab,
      at: Number(v.at),
      current: v.current,
      parked: v.parked as string | null,
      exploring: v.exploring === true,
    });
  }
  const digest = list(value.digest).filter((d): d is string => /^[0-9a-f]{8}$/.test(String(d)));
  return {
    version: 3,
    kernel: gradientDescent.version,
    ledger,
    digest: [...new Set(digest)],
    saturated: value.saturated === true,
    entries,
    views,
    claim: readClaim(value.claim),
  };
}

const writePrediction = (p: PredictionSubmission | null): StoredPrediction | null =>
  p && {
    mode: p.mode,
    confidence: p.confidence,
    unknown: p.unknown,
    choiceId: p.choiceId ?? null,
    points: p.drawnSeries?.map(({ x, y }) => [x, y as number] as const) ?? null,
  };

/** When each attempt was first written, so that its place among other tabs' attempts stays. */
const stamps = new Map<string, number>();
const stamp = (id: string, now: number) => {
  const known = stamps.get(id);
  if (known !== undefined) return known;
  stamps.set(id, now);
  return now;
};

/** This tab's part of the document: its attempts, its view and what it has seen. */
function docOf(store: AttemptStore, now: number): Doc {
  const tab = store.tab.replace(/-$/, "");
  const all = [
    ...store.completedAttempts,
    ...(store.active.completed ? [] : [store.active]),
    ...(store.parked ? [store.parked] : []),
  ];
  const entries = all.map((a, i): Entry => {
    const owner = /^([\w]+)-\d+$/.exec(a.attemptId)?.[1] ?? tab;
    return {
      id: a.attemptId,
      tab: owner,
      at: stamp(a.attemptId, now + i),
      config: a.config,
      seed: a.seed,
      prediction: writePrediction(a.originalPrediction),
      carried: a.carried,
      seen: a.completed ? a.completed.finalStep : a.observedSteps,
      done: a.completed !== null,
      answer: a.explanation.checked ? a.explanation.selectedId : "",
      right: isFullCycle(a),
    };
  });
  const ledger = Object.entries(store.predictions)
    .filter(([, known]) => known.seen)
    .map(([key, { submission }]) => ({
      key,
      prediction: writePrediction(submission),
      at: stamp(`ledger:${key}`, now),
    }));
  return {
    version: 3,
    kernel: gradientDescent.version,
    ledger,
    digest: [...store.forgotten],
    saturated: store.saturated,
    entries,
    views: [
      {
        tab,
        at: now,
        current: store.active.attemptId,
        parked: store.parked?.attemptId ?? null,
        exploring: store.exploring,
      },
    ],
    claim: store.importedClaim,
  };
}

/**
 * The stored document and this tab's part as one. Nothing stored is replaced, except an entry of
 * this tab that is not finished yet, a view of this tab, and an answer that was not right.
 */
export function mergeDocs(stored: Doc | null, mine: Doc): Doc {
  if (!stored) return retain(mine);
  const ledger = [...stored.ledger];
  const keys = new Set(ledger.map((e) => e.key));
  for (const e of mine.ledger) if (!keys.has(e.key)) ledger.push(e);
  const entries = new Map(stored.entries.map((e) => [e.id, e]));
  for (const e of mine.entries) {
    const old = entries.get(e.id);
    if (!old?.done) entries.set(e.id, e);
    else if (!old.right && e.answer && e.answer !== old.answer)
      entries.set(e.id, { ...old, answer: e.answer, right: e.right });
  }
  const views = new Map(stored.views.map((v) => [v.tab, v]));
  for (const v of mine.views) views.set(v.tab, v);
  return retain({
    ...mine,
    ledger,
    digest: [...new Set([...stored.digest, ...mine.digest])],
    saturated: stored.saturated || mine.saturated,
    entries: [...entries.values()],
    views: [...views.values()],
    claim: mine.claim ?? stored.claim,
  });
}

/** Applies the retention rules of this module. Hypotheses that leave the ledger stay locked. */
function retain(doc: Doc): Doc {
  const views = [...doc.views].sort((a, b) => b.at - a.at).slice(0, RETAIN.tabs);
  const shown = new Set(views.flatMap((v) => [v.current, v.parked ?? ""]));
  const byTime = [...doc.entries].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const done = byTime.filter((e) => e.done);
  const recent = new Set(done.slice(-RETAIN.runs).map((e) => e.id));
  const cycle = done.find((e) => e.right)?.id;
  const entries = byTime.filter((e) => recent.has(e.id) || e.id === cycle || shown.has(e.id));
  const ledger = [...doc.ledger].sort((a, b) => a.at - b.at);
  const dropped = ledger.slice(0, Math.max(0, ledger.length - RETAIN.ledger));
  const digest = [...new Set([...doc.digest, ...dropped.map((e) => digestOf(e.key))])];
  return {
    ...doc,
    ledger: ledger.slice(dropped.length),
    digest: digest.slice(-RETAIN.digest),
    saturated: doc.saturated || digest.length > RETAIN.digest,
    entries,
    views,
  };
}

/** What was left out when the saved work was put back, so that the page can say so. */
export interface RestoreReport {
  /** Entries that contradict the state machine, such as a second prediction for a seen result. */
  readonly refused: number;
  /** Finished runs that could not be computed again, for example because the worker failed. */
  readonly uncomputed: number;
}

/** Does with the state machine what the learner did. What it refuses is left out. */
function redo(
  store: AttemptStore,
  e: Entry,
  locale: Locale,
  result: RunResult | null | undefined,
): AttemptStore | null {
  const prediction = e.prediction && toSubmission(e.prediction, e.config, locale);
  if (e.prediction && !prediction) return null;
  const ran = e.done || e.seen > 0;
  const exploring = prediction === null && ran;
  if (exploring && !canUnlockExploration(store)) return null;
  const key = hypothesisKeyOf(e.config);
  const known = store.predictions[key];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  if (prediction && known?.seen && !same(known.submission, prediction)) return null;
  const entry = { submission: prediction ?? null, seen: e.carried || known?.seen === true };
  const predictions = prediction ? { ...store.predictions, [key]: entry } : store.predictions;
  let s = next(store, e.config, e.seed, { exploring, predictions });
  s = { ...s, active: { ...s.active, attemptId: e.id } };
  s = reduceAttemptStore(s, { type: "WORKER_RESET_CONFIRMED" });
  if (!ran) return s;
  s = reduceAttemptStore(s, { type: "MARK_RUN_STARTED" });
  if (!e.done) {
    const { configKey } = s.active;
    return reduceAttemptStore(s, { type: "OBSERVE_STEP", furthest: e.seen, configKey });
  }
  if (!result || result.finalStep !== e.seen) return null; // not the run that was stored
  s = reduceAttemptStore(s, { type: "COMPLETE_RUN", snapshot: result });
  if (e.answer === "") return s;
  s = reduceAttemptStore(s, { type: "SELECT_EXPLANATION", choiceId: e.answer });
  return reduceAttemptStore(s, { type: "CHECK_EXPLANATION" });
}

/** The finished runs that a document needs computed again before it can be put back. */
export function runsToCompute(doc: Doc): readonly Entry[] {
  return [...doc.entries].filter((e) => e.done).sort((a, b) => a.at - b.at);
}

/**
 * The saved work of a document as a store for this tab. `results` has the run of each finished
 * entry that could be computed, by entry id. Attempts of other tabs keep their ids; the unfinished
 * attempts of another tab are copied under this tab's ids, so the two tabs never share one.
 */
export function restoreDoc(
  doc: Doc,
  tab: string,
  locale: Locale,
  results: ReadonlyMap<string, RunResult>,
): { store: AttemptStore | null; report: RestoreReport } {
  const own = tab.replace(/-$/, "");
  const view =
    doc.views.find((v) => v.tab === own) ?? [...doc.views].sort((a, b) => b.at - a.at)[0];
  const ownView = view?.tab === own;
  const predictions: Record<string, AttemptStore["predictions"][string]> = {};
  for (const e of doc.ledger) {
    const submission = e.prediction && toSubmission(e.prediction, configOfKey(e.key), locale);
    predictions[e.key] = { submission: submission ?? null, seen: true };
  }
  const byTime = [...doc.entries].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const wanted = new Set([view?.current ?? "", view?.parked ?? ""]);
  let seq = 1;
  for (const e of byTime) {
    const n = Number(/^[\w]+-(\d+)$/.exec(e.id)?.[1] ?? 0);
    if (e.tab === own) seq = Math.max(seq, n + 1);
  }
  let store: AttemptStore | null = null;
  let refused = 0;
  let uncomputed = 0;
  const kept = new Map<string, ExperimentAttempt>();
  for (const e of byTime) {
    if (!e.done && !wanted.has(e.id)) continue; // another tab's unfinished work stays with it
    if (e.done && !results.has(e.id)) {
      uncomputed++;
      continue;
    }
    const before: AttemptStore = store ?? {
      ...createInitialStore(e.config, e.seed, tab),
      nextAttemptSeq: seq,
      predictions,
      forgotten: new Set(doc.digest),
      saturated: doc.saturated,
      importedClaim: doc.claim,
    };
    const copy = !e.done && !ownView ? { ...e, id: `${own}-${before.nextAttemptSeq}` } : e;
    const after = redo(before, copy, locale, results.get(e.id));
    if (!after) {
      refused++;
      continue;
    }
    store = { ...after, nextAttemptSeq: Math.max(after.nextAttemptSeq, seq) };
    kept.set(e.id, after.active);
  }
  if (!store) return { store: null, report: { refused, uncomputed } };
  const current = view ? kept.get(view.current) : undefined;
  const parked = view?.parked ? kept.get(view.parked) : undefined;
  const active = current ?? store.active;
  let s: AttemptStore = {
    ...store,
    active,
    parked: parked && !parked.completed && parked !== active ? parked : null,
  };
  // The switch is set last, so it decides only about attempts that are still to come.
  s = { ...s, exploring: view?.exploring === true && canUnlockExploration(s) };
  return {
    store: { ...s, awaitingWorkerReset: s.active.completed === null },
    report: { refused, uncomputed },
  };
}

/** Surface and start of a hypothesis key, enough to check a drawing against its start. */
function configOfKey(key: string): Pick<GradientDescentConfig, "surface" | "x0" | "y0"> {
  try {
    const v = Object.fromEntries(JSON.parse(key) as [string, unknown][]) as Plain;
    const surface = String(v.surface) as GradientDescentConfig["surface"];
    return { surface, x0: Number(v.x0), y0: Number(v.y0) };
  } catch {
    return { surface: "quadratic", x0: Number.NaN, y0: Number.NaN };
  }
}

/** Version 2 as version 3: one tab's attempts, its seen hypotheses and the attempt it showed. */
export function migrateV2(raw: string | null, tab: string): Doc | null {
  if (!raw || raw.length > LONGEST) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(v) || v.version !== 2 || v.kernel !== gradientDescent.version) return null;
  if (!Array.isArray(v.attempts)) return null;
  const own = tab.replace(/-$/, "");
  const entries = v.attempts.map((a, i) =>
    isObject(a) ? { ...a, id: `${own}-${i + 1}`, tab: own, at: i, right: false } : null,
  );
  const current = Number.isInteger(v.current) ? `${own}-${Number(v.current) + 1}` : `${own}-1`;
  const seen = Array.isArray(v.seen) ? v.seen : [];
  return readDoc(
    JSON.stringify({
      version: 3,
      kernel: gradientDescent.version,
      ledger: seen.map((e, i) => (isObject(e) ? { ...e, at: i } : null)),
      digest: [],
      saturated: false,
      entries,
      views: [{ tab: own, at: 0, current, parked: null, exploring: v.exploring === true }],
      claim: null,
    }),
  );
}

/** The saved document of this browser, from version 3 or else from version 2. */
function storedDoc(tab: string): Doc | null {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  return raw ? readDoc(raw) : migrateV2(window.localStorage.getItem(V2_KEY), tab);
}

/**
 * Loads the saved work and computes its finished runs again, one after the other, with `compute`.
 * A run that cannot be computed is left out of the page and kept in the storage.
 */
export async function loadLessonState(
  locale: Locale,
  tab: string,
  compute: Compute,
  cancelled: () => boolean = () => false,
): Promise<{ store: AttemptStore | null; report: RestoreReport } | null> {
  let doc: Doc | null;
  try {
    window.localStorage.removeItem(OLD_KEY);
    doc = storedDoc(tab);
  } catch {
    return null; // storage is blocked
  }
  if (!doc) return null;
  const results = new Map<string, RunResult>();
  for (const e of runsToCompute(doc)) {
    if (cancelled()) return null;
    try {
      results.set(e.id, await compute(e.config, e.seed));
    } catch {
      // Left out: restoreDoc counts it, and the entry stays in the storage.
    }
  }
  return cancelled() ? null : restoreDoc(doc, tab, locale, results);
}

/** What other tabs have seen, for MERGE_LEDGER. Null if nothing can be read. */
export function readLedger(
  raw: string | null,
  locale: Locale,
): Extract<Parameters<typeof reduceAttemptStore>[1], { type: "MERGE_LEDGER" }> | null {
  const doc = readDoc(raw);
  if (!doc) return null;
  const seen: Record<string, PredictionSubmission | null> = {};
  for (const e of doc.ledger) {
    seen[e.key] = e.prediction && toSubmission(e.prediction, configOfKey(e.key), locale);
  }
  return { type: "MERGE_LEDGER", seen, forgotten: doc.digest, saturated: doc.saturated };
}

/** The ledger as it is stored now, read just before an action that depends on it. */
export function currentLedger(locale: Locale): ReturnType<typeof readLedger> {
  try {
    return readLedger(window.localStorage.getItem(STORAGE_KEY), locale);
  } catch {
    return null;
  }
}

/** The document that a save would write, from what is stored and this tab's store. */
export function nextDoc(stored: string | null, store: AttemptStore, now: number): string {
  return JSON.stringify(mergeDocs(readDoc(stored), docOf(store, now)));
}

/** Merges this tab's work into the storage. False if the browser refused to keep it. */
export function saveLessonState(store: AttemptStore): boolean {
  try {
    const text = nextDoc(window.localStorage.getItem(STORAGE_KEY), store, Date.now());
    if (text.length > LONGEST) return false;
    window.localStorage.setItem(STORAGE_KEY, text);
    window.localStorage.removeItem(V2_KEY); // moved to version 3 by the line above
    return true;
  } catch {
    return false; // storage is blocked or full
  }
}
