import {
  createStreams,
  gradientDescent,
  type Kernel,
  type PlainObject,
  Rng,
  SURFACES,
} from "@tensorfoundry/kernels";
import { describe, expect, it } from "vitest";
import {
  deepCopy,
  Experiment,
  LIMITS,
  type Limits,
  RuntimeFailure,
  type Snapshot,
  sameBits,
  type View,
} from "../src/core";
import { faulty } from "./faulty";
import { walk } from "./walk";

const WALK = { points: 50, noise: 0.5, steps: 100 };

function goTo(e: Experiment, step: number): View {
  e.rewind(step);
  while (e.step < step && e.advance());
  expect(e.step).toBe(step);
  return e.view();
}

/** Everything that decides the future of a run: the state and every random stream. */
const essence = (v: View) => ({ step: v.step, state: v.state, streams: v.streams });

/** The first run, with the state and streams of each step. */
function record(e: Experiment, last: number): View[] {
  const all = [e.view()];
  while (e.step < last && e.advance()) all.push(e.view());
  expect(all.length).toBe(last + 1);
  return all;
}

function expectSame(got: View, want: View | undefined): void {
  if (!want || !sameBits(essence(got), essence(want))) expect.fail(`step ${got.step} differs`);
}

describe("replay of a stochastic kernel", () => {
  // The snapshot limits put exact hits, near misses and long replays into the test.
  it.each([1000, 12, 3, 1])("is bit-identical with at most %d snapshots", (snapshots) => {
    const e = new Experiment(walk, WALK, 42, { ...LIMITS, snapshots });
    const first = record(e, 100);
    expect(e.status).toBe("completed");

    expectSame(goTo(e, 20), first[20]);
    for (let step = 21; step <= 100; step++) {
      expect(e.advance()).toBe(true);
      expectSame(e.view(), first[step]);
    }
    expect(e.status).toBe("completed");

    const random = new Rng(7);
    const targets = Array.from({ length: 100 }, () => Math.floor(random.uniform() * 101));
    const { spacing } = e.trace;
    const checkpoints = Array.from({ length: 101 }, (_, i) => i).filter((i) => i % spacing === 0);
    for (const target of [...targets, 0, ...checkpoints, 100, 0]) {
      expectSame(goTo(e, target), first[target]);
      // Going on after the seek must also be identical, not only the sought state.
      for (let step = target + 1; step <= Math.min(target + 3, 100); step++) {
        e.advance();
        expectSame(e.view(), first[step]);
      }
    }
  });

  it("fails the same test if the random streams are not restored", () => {
    const e = new Experiment(walk, WALK, 42);
    const first = record(e, 100);
    const { trace } = e;
    const nearest = trace.nearest.bind(trace);
    // What a snapshot without `rngStates` would do: the generators go on from where they are.
    trace.nearest = (step) => {
      const found = nearest(step);
      return found && { ...found, rngStates: e.view().streams };
    };
    const back = goTo(e, 20);
    expect(sameBits(back.state, first[20]?.state ?? null)).toBe(true); // looks right ...
    expect(e.advance()).toBe(false); // ... and goes wrong, which the engine notices
    expect(e.view().error?.code).toBe("not-reproducible");
  });

  it("fails the same test if the cached normal value is not part of the state", () => {
    const { step } = walk;
    let hidden: number | null = null;
    const broken: typeof walk = {
      ...walk,
      step(state, config, streams) {
        const next = step({ ...state, spare: hidden }, config, streams);
        hidden = next.state.spare;
        return { ...next, state: { ...next.state, spare: null } };
      },
    };
    const e = new Experiment(broken, WALK, 42);
    record(e, 21);
    e.rewind(10);
    e.advance();
    expect(e.view().error?.code).toBe("not-reproducible");
  });

  it("gives another run for another seed, and the same run for the same seed", () => {
    const end = (seed: number) => record(new Experiment(walk, WALK, seed), 100)[100]?.state ?? null;
    expect(sameBits(end(1), end(1))).toBe(true);
    expect(sameBits(end(1), end(2))).toBe(false);
  });
});

