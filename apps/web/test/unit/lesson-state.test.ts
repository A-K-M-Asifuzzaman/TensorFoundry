import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Rng } from "@tensorfoundry/kernels";
import {
  type AttemptStore,
  answerOf,
  canEditPrediction,
  canExecuteRun,
  canUnlockTransfer,
  createInitialStore,
  getActiveStageIndex,
  hypothesisKeyOf,
  isFullCycle,
  reduceAttemptStore,
} from "../../src/lib/attempt-machine.ts";
import { drawLimit } from "../../src/lib/drawing.ts";
import { migrateV2, RETAIN, readDoc, readLedger } from "../../src/lib/lesson-state.ts";
import {
  act,
  choice,
  cycle,
  DEFAULT,
  parse,
  replay,
  runToEnd,
  serialize,
  unsure,
} from "./helpers.ts";

const fresh = (tab = "attempt-") => createInitialStore(DEFAULT, 42, tab);
const reload = (s: AttemptStore, stored: string | null = null) =>
  parse(serialize(s, stored), "en", s.tab) as AttemptStore;
const saved = (s: AttemptStore) => JSON.parse(serialize(s));
const restore = (value: unknown) => parse(JSON.stringify(value));
const oneStep = () =>
  runToEnd(
    act(createInitialStore({ ...DEFAULT, steps: 1 }, 42), {
      type: "SAVE_PREDICTION",
      submission: unsure,
    }),
  );
/** What another tab saw, as its storage event delivers it here. */
const sync = (s: AttemptStore, stored: string) => {
  const ledger = readLedger(stored, "en");
  return ledger ? reduceAttemptStore(s, ledger) : s;
};

/** The stages of the cycle, each with the store right after it. */
function stages(): Record<string, AttemptStore> {
  const predicted = act(fresh(), { type: "SAVE_PREDICTION", submission: choice("grows") });
  const started = act(predicted, { type: "MARK_RUN_STARTED" });
  const { configKey } = started.active;
  const observed = act(started, { type: "OBSERVE_STEP", furthest: 4, configKey });
  const ran = runToEnd(predicted);
  const wrong = act(
    ran,
    { type: "SELECT_EXPLANATION", choiceId: "y-smooth" },
    { type: "CHECK_EXPLANATION" },
  );
  const explained = cycle(fresh(), choice("grows"));
  const exploring = act(explained, { type: "SET_EXPLORING", exploring: true });
  return { fresh: fresh(), predicted, observed, ran, wrong, explained, exploring };
}

