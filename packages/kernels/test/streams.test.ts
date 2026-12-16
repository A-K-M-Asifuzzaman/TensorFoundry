import { describe, expect, it } from "vitest";
import fixture from "../../../reference/fixtures/rng-streams.json";
import { createStreams, Rng, restoreStreams, STREAM_NAMES, streamStates } from "../src";

describe("generator state", () => {
  it("is a copy that goes on exactly where it was taken", () => {
    const rng = new Rng(42);
    for (let i = 0; i < 100; i++) rng.u32();
    const state = rng.state();
    const kept = [...state];
    const expected = Array.from({ length: 1000 }, () => rng.u32());
    expect(state).toEqual(kept);
    const copy = Rng.fromState(state);
    (state as unknown as number[])[0] = 0;
    expect(Array.from({ length: 1000 }, () => copy.u32())).toEqual(expected);
  });

  it.each([
    [[0, 0, 0, 0]],
    [[1, 2, 3]],
    [[1, 2, 3, 4, 5]],
    [[1, 2, 3, -1]],
    [[1, 2, 3, 2 ** 32]],
    [[1, 2, 3, 0.5]],
    [[1, 2, 3, Number.NaN]],
    [[1, 2, 3, "4"]],
    [[1, 2, 3, null]],
    [Array(4)], // a hole is not a number
    [null],
    ["1234"],
    [{ length: 4 }],
  ])("refuses %j", (state) => {
    expect(() => Rng.fromState(state)).toThrow(RangeError);
  });
});

describe("streams", () => {
  it.each(Object.entries(fixture.seeds))("seed %s equals the Python reference", (seed, want) => {
    const streams = createStreams(Number(seed));
    for (const name of STREAM_NAMES) {
      const rng = streams[name];
      expect(rng.state()).toEqual(want[name].start);
      expect(want[name].first.map(() => rng.u32())).toEqual(want[name].first);
      for (let i = 0; i < 996; i++) rng.u32();
      expect(rng.state()).toEqual(want[name].after1000);
    }
  });

  it("keeps the published sequence for data", () => {
    expect(createStreams(42).data.state()).toEqual(new Rng(42).state());
  });

  it("does not let one stream influence another", () => {
    const a = createStreams(1);
    const b = createStreams(1);
    for (let i = 0; i < 50; i++) a.data.u32();
    expect(a.init.state()).toEqual(b.init.state());
    expect(a.shuffle.state()).toEqual(b.shuffle.state());
  });

  it("restores all streams", () => {
    const a = createStreams(7);
    for (let i = 0; i < 9; i++) a.shuffle.u32();
    const b = restoreStreams(streamStates(a));
    for (const name of STREAM_NAMES) expect(b[name].u32()).toBe(a[name].u32());
  });

  it("accepts a new stream whose name does not follow the alphabet", () => {
    const names = STREAM_NAMES as unknown as string[]; // the order of creation, not of the alphabet
    const states = streamStates(createStreams(7));
    names.push("batch");
    try {
      expect(() => restoreStreams({ ...states, batch: [1, 2, 3, 4] })).not.toThrow();
      expect(() => restoreStreams(states)).toThrow(RangeError);
    } finally {
      names.pop();
    }
  });

  it.each([
    [null],
    [{}],
    [{ data: [1, 2, 3, 4], init: [1, 2, 3, 4] }],
    [{ data: [1, 2, 3, 4], init: [1, 2, 3, 4], shuffle: [0, 0, 0, 0] }],
    [{ data: [1, 2, 3, 4], init: [1, 2, 3, 4], shuffle: [1, 2, 3, 4], more: [1, 2, 3, 4] }],
  ])("refuses %j", (states) => {
    expect(() => restoreStreams(states)).toThrow(RangeError);
  });

  it("refuses an invalid seed", () => {
    expect(() => createStreams(-1)).toThrow(RangeError);
  });
});