describe("snapshots", () => {
  const changes: [string, (s: Snapshot) => unknown][] = [
    ["another schema", (s) => ({ ...s, snapshotSchema: "tf-snapshot/2" })],
    ["another kernel version", (s) => ({ ...s, kernel: { ...s.kernel, version: "0.9.0" } })],
    ["another kernel", (s) => ({ ...s, kernel: { ...s.kernel, id: "PL-04" } })],
    ["another configuration", (s) => ({ ...s, config: { ...s.config, noise: 0.6 } })],
    ["another seed", (s) => ({ ...s, seed: 43 })],
    ["streams of zeros", (s) => ({ ...s, rngStates: { ...s.rngStates, data: [0, 0, 0, 0] } })],
    ["a missing stream", (s) => ({ ...s, rngStates: { data: s.rngStates.data } })],
    ["no streams", ({ rngStates: _, ...s }) => s],
    ["a value that is not finite", (s) => ({ ...s, state: { ...s.state, estimate: Number.NaN } })],
    ["no state", ({ state: _, ...s }) => s],
    ["a step that was never reached", (s) => ({ ...s, step: 1000 })],
    ["a broken step", (s) => ({ ...s, step: 0.5 })],
  ];
  it.each(changes)("with %s are thrown away and the run is computed again", (_, change) => {
    const e = new Experiment(walk, WALK, 42);
    const first = record(e, 100);
    const { trace } = e;
    const nearest = trace.nearest.bind(trace);
    trace.nearest = (step) => {
      const found = nearest(step);
      return found && (change(found) as Snapshot);
    };
    e.rewind(20);
    expect(e.step).toBe(0);
    expect(trace.count).toBe(1);
    trace.nearest = nearest;
    expectSame(goTo(e, 20), first[20]);
    expectSame(goTo(e, 100), first[100]);
  });

  it("share nothing with what the outside gets", () => {
    const e = new Experiment(walk, WALK, 42);
    const first = record(e, 100);
    const kept = deepCopy(first[20]?.state as PlainObject);
    const events = structuredClone(first[20]?.events);
    expect(events?.length).toBe(1);
    const view = goTo(e, 20);
    (view.state.data as Float64Array).fill(99);
    (view.streams.data as unknown as number[])[0] = 99;
    (e.trace.rows(0, 100) as Float64Array).fill(99);
    (view.events[0]?.values as Record<string, number>).index = -77777;
    (view.summary as Record<string, number>).estimate = 99;
    expect(e.view().events).toEqual(events); // now
    expect(goTo(e, 20).events).toEqual(events);
    goTo(e, 0);
    expect(goTo(e, 20).events).toEqual(events); // and from the snapshot
    expect(sameBits(goTo(e, 20).state, kept)).toBe(true);
    expect(goTo(e, 100).error).toBe(null);
  });

  it("share nothing with events that the kernel still holds", () => {
    const values = { index: 1 };
    const reuses = {
      ...faulty,
      step: (...args: Parameters<typeof faulty.step>) => {
        const next = faulty.step(...args);
        values.index = next.state.step;
        return { ...next, events: [{ term: "t", line: "l", values }] };
      },
    };
    const e = new Experiment(reuses, { steps: 10 }, 1);
    while (e.advance());
    expect(goTo(e, 4).events[0]?.values.index).toBe(4);
  });

  it("leave the metrics within the budget, also when only step 0 is kept", () => {
    for (const traceBytes of [1024, 2000, 5000]) {
      const e = new Experiment(faulty, {}, 1, { ...LIMITS, traceBytes, snapshots: 1 });
      do expect(e.trace.bytes).toBeLessThanOrEqual(traceBytes);
      while (e.advance());
      const end = e.view();
      expect(end).toMatchObject({
        status: "failed",
        step: end.furthest,
        state: { step: end.furthest },
        error: { code: "over-limit", step: end.furthest + 1 },
      });
      // Nearly all of the budget was used, and the run can still be looked at.
      expect(e.trace.bytes + 16).toBeGreaterThan(traceBytes - 8);
      expect(goTo(e, 3).state.step).toBe(3);
      expect(goTo(e, end.furthest).state).toEqual(end.state);
    }
  });

  it("stay within the budget, however long the run and however small the budget", () => {
    for (const traceBytes of [30_000, 60_000, 1_000_000]) {
      const limits: Limits = { ...LIMITS, traceBytes, steps: 1000 };
      const e = new Experiment(walk, { ...WALK, steps: 1000 }, 1, limits);
      let most = e.trace.bytes;
      while (e.advance()) most = Math.max(most, e.trace.bytes);
      expect(e.step).toBe(1000);
      expect(most).toBeLessThanOrEqual(traceBytes);
      expect(e.trace.nearest(0)?.step).toBe(0);
      const end = e.view();
      expectSame(goTo(e, 999 - (traceBytes % 7)), goTo(e, 999 - (traceBytes % 7)));
      expectSame(goTo(e, 1000), end);
    }
  });

  it("never number more than the limit", () => {
    const e = new Experiment(walk, { ...WALK, points: 1, steps: 10_000 }, 1);
    while (e.advance()) expect(e.trace.count).toBeLessThanOrEqual(LIMITS.snapshots);
    expect(e.trace.spacing).toBe(16);
  });

  it("end the run with a clear error if a single one exceeds the budget", () => {
    const limits = { ...LIMITS, traceBytes: 10_000 };
    const start = () => new Experiment(faulty, { size: 2000 }, 1, limits);
    expect(start).toThrow(RuntimeFailure);
    expect(start).toThrow(
      expect.objectContaining({ error: expect.objectContaining({ code: "over-limit" }) }),
    );
  });
});