describe("A reload", () => {
  for (const [name, before] of Object.entries(stages())) {
    it(`keeps the stage "${name}", also after five reloads`, () => {
      let after = before;
      for (let i = 0; i < 5; i++) after = reload(after);
      // An interrupted run starts again at step 0, but its prediction stays locked.
      assert.equal(getActiveStageIndex(after), getActiveStageIndex(before));
      assert.equal(canUnlockTransfer(after), canUnlockTransfer(before));
      assert.equal(canEditPrediction(after.active), canEditPrediction(before.active));
      assert.equal(after.exploring, before.exploring);
      assert.equal(after.active.attemptId, before.active.attemptId);
      assert.equal(
        after.active.originalPrediction?.choiceId,
        before.active.originalPrediction?.choiceId,
      );
      const plain = (v: object) =>
        JSON.parse(
          JSON.stringify(v, (k, x) => (k === "summary" && typeof x === "string" ? "" : x)),
        );
      assert.deepEqual(
        plain(after.active.completed ?? {}),
        plain(before.active.completed ?? {}),
        "the run that was computed again differs",
      );
    });
  }

  it("shows again the attempt that was on the screen, not the first one", () => {
    let s = cycle(fresh(), choice("grows"));
    const first = s.active.attemptId;
    s = act(s, { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.03 } });
    s = runToEnd(act(s, { type: "SAVE_PREDICTION", submission: choice("shrinks") }));
    const second = s.active.attemptId;
    assert.equal(reload(s).active.attemptId, second);
    assert.equal(
      reload(act(s, { type: "OPEN_ATTEMPT", attemptId: first })).active.attemptId,
      first,
    );
  });

  it("one step never opens the exercises, not even where nothing moves", () => {
    const still = act(createInitialStore({ ...DEFAULT, x0: 0, y0: 0, steps: 1 }, 42), {
      type: "SAVE_PREDICTION",
      submission: choice("stationary"),
    });
    for (const start of [oneStep(), runToEnd(still)]) {
      const answer = start.active.completed?.config.x0 === 0 ? "still" : "y-flip-shrink";
      let s = act(
        start,
        { type: "SELECT_EXPLANATION", choiceId: answer },
        { type: "CHECK_EXPLANATION" },
      );
      assert.equal(canUnlockTransfer(s), false);
      for (let i = 0; i < 3; i++) {
        s = reload(s);
        assert.equal(s.active.completed?.finalStep, 1);
        assert.equal(canUnlockTransfer(s), false);
      }
    }
  });

  it("keeps the unfinished attempt that was put aside to look at an older run, in both languages", () => {
    let s = runToEnd(act(fresh(), { type: "SAVE_PREDICTION", submission: choice("grows") }));
    const old = s.active.attemptId;
    s = act(
      s,
      { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.03 } },
      { type: "SAVE_PREDICTION", submission: choice("shrinks") },
      { type: "OPEN_ATTEMPT", attemptId: old },
    );
    assert.equal(s.parked?.config.lr, 0.03);
    for (const locale of ["en", "bn"] as const) {
      const back = parse(serialize(s), locale) as AttemptStore;
      assert.equal(back.active.attemptId, old);
      assert.equal(back.parked?.config.lr, 0.03, locale);
      assert.equal(back.parked?.originalPrediction?.choiceId, "shrinks", locale);
      const resumed = act(back, { type: "OPEN_ATTEMPT", attemptId: back.parked?.attemptId ?? "" });
      assert.equal(canExecuteRun(resumed, false), true);
    }
  });

  it("keeps the comparison with a loaded record until the run, and after it", () => {
    const run = runToEnd(act(fresh(), { type: "SAVE_PREDICTION", submission: choice("grows") }));
    const claim = {
      configKey: run.active.configKey,
      summary: { ...(run.active.completed?.summary ?? {}) },
      steps: 2,
      end: "failed",
      dataset: "quadratic",
    };
    const loaded = act(fresh(), {
      type: "IMPORT_RECORD",
      config: DEFAULT,
      seed: 42,
      claim,
    });
    const predicted = act(reload(loaded), { type: "SAVE_PREDICTION", submission: choice("grows") });
    assert.deepEqual(reload(predicted).importedClaim, claim);
    assert.deepEqual(reload(runToEnd(reload(predicted))).importedClaim, claim);
  });

  it("stores no result, no unlock and nothing that was typed", () => {
    const typed = {
      ...unsure,
      unknown: false,
      mode: "type",
      typedText: "my name",
      summary: "my name",
    };
    let s = cycle(fresh(), typed as never);
    s = act(s, { type: "SET_REFLECTION", text: "a private note" });
    const text = serialize(s);
    assert.doesNotMatch(text, /my name|private|loss|unlock|full|correct|0\.68/i);
  });
});

describe("Retention", () => {
  it("keeps the newest runs and the first full cycle, and what was seen of older ones", () => {
    let s = cycle(fresh(), choice("grows"));
    for (let i = 1; i <= RETAIN.runs + 4; i++) {
      s = act(s, { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.01 + i / 1000 } });
      s = runToEnd(act(s, { type: "SAVE_PREDICTION", submission: choice("shrinks") }));
    }
    const back = reload(s);
    assert.equal(back.completedAttempts.length, RETAIN.runs + 1);
    assert.equal(canUnlockTransfer(back), true);
    const old = act(back, { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.011 } });
    assert.equal(canEditPrediction(old.active), false);
    assert.equal(old.active.originalPrediction?.choiceId, "shrinks");
  });

  for (const extra of [-1, 0, 1, 2]) {
    it(`a hypothesis seen ${RETAIN.ledger + extra} hypotheses ago stays locked after a reload`, () => {
      const count = RETAIN.ledger + extra + 1;
      const config = (i: number) => ({ ...DEFAULT, x0: -10 + i / 100, steps: 2 });
      let s = createInitialStore(config(0), 42);
      s = cycle(s, choice("grows"));
      for (let i = 1; i < count; i++) {
        s = act(s, { type: "UPDATE_CONFIG", config: config(i) });
        s = runToEnd(act(s, { type: "SAVE_PREDICTION", submission: choice("grows") }));
      }
      const back = reload(s);
      for (const i of [0, 1, 2, count - 1]) {
        const here = act(back, { type: "UPDATE_CONFIG", config: { ...config(i), steps: 3 } });
        assert.equal(canEditPrediction(here.active), false, `hypothesis ${i}`);
        // Still a prediction where it is kept; exploration where only its digest is left.
        const kept = i === 0 || i >= count - RETAIN.ledger;
        assert.equal(here.active.mode, kept ? "prediction" : "exploration", `hypothesis ${i}`);
      }
      assert.equal(canUnlockTransfer(back), true);
    });
  }

  it("counts every hypothesis as seen once even the digests run full", () => {
    const doc = saved(cycle(fresh(), choice("grows")));
    doc.saturated = true;
    const s = restore(doc) as AttemptStore;
    const other = act(s, { type: "UPDATE_CONFIG", config: { ...DEFAULT, x0: 3 } });
    assert.equal(canEditPrediction(other.active), false);
    assert.equal(other.active.mode, "exploration");
  });
});

