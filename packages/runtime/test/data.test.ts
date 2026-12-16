import type { Plain } from "@tensorfoundry/kernels";
import { describe, expect, it } from "vitest";
import {
  buffersOf,
  byteSize,
  COMMANDS,
  can,
  deepCopy,
  EMPTY_GATE,
  explore,
  findNonFinite,
  finishRun,
  hypothesis,
  isBusy,
  modeOf,
  needsPrediction,
  type Prediction,
  predict,
  predictionFor,
  STATUSES,
  sameBits,
} from "../src/core";

const DATA = {
  a: [1, -0, null, true, "text"],
  b: { c: new Float64Array([1, 2]), d: new Uint32Array([3]) },
} as const;

describe("plain data", () => {
  it("is copied without sharing anything", () => {
    const copy = deepCopy<Plain>(DATA) as unknown as typeof DATA;
    expect(sameBits(copy, DATA)).toBe(true);
    copy.b.c[0] = 9;
    expect(DATA.b.c[0]).toBe(1);
    expect(sameBits(copy, DATA)).toBe(false);
    expect(buffersOf(copy).length).toBe(2);
  });

  it("copies only the part of a buffer that an array shows", () => {
    const part = new Float64Array([1, 2, 3, 4]).subarray(1, 3);
    expect(buffersOf(deepCopy(part))[0]?.byteLength).toBe(16);
  });

  it("lists a buffer once that several arrays share, so that it can be sent", () => {
    const all = new Float64Array([1, 2, 3]);
    const shared = { a: all, b: all.subarray(1), c: [{ d: new Uint32Array(all.buffer) }] };
    const other = new Float64Array(1);
    const buffers = buffersOf([shared, all, other]);
    expect(buffers).toEqual([all.buffer, other.buffer]);
    const sent = structuredClone(shared, { transfer: buffers });
    expect([sent.b[0], sent.a.buffer === sent.b.buffer, all.length]).toEqual([2, true, 0]);
  });

  it.each([
    [undefined],
    [() => 1],
    [new Map()],
    [new Date(0)],
    [1n],
    [Symbol("x")],
    [new (class {})()],
    [new Float32Array(1)],
  ])("refuses %s", (value) => {
    expect(() => deepCopy({ value } as unknown as Plain)).toThrow(TypeError);
    expect(() => findNonFinite({ value } as unknown as Plain, "state")).toThrow(TypeError);
  });

  it("is compared bit for bit", () => {
    expect(sameBits(0, -0)).toBe(false);
    expect(sameBits(Number.NaN, Number.NaN)).toBe(true);
    expect(sameBits([1, 2], [1, 2, 3])).toBe(false);
    expect(sameBits({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameBits({ a: 1 }, { b: 1 })).toBe(false);
    expect(sameBits(new Float64Array(1), new Uint32Array(1))).toBe(false);
    expect(sameBits([0], new Float64Array(1))).toBe(false);
    expect(sameBits(null, {})).toBe(false);
  });

  it("names the place of a number that is not finite", () => {
    expect(findNonFinite(DATA, "state")).toBe(null);
    expect(findNonFinite({ w: [1, { x: Number.NaN }] }, "state")).toBe("state.w[1].x");
    expect(findNonFinite({ w: new Float64Array([1, 1 / 0]) }, "state")).toBe("state.w[1]");
  });

  it("has a size that grows with its content", () => {
    expect(byteSize(new Float64Array(1000))).toBe(8032);
    expect(byteSize({ ab: "cd" })).toBe(32 + 4 + 4);
  });
});

describe("state machine", () => {
  it("accepts exactly these commands", () => {
    const table = STATUSES.map((s) => `${s}: ${COMMANDS.filter((c) => can(s, c)).join(" ")}`);
    expect(table).toEqual([
      "idle: init",
      "initializing: init reset cancel",
      "ready: init step run seek reset cancel",
      "paused: init step run seek reset cancel",
      "running: init pause seek reset cancel",
      "pausing: init seek reset cancel",
      "seeking: init seek reset cancel",
      "cancelling: init reset",
      "completed: init seek reset",
      "stopped: init seek reset",
      "limited: init seek reset",
      "failed: init seek reset",
      "interrupted: init reset",
      "disposed: ",
    ]);
  });

  it("lets every busy state be left by a new experiment", () => {
    for (const s of STATUSES.filter(isBusy)) expect(can(s, "init")).toBe(true);
  });
});

describe("prediction gate", () => {
  const p: Prediction = { kind: "choice", value: "converges", confidence: 3 };
  const a = hypothesis({ lr: 0.07, surface: "quadratic" });
  const b = hypothesis({ lr: 0.09, surface: "quadratic" });

  it("asks once for a hypothesis", () => {
    expect(hypothesis({ surface: "quadratic", lr: 0.07 })).toBe(a);
    let gate = EMPTY_GATE;
    expect(needsPrediction(gate, a)).toBe(true);
    gate = predict(gate, a, p);
    expect(needsPrediction(gate, a)).toBe(false);
    expect(needsPrediction(gate, b)).toBe(true);
    gate = predict(gate, b, p);
    expect(needsPrediction(gate, a)).toBe(false); // going back does not ask again
  });

  it("never changes a prediction", () => {
    const gate = predict(predict(EMPTY_GATE, a, p), a, { ...p, value: "diverges" });
    expect(predictionFor(gate, a)).toEqual(p);
  });

  it("allows exploring only after a full cycle, and marks it", () => {
    expect(explore(EMPTY_GATE, true).exploring).toBe(false);
    expect(finishRun(EMPTY_GATE, a).cycleDone).toBe(false); // a run without a prediction
    let gate = finishRun(predict(EMPTY_GATE, a, p), a);
    expect(modeOf(gate, a)).toBe("prediction");
    gate = explore(gate, true);
    expect([gate.exploring, needsPrediction(gate, b)]).toEqual([true, false]);
    expect(modeOf(gate, a)).toBe("exploration");
    expect(needsPrediction(explore(gate, false), b)).toBe(true);
  });

  it("is not confused by the name of a built-in property", () => {
    expect(predictionFor(EMPTY_GATE, "constructor")).toBe(null);
  });
});