describe("a step that cannot be completed", () => {
  it.each([
    ["nanAt", "not-finite"],
    ["throwAt", "kernel-threw"],
  ])("%s leaves the last good step: %s", (fault, code) => {
    const e = new Experiment(faulty, { [fault]: 6 }, 1);
    while (e.advance());
    const view = e.view();
    expect([view.status, view.step, view.furthest]).toEqual(["failed", 5, 5]);
    expect(view.error).toMatchObject({ code, step: 6 });
    expect(e.advance()).toBe(false);
    expect(goTo(e, 2).status).toBe("failed");
    expect(goTo(e, 5).state.step).toBe(5);
  });

  const event = (values: unknown) => [{ term: "update", line: "update", values }];
  it.each([
    ["an event that is not finite", { events: event({ a: Number.NaN }) }, "not-finite"],
    ["an infinite event", { events: event({ a: -1 / 0 }) }, "not-finite"],
    ["an event without values", { events: event(undefined) }, "kernel-threw"],
    ["events that are not a list", { events: null }, "kernel-threw"],
    ["a state that is not plain", { state: { step: 4, at: new Date(0) } }, "kernel-threw"],
    ["an undefined value", { state: { step: 4, x: undefined, values: [] } }, "kernel-threw"],
  ])("because of %s leaves everything as it was", (_, change, code) => {
    const broken = {
      ...walk,
      step(...args: Parameters<typeof walk.step>) {
        const next = walk.step(...args);
        return next.state.step === 4 ? { ...next, ...change } : next;
      },
      metrics: (state: Parameters<typeof walk.metrics>[0]) => ({
        estimate: state.estimate ?? 0,
        index: state.lastIndex ?? null,
      }),
    } as unknown as Kernel;
    const e = new Experiment(broken, WALK, 42);
    while (e.advance());
    const view = e.view();
    expect(view).toMatchObject({ status: "failed", step: 3, error: { code, step: 4 } });
    const good = record(new Experiment(walk, WALK, 42), 3)[3] as View;
    expectSame(view, good);
    expect(view.events).toEqual(good.events);
  });

  it("of a summary ends the run, but the step stays", () => {
    const broken = {
      ...walk,
      summary: ({ step }: { step: number }) => ({ step: step === 4 ? Number.NaN : step }),
    };
    const e = new Experiment(broken, WALK, 42);
    for (let i = 0; i < 4; i++) e.advance();
    expect(e.view()).toMatchObject({ status: "failed", step: 4, summary: {} });
    expect(e.view().error).toMatchObject({ code: "not-finite" });
    expect(goTo(e, 2).summary).toEqual({ step: 2 });
  });

  it("of a seek back to the start leaves the shown step, snapshots, metrics, and events intact (P04 gate)", () => {
    let starts = 0;
    const changes = {
      ...walk,
      init: (...args: Parameters<typeof walk.init>) => {
        const state = walk.init(...args);
        return starts++ === 0 ? state : { ...state, estimate: state.estimate + 1 };
      },
    };
    const e = new Experiment(changes, WALK, 42);
    record(e, 10);
    const before = e.view();
    const beforeSnapshots = e.trace.count;
    const beforeBytes = e.trace.bytes;
    const beforeSpacing = e.trace.spacing;
    const beforeRows = e.trace.rows(0, e.furthest);
    const realNearest = e.trace.nearest.bind(e.trace);
    const beforeKept = Array.from({ length: 11 }, (_, step) => deepCopy(realNearest(step) ?? null));

    e.trace.nearest = () => undefined; // force fallback to init(step 0), which fails reproducibility
    expect(() => e.rewind(0)).toThrow("another result");
    e.trace.nearest = realNearest;

    expect(e.view()).toEqual(before);
    expect(e.view().events).toEqual(before.events);
    expect(e.trace.count).toBe(beforeSnapshots);
    expect(e.trace.bytes).toBe(beforeBytes);
    expect(e.trace.spacing).toBe(beforeSpacing);
    expect(e.trace.rows(0, e.furthest)).toEqual(beforeRows);
    for (let step = 0; step <= 10; step++) {
      expect(e.trace.nearest(step)).toEqual(beforeKept[step]);
    }
  });

  it("of an out-of-range seek preserves existing snapshots, metrics, events, and last valid state (P04 gate)", () => {
    const e = new Experiment(walk, WALK, 42);
    record(e, 10);
    const before = e.view();
    const beforeSnapshots = e.trace.count;
    const beforeBytes = e.trace.bytes;
    const beforeSpacing = e.trace.spacing;
    const beforeRows = e.trace.rows(0, e.furthest);
    const beforeSnap5 = deepCopy(e.trace.nearest(5) ?? null);

    for (const badTarget of [-1, 11, 2.5, Number.NaN]) {
      expect(() => e.rewind(badTarget)).toThrow(RuntimeFailure);
      expect(e.view()).toEqual(before);
      expect(e.view().events).toEqual(before.events);
      expect(e.trace.count).toBe(beforeSnapshots);
      expect(e.trace.bytes).toBe(beforeBytes);
      expect(e.trace.spacing).toBe(beforeSpacing);
      expect(e.trace.rows(0, e.furthest)).toEqual(beforeRows);
      expect(e.trace.nearest(5)).toEqual(beforeSnap5);
    }
  });

  it("does not consume random numbers", () => {
    const broken = {
      ...walk,
      step(...args: Parameters<typeof walk.step>) {
        const next = walk.step(...args);
        if (next.state.step === 4) throw new Error("after drawing");
        return next;
      },
    };
    const e = new Experiment(broken, WALK, 42);
    while (e.advance());
    const good = new Experiment(walk, WALK, 42);
    expectSame(e.view(), record(good, 3)[3]);
  });

  it("is reported for step 0 as well", () => {
    const bad = { ...faulty, init: () => ({ step: 0, values: new Float64Array([Number.NaN]) }) };
    expect(() => new Experiment(bad, {}, 1)).toThrow("values[0]");
  });

  it("cannot damage a snapshot by changing its input", () => {
    const e = new Experiment(faulty, { steps: 10, impureAt: 6 }, 1);
    while (e.advance());
    expect(goTo(e, 5).state).toEqual({ step: 5, values: new Float64Array([5]) });
  });
});