describe("Two tabs of one browser", () => {
  const A = "aaaa0001-";
  const B = "bbbb0002-";

  it("a second tab cannot overwrite a prediction or a cycle of the first (R04-03)", () => {
    // Both open on a clean profile. A predicts, runs and explains; then B predicts otherwise.
    let a = cycle(fresh(A), choice("oscillates-shrinks"));
    let b = act(fresh(B), { type: "SAVE_PREDICTION", submission: choice("grows") });
    let stored = serialize(a, null, 10);
    // B hears of A's result before it runs, and takes over A's prediction.
    b = sync(b, stored);
    assert.equal(b.settledElsewhere, true);
    assert.equal(b.active.originalPrediction?.choiceId, "oscillates-shrinks");
    assert.equal(canEditPrediction(b.active), false);
    b = runToEnd(b);
    stored = serialize(b, stored, 20);
    // A reloads: its prediction, its answer and its exercises are all still there.
    a = parse(stored, "en", A) as AttemptStore;
    assert.equal(a.active.originalPrediction?.choiceId, "oscillates-shrinks");
    assert.equal(canUnlockTransfer(a), true);
    assert.ok(a.completedAttempts.some(isFullCycle));
    // And B's record carries the prediction made before the first run, nothing else.
    assert.equal(b.active.completed?.runtimePrediction?.value, "oscillates-shrinks");
  });

  it("a save merges: nothing of the other tab disappears, whatever the order", () => {
    const a = cycle(fresh(A), choice("grows"));
    const b = cycle(
      act(fresh(B), { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.03 } }),
      choice("shrinks"),
    );
    for (const order of [
      [a, b],
      [b, a],
    ] as const) {
      const stored = serialize(order[1], serialize(order[0], null, 1), 2);
      const doc = readDoc(stored);
      assert.ok(doc);
      const ids = new Set(doc.entries.map((e) => e.id));
      for (const s of [a, b]) assert.ok(ids.has(s.active.attemptId));
      for (const tab of [A, B]) {
        const back = parse(stored, "en", tab) as AttemptStore;
        assert.equal(back.completedAttempts.length, 2);
        assert.equal(canUnlockTransfer(back), true);
      }
    }
  });

  it("a prediction cannot be saved, run or exported against a result another tab saw", () => {
    const a = runToEnd(act(fresh(A), { type: "SAVE_PREDICTION", submission: choice("grows") }));
    const stored = serialize(a, null, 1);
    // Before saving: the form is locked as soon as the other tab's result is known.
    const before = sync(fresh(B), stored);
    assert.equal(canEditPrediction(before.active), false);
    assert.equal(act(before, { type: "SAVE_PREDICTION", submission: choice("shrinks") }), before);
    // Before running: a prediction saved in time is replaced by the earlier one, not run as is.
    const saved = act(fresh(B), { type: "SAVE_PREDICTION", submission: choice("shrinks") });
    const gated = sync(saved, stored);
    assert.notEqual(gated.active, saved.active);
    assert.equal(gated.active.originalPrediction?.choiceId, "grows");
    // Before exporting: the only record that this tab can make says "grows".
    assert.equal(runToEnd(gated).active.completed?.runtimePrediction?.value, "grows");
    // Seen without a prediction there: a run here is exploration.
    const explored = runToEnd(act(fresh(A), { type: "SET_EXPLORING", exploring: false }));
    const none = sync(
      act(fresh(B), { type: "SAVE_PREDICTION", submission: choice("shrinks") }),
      serialize(
        act(cycle(explored, choice("grows")), { type: "SET_EXPLORING", exploring: true }),
        null,
        1,
      ),
    );
    assert.equal(none.active.originalPrediction?.choiceId, "grows");
  });

  it("keeps every observed prediction under any order of actions in two tabs (model-based)", () => {
    const rng = new Rng(20261218);
    const settings = [0.07, 0.03, 0.055].map((lr) => ({ ...DEFAULT, lr }));
    const choices = ["grows", "shrinks", "oscillates-shrinks"];
    for (let trial = 0; trial < 40; trial++) {
      let stored: string | null = null;
      const tabs = [fresh(A), fresh(B)];
      const first = new Map<string, string | undefined>(); // what each hypothesis showed with
      let now = 1;
      for (let move = 0; move < 14; move++) {
        const t = Math.floor(rng.uniform() * 2);
        let s = tabs[t] as AttemptStore;
        const kind = Math.floor(rng.uniform() * 5);
        if (kind === 0) {
          const config = settings[Math.floor(rng.uniform() * settings.length)] ?? DEFAULT;
          s = act(s, { type: "UPDATE_CONFIG", config });
        } else if (kind === 1) {
          const id = choices[Math.floor(rng.uniform() * choices.length)] ?? "grows";
          s = act(s, { type: "SAVE_PREDICTION", submission: choice(id) });
        } else if (kind === 2 && canExecuteRun(s, false)) {
          if (stored) s = sync(s, stored); // the check before Run
          if (canExecuteRun(s, false)) {
            const key = hypothesisKeyOf(s.active.config);
            if (!first.has(key)) first.set(key, s.active.originalPrediction?.choiceId);
            s = runToEnd(s);
          }
        } else if (kind === 3 && stored) {
          s = parse(stored, "en", s.tab) ?? s; // a reload
        } else if (stored) {
          s = sync(s, stored); // a storage event
        }
        tabs[t] = s;
        stored = serialize(s, stored, now++);
        // Invariant: every completed run of a hypothesis carries the prediction it was first
        // observed with, in both tabs and in what a reload gives.
        for (const view of [...tabs, parse(stored, "en", A) as AttemptStore]) {
          for (const done of view?.completedAttempts ?? []) {
            const key = done.hypKey;
            if (first.has(key) && done.mode === "prediction") {
              assert.equal(done.originalPrediction?.choiceId, first.get(key), `trial ${trial}`);
            }
          }
        }
      }
    }
  });
});

