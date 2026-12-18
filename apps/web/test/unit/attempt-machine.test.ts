import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createStreams, type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import { RECORD_SCHEMA, readRecord, writeRecord } from "@tensorfoundry/runtime";
import {
  type AttemptAction,
  type AttemptStore,
  answerOf,
  buildExperimentRecordFromSnapshot,
  type CompletedRunSnapshot,
  canEditPrediction,
  canExecuteRun,
  canRevealSolution,
  canUnlockExploration,
  canUnlockTransfer,
  createInitialStore,
  getActiveStageIndex,
  hypothesisKeyOf,
  type ImportedClaim,
  toRuntimePrediction,
} from "../../src/lib/attempt-machine.ts";
import { computeMaxDrawnGap } from "../../src/lib/explanation-engine.ts";
import { parseLessonState, replay, serializeLessonState } from "../../src/lib/lesson-state.ts";
import { act, choice, cycle, DEFAULT, finished, runToEnd, unsure } from "./helpers.ts";

const fresh = () => createInitialStore(DEFAULT, 42);
const predict = (id: string) => ({ type: "SAVE_PREDICTION", submission: choice(id) }) as const;
const configure = (change: Partial<GradientDescentConfig>) =>
  ({ type: "UPDATE_CONFIG", config: { ...DEFAULT, ...change } }) as const;
const claim: ImportedClaim = { configKey: "x", summary: { loss: 1 }, steps: 20, end: "completed" };
const record = (snap: CompletedRunSnapshot) =>
  buildExperimentRecordFromSnapshot(
    snap,
    gradientDescent.id,
    gradientDescent.version,
    RECORD_SCHEMA,
    "chromium",
  );

describe("Provenance: what an attempt says about its prediction", () => {
  it("can be changed before the run, and the last version counts", () => {
    let s = act(fresh(), predict("shrinks"), { type: "SET_EDITING_DRAFT", editing: true });
    assert.equal(canExecuteRun(s, false), false);
    s = runToEnd(act(s, predict("grows")));
    assert.equal(s.active.completed?.originalPrediction?.choiceId, "grows");
    assert.equal(s.active.completed?.runtimePrediction?.value, "grows");
  });

  it("cannot be changed after one step, a rewind or the end", () => {
    const start = act(fresh(), predict("shrinks"), { type: "MARK_RUN_STARTED" });
    const { configKey } = start.active;
    const oneStep = act(start, { type: "OBSERVE_STEP", furthest: 1, configKey });
    for (const s of [oneStep, act(oneStep, { type: "RESET_PLAYBACK" }), runToEnd(oneStep)]) {
      assert.equal(canEditPrediction(s.active), false);
      const after = act(s, { type: "SET_EDITING_DRAFT", editing: true }, predict("grows"));
      assert.equal(after, s);
    }
  });

  it("follows the hypothesis: steps, seed and repeating keep it, another rate asks again", () => {
    const s = cycle(fresh(), choice("shrinks"));
    const same: AttemptAction[] = [
      configure({ steps: 21 }),
      { type: "UPDATE_SEED", seed: 7 },
      { type: "REPEAT_RUN" },
      { type: "IMPORT_RECORD", config: DEFAULT, seed: 1, claim },
    ];
    for (const action of same) {
      const next = act(s, action);
      assert.notEqual(next.active.attemptId, s.active.attemptId, action.type);
      assert.equal(next.active.originalPrediction?.choiceId, "shrinks", action.type);
      assert.equal(canEditPrediction(next.active), false, action.type);
      assert.equal(next.active.completed, null, action.type);
      assert.equal(next.completedAttempts[0]?.completed, s.active.completed, action.type);
    }
    const other = act(s, configure({ lr: 0.03 }));
    assert.equal(other.active.originalPrediction, null);
    assert.equal(canExecuteRun(other, false), false);
  });

  it("the exploration switch changes no attempt that has a prediction or a result", () => {
    const s = cycle(fresh(), choice("shrinks"));
    const on = act(s, { type: "SET_EXPLORING", exploring: true });
    assert.equal(on.active, s.active);
    assert.equal(record(on.active.completed as CompletedRunSnapshot).mode, "prediction");
    const explored = runToEnd(act(on, configure({ lr: 0.03 })));
    assert.equal(explored.active.completed?.mode, "exploration");
    const off = act(explored, { type: "SET_EXPLORING", exploring: false });
    assert.equal(off.active, explored.active);
  });

  it("a result that was seen without a prediction can never get one", () => {
    let s = act(cycle(fresh()), { type: "SET_EXPLORING", exploring: true });
    s = runToEnd(act(s, configure({ lr: 0.03 })));
    s = act(s, { type: "SET_EXPLORING", exploring: false }, configure({ lr: 0.03, steps: 30 }));
    assert.equal(s.active.mode, "exploration");
    assert.equal(act(s, predict("shrinks")), s);
    s = act(s, configure({ lr: 0.031 }));
    assert.equal(s.active.mode, "prediction");
  });

  it("the exported record says the same as the attempt and can be read back", () => {
    for (const p of [choice("grows"), unsure]) {
      const snap = cycle(fresh(), p).active.completed as CompletedRunSnapshot;
      const result = readRecord(writeRecord(record(snap)), [gradientDescent]);

      const read = result.record;
      assert.equal(read.mode, "prediction");
      assert.deepEqual(read.prediction, snap.runtimePrediction);
      assert.deepEqual(read.result.summary, snap.summary);
    }
  });
});