describe("limits and ends", () => {
  it("stops at 10,000 steps unless the kernel has finished", () => {
    const e = new Experiment(faulty, {}, 1);
    while (e.advance());
    expect(e.view()).toMatchObject({ status: "limited", step: 10_000 });
    expect(e.view().error).toMatchObject({ code: "step-limit", step: 10_000 });
    const exact = new Experiment(faulty, { steps: 10_000 }, 1);
    while (exact.advance());
    expect(exact.view()).toMatchObject({ status: "completed", error: null });
  });

  it("refuses more than 5,000 data points", () => {
    expect(() => new Experiment(walk, { ...WALK, points: 5001 }, 1)).toThrow("5000 data points");
    expect(new Experiment(walk, { ...WALK, points: 5000 }, 1).status).toBe("ready");
  });

  it("refuses an invalid configuration and seed", () => {
    expect(() => new Experiment(walk, { ...WALK, noise: -1 }, 1)).toThrow(
      expect.objectContaining({ error: expect.objectContaining({ field: "noise" }) }),
    );
    expect(() => new Experiment(walk, WALK, -1)).toThrow(RuntimeFailure);
  });

  it("lets a completed run be looked at and continued, and a stopped one only be looked at", () => {
    const e = new Experiment(walk, WALK, 1);
    record(e, 100);
    expect(goTo(e, 50).status).toBe("paused");
    expect(goTo(e, 100).status).toBe("completed");
    const s = new Experiment(walk, WALK, 1);
    record(s, 50);
    s.stop();
    expect(goTo(s, 10).status).toBe("stopped");
    expect(goTo(s, 50).status).toBe("stopped");
    expect(s.advance()).toBe(false);
  });

  it.each([-1, 11, 0.5, Number.NaN])("cannot seek to step %d of 10", (step) => {
    const e = new Experiment(walk, WALK, 1);
    record(e, 10);
    expect(() => e.rewind(step)).toThrow(RuntimeFailure);
    expect(e.step).toBe(10);
  });
});