describe("Saved work that cannot be true", () => {
  const cycleState = () => saved(cycle(fresh(), choice("grows")));

  it("is ignored as a whole when it is broken or from another version", () => {
    const good = cycleState();
    for (const raw of [null, "", "{", "[]", "null", "7", '"x"', `${" ".repeat(600000)}{}`]) {
      assert.equal(parse(raw), null, String(raw).slice(0, 10));
    }
    for (const change of [{ version: 2 }, { version: "3" }, { kernel: "1.0.0" }]) {
      assert.equal(restore({ ...good, ...change }), null, JSON.stringify(change));
    }
    assert.equal(restore({ ...good, entries: {} }), null);
    assert.equal(restore({ completedFullCycle: true, predictions: [{}] }), null);
  });

  it("opens nothing when an entry contradicts the run or the cycle", () => {
    const entry = cycleState().entries[0];
    const top = drawLimit(DEFAULT);
    const broken: Record<string, object> = {
      "a run without a prediction": { prediction: null },
      "more steps than the run has": { seen: 21 },
      "fewer steps than the run has": { seen: 2 },
      "an answer before the run ended": { done: false, seen: 3 },
      "an answer without a run": { done: false, seen: 0 },
      "a false answer": { answer: "y-smooth" },
      "an unknown answer": { answer: "correct" },
      "no answer": { answer: "" },
      "settings outside the ranges": { config: { ...DEFAULT, lr: 5 } },
      "an unknown setting": { config: { ...DEFAULT, extra: 1 } },
      "a missing setting": { config: { surface: "quadratic" } },
      "another surface": { config: { ...DEFAULT, surface: "saddle" } },
      "a seed that is no seed": { seed: -1 },
      "an unknown choice": { prediction: { ...entry.prediction, choiceId: "yes" } },
      "a confidence of 9": { prediction: { ...entry.prediction, confidence: 9 } },
      "a drawing without points": {
        prediction: { ...entry.prediction, mode: "draw", points: [] },
      },
      // R04-08: points that the drawing cannot make.
      "drawn points outside the drawing": {
        prediction: {
          ...entry.prediction,
          mode: "draw",
          points: [
            [-10, -50],
            [1.2, 40],
            [999, 100],
          ],
        },
      },
      "a drawn step between steps": {
        prediction: { ...entry.prediction, mode: "draw", points: [[1.5, 3]] },
      },
      "a drawn loss below 0": {
        prediction: { ...entry.prediction, mode: "draw", points: [[5, -1]] },
      },
      "a drawn loss above the drawing": {
        prediction: { ...entry.prediction, mode: "draw", points: [[5, top + 1]] },
      },
      "two drawn points at one step": {
        prediction: {
          ...entry.prediction,
          mode: "draw",
          points: [
            [5, 1],
            [5, 2],
          ],
        },
      },
      "six drawn points": {
        prediction: {
          ...entry.prediction,
          mode: "draw",
          points: [0, 1, 2, 3, 4, 5].map((x) => [x, 1]),
        },
      },
      "a flag that is a text": { done: "true" },
    };
    for (const [name, change] of Object.entries(broken)) {
      const s = restore({
        ...cycleState(),
        ledger: [],
        entries: [{ ...entry, ...change }],
        views: [{ tab: "attempt", at: 1, current: entry.id, parked: null, exploring: true }],
      });
      assert.equal(s ? canUnlockTransfer(s) : false, false, name);
      assert.equal(s?.exploring ?? false, false, name);
      if (s && s.active.originalPrediction === null)
        assert.equal(canExecuteRun(s, false), false, name);
    }
  });

  it("accepts a drawing that the page can make", () => {
    const entry = cycleState().entries[0];
    const s = restore({
      ...cycleState(),
      ledger: [],
      entries: [
        {
          ...entry,
          prediction: {
            ...entry.prediction,
            mode: "draw",
            choiceId: null,
            points: [
              [0, 25],
              [10, 3],
              [20, 0],
            ],
          },
        },
      ],
    });
    assert.ok(s);
    assert.deepEqual(s.active.originalPrediction?.drawnSeries, [
      { x: 0, y: 25 },
      { x: 10, y: 3 },
      { x: 20, y: 0 },
    ]);
  });

  it("extra claims in the file have no effect", () => {
    const s = restore({
      ...saved(oneStep()),
      completedFullCycle: true,
      unlocked: true,
      ledger: [{ key: 7 }, null, { key: "x".repeat(999), prediction: null, at: 1 }],
    });
    assert.ok(s);
    assert.equal(canUnlockTransfer(s), false);
    assert.equal(s.exploring, false);
  });

  it("a second prediction for a result that was seen is dropped, the first one stays", () => {
    const good = cycleState();
    const [first] = good.entries;
    const second = {
      ...first,
      id: "attempt-9",
      at: first.at + 1,
      carried: true,
      prediction: { ...first.prediction, choiceId: "oscillates-shrinks" },
    };
    const s = restore({ ...good, entries: [first, second] }) as AttemptStore;
    assert.equal(s.completedAttempts.length, 1);
    assert.equal(s.active.originalPrediction?.choiceId, "grows");
  });

  it("does not replace work that was done since the page opened", () => {
    const store = reload(cycle(fresh()));
    const predicted = act(fresh(), { type: "SAVE_PREDICTION", submission: choice("shrinks") });
    assert.equal(act(predicted, { type: "RESTORE", store }), predicted);
    assert.equal(act(fresh(), { type: "RESTORE", store }), store);
  });
});

describe("Version 2", () => {
  it("is moved to version 3 with its prediction, its cycle and the attempt on the screen", () => {
    const grows = {
      mode: "choose",
      confidence: 3,
      unknown: false,
      choiceId: "grows",
      points: null,
    };
    const v2 = {
      version: 2,
      kernel: "1.1.0",
      exploring: false,
      seen: [{ key: hypothesisKeyOf(DEFAULT), prediction: grows }],
      current: 0,
      attempts: [
        {
          config: DEFAULT,
          seed: 42,
          carried: false,
          seen: 20,
          done: true,
          answer: answerOf(replay(DEFAULT, 42) as never),
          prediction: grows,
        },
      ],
    };
    const doc = migrateV2(JSON.stringify(v2), "cccc0003-");
    assert.ok(doc);
    assert.equal(doc.entries.length, 1);
    const s = parse(JSON.stringify(doc), "en", "cccc0003-") as AttemptStore;
    assert.equal(s.active.originalPrediction?.choiceId, "grows");
    assert.equal(canUnlockTransfer(s), true);
    assert.equal(s.active.attemptId, "cccc0003-1");
    assert.equal(migrateV2(JSON.stringify({ ...v2, kernel: "0.9.0" }), "c-"), null);
  });
});