describe("The learning cycle", () => {
  it("goes through five stages in order", () => {
    let s = fresh();
    const stages = [getActiveStageIndex(s)];
    s = act(s, predict("grows"));
    stages.push(getActiveStageIndex(s));
    s = act(s, { type: "MARK_RUN_STARTED" });
    s = act(s, { type: "OBSERVE_STEP", furthest: 3, configKey: s.active.configKey });
    stages.push(getActiveStageIndex(s));
    s = runToEnd(s);
    stages.push(getActiveStageIndex(s));
    s = act(
      s,
      { type: "SELECT_EXPLANATION", choiceId: "y-flip-shrink" },
      { type: "CHECK_EXPLANATION" },
    );
    stages.push(getActiveStageIndex(s));
    assert.deepEqual(stages, [0, 1, 2, 3, 4]);
  });

  it("opens the exercises only after a prediction, two steps and the true explanation", () => {
    const explain = (s: AttemptStore, choiceId: string) =>
      act(s, { type: "SELECT_EXPLANATION", choiceId }, { type: "CHECK_EXPLANATION" });
    const ran = cycle(fresh(), unsure, false);
    assert.equal(canUnlockTransfer(ran), false);
    assert.equal(canRevealSolution(ran), true);
    assert.equal(canUnlockTransfer(explain(ran, "y-smooth")), false);
    assert.equal(canUnlockTransfer(explain(ran, "y-flip-shrink")), true);

    const short = cycle(createInitialStore({ ...DEFAULT, steps: 1 }, 42), unsure);
    assert.equal(short.active.explanation.correct, true);
    assert.equal(canUnlockTransfer(short), false);
    assert.equal(canRevealSolution(short), false);
  });

  it("ignores frames and results that belong to another run", () => {
    const s = act(fresh(), predict("grows"), configure({ steps: 30 }), {
      type: "MARK_RUN_STARTED",
    });
    assert.equal(act(s, { type: "COMPLETE_RUN", snapshot: replay(DEFAULT, 42) }), s);
    const old = createInitialStore(DEFAULT, 42).active.configKey;
    assert.equal(act(s, { type: "OBSERVE_STEP", furthest: 20, configKey: old }), s);
  });

  it("looking at an earlier run changes nothing and leads back", () => {
    const s = act(cycle(fresh(), choice("grows")), configure({ lr: 0.03 }), predict("shrinks"));
    const first = s.completedAttempts[0]?.attemptId as string;
    const looking = act(s, { type: "OPEN_ATTEMPT", attemptId: first });
    assert.deepEqual(looking.completedAttempts, s.completedAttempts);
    const back = act(looking, { type: "OPEN_ATTEMPT", attemptId: s.active.attemptId });
    assert.equal(back.active, s.active);
    assert.equal(back.parked, null);
  });
});