/** The rules of docs/kernel-development.md, for every kernel. */
const KERNELS: [string, Kernel, PlainObject][] = [
  ["TEST-01", walk, WALK],
  ["TEST-02", faulty, { steps: 20 }],
  ...SURFACES.map((surface): [string, Kernel, PlainObject] => [
    `PL-04 ${surface}`,
    gradientDescent,
    { surface, x0: 1.5, y0: -1, lr: 0.02, steps: 50 },
  ]),
];
describe("kernel contract", () => {
  it.each(KERNELS)("%s", (_, kernel, raw) => {
    const config = kernel.parseConfig(raw);
    expect(sameBits(kernel.parseConfig(config), config)).toBe(true);
    const streams = createStreams(3);
    let state = kernel.init(config, streams);
    const names = Object.keys(kernel.metrics(state, config));
    for (let i = 0; i < 20; i++) {
      const before = deepCopy(state);
      const configBefore = deepCopy(config);
      const next = kernel.step(state, config, streams);
      expect(sameBits(state, before)).toBe(true);
      expect(sameBits(config, configBefore)).toBe(true);
      expect(next.state).not.toBe(state);
      expect(Object.keys(kernel.metrics(next.state, config))).toEqual(names);
      deepCopy(kernel.summary(next.state, config, false)); // throws if it is not plain data
      for (const event of next.events) deepCopy(event);
      state = next.state;
    }
  });
});
