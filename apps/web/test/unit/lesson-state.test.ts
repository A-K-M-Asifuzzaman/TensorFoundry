import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type AttemptStore,
  canEditPrediction,
  canExecuteRun,
  canUnlockTransfer,
  createInitialStore,
  getActiveStageIndex,
} from "../../src/lib/attempt-machine.ts";
import { parseLessonState, serializeLessonState } from "../../src/lib/lesson-state.ts";
import { act, choice, cycle, DEFAULT, runToEnd, unsure } from "./helpers.ts";

const fresh = () => createInitialStore(DEFAULT, 42);
const reload = (s: AttemptStore) => parseLessonState(serializeLessonState(s), "en") as AttemptStore;
const saved = (s: AttemptStore) => JSON.parse(serializeLessonState(s));
const restore = (value: unknown) => parseLessonState(JSON.stringify(value), "en");
const oneStep = () =>
  runToEnd(
    act(createInitialStore({ ...DEFAULT, steps: 1 }, 42), {
      type: "SAVE_PREDICTION",
      submission: unsure,
    }),
  );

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
      assert.equal(
        after.active.originalPrediction?.choiceId,
        before.active.originalPrediction?.choiceId,
      );
      const { attemptId: _, ...was } = before.active.completed ?? { attemptId: "" };
      const { attemptId: __, ...is } = after.active.completed ?? { attemptId: "" };
      const plain = (v: object) =>
        JSON.parse(
          JSON.stringify(v, (k, x) => (k === "summary" && typeof x === "string" ? "" : x)),
        );
      assert.deepEqual(plain(is), plain(was), "the run that was computed again differs");
    });
  }

  it("one step never opens the exercises", () => {
    const explained = act(
      oneStep(),
      { type: "SELECT_EXPLANATION", choiceId: "y-flip-shrink" },
      { type: "CHECK_EXPLANATION" },
    );
    let s = explained;
    for (let i = 0; i < 3; i++) {
      s = reload(s);
      assert.equal(s.active.completed?.finalStep, 1);
      assert.equal(canUnlockTransfer(s), false);
    }
  });

  it("keeps what was seen even when the run itself is too old to be kept", () => {
    let s = cycle(fresh(), choice("grows"));
    for (let i = 1; i <= 12; i++) {
      s = act(s, { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.01 + i / 1000 } });
      s = runToEnd(act(s, { type: "SAVE_PREDICTION", submission: choice("shrinks") }));
    }
    const back = reload(s);
    assert.equal(back.completedAttempts.length, 9); // the newest eight and the full cycle
    assert.equal(canUnlockTransfer(back), true);
    const old = act(back, { type: "UPDATE_CONFIG", config: { ...DEFAULT, lr: 0.011 } });
    assert.equal(canEditPrediction(old.active), false);
    assert.equal(old.active.originalPrediction?.choiceId, "shrinks");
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
    const text = serializeLessonState(s);
    assert.doesNotMatch(text, /my name|private|loss|unlock|full|correct|0\.68/i);
  });
});

describe("Saved work that cannot be true", () => {
  const cycleState = () => saved(cycle(fresh(), choice("grows")));

  it("is ignored as a whole when it is broken or from another version", () => {
    const good = cycleState();
    for (const raw of [null, "", "{", "[]", "null", "7", '"x"', `${" ".repeat(70000)}{}`]) {
      assert.equal(parseLessonState(raw, "en"), null, String(raw).slice(0, 10));
    }
    for (const change of [
      { version: 1 },
      { version: 3 },
      { version: "2" },
      { kernel: "1.0.0" },
      { attempts: {} },
      { attempts: [] },
    ]) {
      assert.equal(restore({ ...good, ...change }), null, JSON.stringify(change));
    }
    // The format before this one only said which settings were predicted.
    assert.equal(restore({ completedFullCycle: true, predictions: [{}] }), null);
  });

  it("opens nothing when an entry contradicts the run or the cycle", () => {
    const attempt = cycleState().attempts[0];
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
      "an unknown choice": { prediction: { ...attempt.prediction, choiceId: "yes" } },
      "a confidence of 9": { prediction: { ...attempt.prediction, confidence: 9 } },
      "a drawing without points": {
        prediction: { ...attempt.prediction, mode: "draw", points: [] },
      },
      "a flag that is a text": { done: "true" },
    };
    for (const [name, change] of Object.entries(broken)) {
      const s = restore({
        ...cycleState(),
        attempts: [{ ...attempt, ...change }],
        exploring: true,
      });
      assert.equal(s ? canUnlockTransfer(s) : false, false, name);
      assert.equal(s?.exploring ?? false, false, name);
      if (s && s.active.originalPrediction === null)
        assert.equal(canExecuteRun(s, false), false, name);
    }
  });

  it("extra claims in the file have no effect", () => {
    const s = restore({
      ...saved(oneStep()),
      completedFullCycle: true,
      unlocked: true,
      exploring: true,
      seen: [{ key: 7 }, null, { key: "x".repeat(999), prediction: null }],
    });
    assert.ok(s);
    assert.equal(canUnlockTransfer(s), false);
    assert.equal(s.exploring, false);
  });

  it("a second prediction for a result that was seen is dropped, the first one stays", () => {
    const good = cycleState();
    const [first] = good.attempts;
    const second = {
      ...first,
      carried: true,
      prediction: { ...first.prediction, choiceId: "oscillates-shrinks" },
    };
    const s = restore({ ...good, attempts: [first, second], current: 1 }) as AttemptStore;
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