/**
 * Random walks against a model that is simpler than the machine. The model only knows which
 * hypothesis was predicted when, and what was finished. It reads nothing from the machine's own
 * rules (canEditPrediction, isFullCycle, ...), so a wrong rule there shows up as a difference.
 */
describe("Random sequences of 18 kinds of actions", () => {
  const RATES = [0.03, 0.04, 0.05, 0.06, 0.07];
  const CHOICES = ["shrinks", "oscillates-shrinks", "cycles", "grows", "stationary"];
  const TRUTH = ["y-smooth", "y-once", "y-flip-shrink", "y-flip-shrink", "y-flip-shrink"];
  const ANSWERS = ["y-smooth", "y-once", "y-flip-shrink"];

  it("never rewrite a result, a prediction or a mode, and open exercises only when earned", () => {
    const { data } = createStreams(20261218);
    const below = (n: number) => Math.floor(data.uniform() * n);
    const reached = new Set<string>();

    for (let walk = 0; walk < 300; walk++) {
      let s = fresh();
      const guesses = new Map<string, string>(); // hypothesis -> last guess before its result
      const known = new Set<string>(); // hypotheses with a result that was seen
      const archive = new Map<string, string>(); // attempt -> the finished run as text
      let earned = false;

      for (let i = 0; i < 100; i++) {
        const { active } = s;
        const { configKey, hypKey, config } = active;
        const pick = below(18);
        const guess = CHOICES[below(5)] as string;
        const lr = RATES[below(5)] as number;
        const steps = [1, 2, 20][below(3)] as number;
        const ids = s.completedAttempts.map((a) => a.attemptId);
        const actions: AttemptAction[][] = [
          [predict(guess)],
          [predict(guess), { type: "MARK_RUN_STARTED" }],
          [{ type: "SET_EDITING_DRAFT", editing: below(2) === 1 }],
          [{ type: "MARK_RUN_STARTED" }],
          [{ type: "WORKER_RESET_CONFIRMED" }],
          [{ type: "OBSERVE_STEP", furthest: 1, configKey }],
          [{ type: "OBSERVE_STEP", furthest: 5, configKey: "another run" }],
          [
            { type: "WORKER_RESET_CONFIRMED" },
            { type: "MARK_RUN_STARTED" },
            { type: "COMPLETE_RUN", snapshot: replay(config, active.seed) },
          ],
          [{ type: "COMPLETE_RUN", snapshot: replay({ ...config, lr: 0.055 }, active.seed) }],
          [{ type: "RESET_PLAYBACK" }],
          [{ type: "REPEAT_RUN" }],
          [{ type: "OPEN_ATTEMPT", attemptId: ids[below(ids.length)] ?? "none" }],
          [configure({ lr, steps })],
          [{ type: "UPDATE_SEED", seed: below(3) }],
          [{ type: "SET_EXPLORING", exploring: below(2) === 1 }],
          [
            { type: "SELECT_EXPLANATION", choiceId: ANSWERS[below(3)] as string },
            { type: "CHECK_EXPLANATION" },
          ],
          [{ type: "IMPORT_RECORD", config: { ...DEFAULT, lr, steps }, seed: 1, claim }],
        ];
        const before = s;
        if (pick === 17) {
          // Reload: everything goes through the storage format.
          s = parseLessonState(serializeLessonState(s), "en") ?? s;
        } else {
          for (const action of actions[pick] as AttemptAction[]) {
            const was = s;
            s = act(s, action);
            if (action.type === "SAVE_PREDICTION" && s !== was) {
              assert.ok(!known.has(hypKey), "a prediction was accepted after its result");
              guesses.set(hypKey, guess);
            }
          }
        }

        // The model: a step that was shown, or a finished run, makes the result known.
        const now = s.active;
        if (now.observedSteps > 0 || now.completed) known.add(now.hypKey);

        for (const a of s.completedAttempts) {
          const run = a.completed as CompletedRunSnapshot;
          const text = JSON.stringify({ ...run, attemptId: "", rows: run.rows.length });
          // A reload numbers the attempts again, so runs are found by their content.
          if (pick !== 17 && before.completedAttempts.some((b) => b.attemptId === a.attemptId)) {
            assert.equal(text, archive.get(a.attemptId), "a finished run changed");
          }
          archive.set(a.attemptId, text);
          const want = guesses.get(hypothesisKeyOf(run.config));
          if (run.mode === "prediction") {
            assert.equal(
              run.originalPrediction?.choiceId,
              want,
              "not the prediction that was made",
            );
          } else {
            assert.equal(run.originalPrediction, null);
          }
          const r = record(run);
          assert.equal(r.mode, run.mode);
          assert.equal(r.prediction?.value ?? null, run.originalPrediction?.choiceId ?? null);
          const truth = TRUTH[RATES.indexOf(run.config.lr)];
          assert.equal(answerOf(run), truth);
          if (run.mode === "prediction" && run.finalStep >= 2 && a.explanation.checked) {
            if (a.explanation.selectedId === truth) earned = true;
          }
        }
        assert.ok(s.completedAttempts.length >= before.completedAttempts.length || pick === 17);
        assert.equal(canUnlockTransfer(s), earned, `walk ${walk}, action ${pick}`);
        assert.equal(canUnlockExploration(s), earned);
        if (!earned) assert.ok(s.completedAttempts.every((a) => a.mode === "prediction"));
        if (canExecuteRun(s, false)) {
          assert.equal(now.completed, null);
          assert.ok(now.originalPrediction !== null || now.mode === "exploration");
        }
        reached.add(`${now.mode} ${now.phase}`);
        if (earned) reached.add("earned");
      }
    }
    // The walks must really go everywhere, or the checks above prove little.
    for (const state of [
      "prediction draft",
      "prediction predicted",
      "prediction running",
      "prediction observed",
      "prediction completed",
      "prediction explained",
      "exploration draft",
      "exploration completed",
      "earned",
    ]) {
      assert.ok(reached.has(state), `never reached: ${state}, only ${[...reached]}`);
    }
  });
});

describe("What a record keeps", () => {
  it("keeps the confidence that was given, from 1 to 5", () => {
    for (const confidence of [1, 2, 3, 4, 5]) {
      assert.equal(toRuntimePrediction({ ...choice("grows"), confidence }).confidence, confidence);
    }
    assert.equal(toRuntimePrediction({ ...choice("grows"), confidence: 0 }).confidence, 1);
    assert.equal(toRuntimePrediction({ ...choice("grows"), confidence: 9 }).confidence, 5);
    assert.equal(toRuntimePrediction({ ...choice("grows"), confidence: 2.6 }).confidence, 3);
  });

  it("ends the loss of a run that overflowed with a gap, never with 0", () => {
    // x is multiplied by 1 - 0.1 (x^2 - 1) = -8.9 in the first step and grows until it overflows.
    const snap = finished({ surface: "two-minima", x0: 10, y0: 1, lr: 0.1, steps: 150 });
    assert.equal(snap.end, "failed");
    const last = snap.fullLossSeries.at(-1);
    assert.deepEqual(last, { x: snap.finalStep + 1, y: null });
    // A point drawn at that step has nothing to be compared with.
    assert.equal(computeMaxDrawnGap([{ x: snap.finalStep + 1, y: 0 }], snap.fullLossSeries), null);
  });
});
