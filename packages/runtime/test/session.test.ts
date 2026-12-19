import { ConfigError, gradientDescent, type Kernel, Rng } from "@tensorfoundry/kernels";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Session, type SessionOptions, type WorkerLike } from "../src/browser/client";
import { type Scope, serve } from "../src/browser/host";
import { can, Experiment, isBusy, LIMITS, type Limits, sameBits, type View } from "../src/core";
import { faulty } from "./faulty";
import { walk } from "./walk";

/**
 * The real host behind a pair of message channels, in the same thread. Messages are copied and
 * arrive later, as with a worker, but a test can read, change, delay or drop them.
 */
type Wire = WorkerLike & {
  terminated: boolean;
  /** Returns the messages to deliver instead. */
  toPage: (message: unknown) => unknown[];
  /** Delivers a message to the page as if the worker had sent it. */
  inject(message: unknown): void;
  sent: { type: string; run: number; request: number }[];
};

function wire(limits: Limits = LIMITS, start = true): Wire {
  const down = new MessageChannel();
  const up = new MessageChannel();
  let listener: ((event: MessageEvent<unknown>) => void) | null = null;
  const self: Wire = {
    terminated: false,
    sent: [],
    toPage: (m) => [m],
    onmessage: null,
    onmessageerror: null,
    onerror: null,
    postMessage(message) {
      self.sent.push(message as Wire["sent"][number]);
      down.port1.postMessage(message);
    },
    inject(data) {
      self.onmessage?.({ data } as MessageEvent);
    },
    terminate() {
      self.terminated = true;
      for (const port of [down.port1, down.port2, up.port1, up.port2]) port.close();
    },
  };
  down.port2.onmessage = (event) => listener?.(event);
  up.port2.onmessage = (event) => {
    for (const data of self.toPage(event.data)) self.inject(data);
  };
  const scope: Scope = {
    postMessage: (message, transfer) => up.port1.postMessage(message, transfer),
    addEventListener: (_, l) => {
      listener = l;
    },
  };
  if (start) {
    // Node.js delivers a message to oneself before any timer or other message, for ever. Browsers
    // take turns, and browser.test.ts checks the real thing there.
    class FairChannel {
      port1: { onmessage: (() => void) | null } = { onmessage: null };
      port2 = { postMessage: () => setTimeout(() => this.port1.onmessage?.(), 0) };
    }
    vi.stubGlobal("MessageChannel", FairChannel);
    serve(KERNELS, limits, scope);
    vi.unstubAllGlobals();
  }
  return self;
}

const KERNELS = [walk, faulty, gradientDescent];
const W = walk;
const F = faulty;
const WALK = { points: 20, noise: 0.5, steps: 300 };
/** No machine finishes a run under these limits before the test has acted. */
const ENDLESS: Limits = { ...LIMITS, steps: 1_000_000 };
const open: Session[] = [];
afterEach(() => {
  for (const session of open.splice(0)) session.dispose();
});

function session(
  make: (n: number) => Wire = () => wire(),
  options: SessionOptions = {},
): { s: Session; wires: Wire[] } {
  const wires: Wire[] = [];
  const create = () => {
    const w = make(wires.length);
    wires.push(w);
    return w;
  };
  const s = new Session(create, { nextFrame: (draw) => setTimeout(draw, 0), ...options });
  open.push(s);
  return { s, wires };
}

async function until(
  s: Session,
  done: (s: Session) => boolean,
  ms = 5000,
): Promise<Session["view"]> {
  const end = performance.now() + ms;
  while (!done(s)) {
    if (performance.now() > end) expect.fail(`still ${s.view.status} at step ${s.view.step}`);
    await new Promise((r) => setTimeout(r, 1));
  }
  return s.view;
}
const rest = (s: Session) => until(s, () => !isBusy(s.view.status) && s.view.status !== "idle");

function reference(steps = 300, config: object = WALK, seed = 42): View[] {
  const e = new Experiment(W, config, seed);
  const all = [e.view()];
  while (e.step < steps && e.advance()) all.push(e.view());
  return all;
}

describe("a session", () => {
  it("initializes, steps, runs, seeks, completes and resets", async () => {
    const first = reference();
    const { s } = session();
    expect(s.view.status).toBe("idle");
    expect(s.run()).toBe(false);
    expect(s.init(W, WALK, 42)).toBe(true);
    expect(await rest(s)).toMatchObject({
      status: "ready",
      step: 0,
      columns: ["estimate", "index"],
    });
    s.step();
    expect(await until(s, () => s.view.step === 1)).toMatchObject({ status: "paused" });
    s.step(9);
    const ten = await until(s, () => s.view.step === 10);
    expect(sameBits(ten.state, first[10]?.state ?? null)).toBe(true);
    s.run();
    expect(await until(s, () => s.view.status === "completed")).toMatchObject({ step: 300 });
    s.seek(123);
    const back = await until(s, () => s.view.step === 123);
    expect([back.status, back.furthest]).toEqual(["paused", 300]);
    expect(sameBits(back.state, first[123]?.state ?? null)).toBe(true);
    expect(sameBits(back.streams, first[123]?.streams ?? null)).toBe(true);
    s.run();
    const end = await until(s, () => s.view.status === "completed");
    expect(sameBits(end.state, first[300]?.state ?? null)).toBe(true);
    expect(end.rows.length).toBe(2 * 301);
    expect(Number.isNaN(end.rows[1] ?? 0)).toBe(true); // no index at step 0
    const { run } = end;
    s.reset();
    expect(await until(s, () => s.view.status === "ready")).toMatchObject({
      run: run + 1,
      step: 0,
      furthest: 0,
      config: WALK,
      seed: 42,
    });
    expect(s.view.rows.length).toBe(2);
  });

  it("checks a configuration on the page, and the worker checks it again", async () => {
    const { s, wires } = session();
    expect(() => s.init(W, { ...WALK, noise: -1 }, 42)).toThrow(ConfigError);
    expect([s.view.status, wires.length]).toEqual(["idle", 0]);
    // A page that skips its check, for example an older version.
    const careless = { ...W, parseConfig: (c: unknown) => c } as Kernel;
    s.init(careless, { ...WALK, noise: -1 }, 42);
    expect(await rest(s)).toMatchObject({
      status: "failed",
      error: { code: "invalid-config", field: "noise" },
    });
    s.init(W, WALK, 42);
    expect(await until(s, () => s.view.status === "ready")).toMatchObject({ error: null });
  });

  it("explains a kernel version that the worker does not have", async () => {
    const { s } = session();
    s.init({ ...W, version: "2.0.0" }, WALK, 42);
    expect(await rest(s)).toMatchObject({ status: "failed", error: { code: "unknown-kernel" } });
  });

  it("pauses between two steps, resumes, and reports progress while running", async () => {
    const { s } = session(() => wire(ENDLESS));
    s.init(F, { work: 20_000 }, 1);
    await rest(s);
    s.run();
    await until(s, () => s.view.status === "running" && s.view.furthest > 0);
    expect(s.pause()).toBe(true);
    const paused = await until(s, () => s.view.status === "paused");
    expect(paused.state?.step).toBe(paused.step);
    expect(paused.rows.length).toBe(2 * (paused.furthest + 1));
    await new Promise((r) => setTimeout(r, 50));
    expect(s.view.step).toBe(paused.step);
    s.run();
    await until(s, () => s.view.step > paused.step);
    s.cancel();
    const stopped = await until(s, () => s.view.status === "stopped");
    expect(stopped.state?.step).toBe(stopped.step);
    expect([s.run(), s.step(), s.seek(0)]).toEqual([false, false, true]);
    expect(await until(s, () => s.view.step === 0)).toMatchObject({ status: "stopped" });
  });

  it("stops at the last finite step", async () => {
    const { s } = session();
    s.init(F, { steps: 100, nanAt: 40 }, 1);
    await rest(s);
    s.run();
    expect(await until(s, () => s.view.status === "failed")).toMatchObject({
      step: 39,
      error: { code: "not-finite", step: 40 },
    });
  });

  it("stops at the limit of time, and looking back costs no time", async () => {
    const { s } = session(() => wire({ ...LIMITS, computeMs: 60 }));
    s.init(F, { work: 100_000 }, 1);
    await rest(s);
    s.run();
    const end = await until(s, () => s.view.status === "limited");
    expect(end.error?.code).toBe("time-limit");
    s.seek(Math.floor(end.furthest / 2));
    expect((await until(s, () => s.view.step < end.step && !isBusy(s.view.status))).status).toBe(
      "limited",
    );
  });

  it("sends at most one unacknowledged update, and at most 30 a second", async () => {
    const { s, wires } = session(() => wire(ENDLESS));
    s.init(F, { work: 20_000 }, 1);
    await rest(s);
    const w = wires[0] as Wire;
    let updates = 0;
    w.toPage = (m) => {
      updates += Number((m as { status: string }).status === "running");
      return [m];
    };
    const begin = performance.now();
    s.run();
    await new Promise((r) => setTimeout(r, 500));
    const elapsed = performance.now() - begin;
    expect(updates).toBeGreaterThan(3);
    expect(updates).toBeLessThanOrEqual(Math.ceil((elapsed / 1000) * 30) + 1);
    // Without an acknowledgement nothing more may come, whatever the page does.
    updates = 0;
    w.toPage = () => {
      updates++;
      return [];
    };
    await new Promise((r) => setTimeout(r, 200));
    expect(updates).toBeLessThanOrEqual(1);
  });

  it("draws once for many changes in one frame", async () => {
    const frames: (() => void)[] = [];
    const { s } = session(() => wire(ENDLESS), { nextFrame: (draw) => frames.push(draw) });
    let drawn = 0;
    s.subscribe(() => drawn++);
    s.init(F, { work: 20_000 }, 1);
    await new Promise((r) => setTimeout(r, 50));
    expect(frames.length).toBe(1);
    expect(s.view.status).toBe("idle"); // nothing changes between two frames
    frames.pop()?.();
    expect([drawn, s.view.status]).toEqual([1, "ready"]);
    s.run();
    await new Promise((r) => setTimeout(r, 300));
    expect(frames.length).toBe(1);
  });
});

describe("overtaken and stale messages", () => {
  it("of an old run are ignored", async () => {
    const { s, wires } = session();
    s.init(W, WALK, 1);
    await rest(s);
    const w = wires[0] as Wire;
    let old: unknown;
    w.toPage = (m) => {
      old = m;
      return [m];
    };
    s.run();
    await until(s, () => s.view.status === "completed");
    w.toPage = (m) => [m];
    s.init(W, WALK, 2);
    await until(s, () => s.view.status === "ready");
    const before = s.view;
    w.inject(old);
    await new Promise((r) => setTimeout(r, 20));
    expect(s.view).toBe(before);
  });

  it("of a replaced worker cannot reach the new one", async () => {
    const { s, wires } = session((n) => wire(LIMITS, n > 0), { answerMs: 20, startMs: 5000 });
    s.init(W, WALK, 1);
    const dead = wires[0] as Wire;
    const callback = dead.onmessage;
    dead.inject({ protocol: 1, type: "hello" }); // it starts, and then never answers
    await until(s, () => s.view.status === "ready");
    expect([dead.terminated, wires.length, s.view.replaced]).toEqual([true, 2, 1]);
    const before = s.view;
    expect(dead.onmessage).toBe(null);
    callback?.({ data: "garbage" } as MessageEvent);
    await new Promise((r) => setTimeout(r, 20));
    expect(s.view).toBe(before);
    expect(wires[1]?.terminated).toBe(false);
  });

  it("a pause that crosses the end of the run leaves it completed", async () => {
    const { s, wires } = session();
    s.init(W, { ...WALK, steps: 5 }, 1);
    await rest(s);
    const w = wires[0] as Wire;
    const held: unknown[] = [];
    w.toPage = (m) => {
      held.push(m);
      return [];
    };
    s.run();
    await until(s, () => held.length === 1); // the run has ended, the page does not know yet
    expect(s.pause()).toBe(true);
    w.toPage = (m) => [m];
    w.inject(held[0]);
    expect(await until(s, () => s.view.status === "completed")).toMatchObject({ step: 5 });
  });

  it("only the newest of many seeks is computed", async () => {
    const { s, wires } = session();
    s.init(W, WALK, 1);
    await rest(s);
    s.run();
    await until(s, () => s.view.status === "completed");
    for (let step = 0; step < 200; step++) expect(s.seek(step)).toBe(true);
    await until(s, () => s.view.step === 199 && s.view.status === "paused");
    expect(wires[0]?.sent.filter((m) => m.type === "seek").length).toBe(2);
  });
});

const BAD_MESSAGES: [string, string | object][] = [
  ["nonsense", "nonsense"],
  ["a broken state", { protocol: 1, type: "state", run: 1, request: 2, status: "paused" }],
  ["another protocol", { protocol: 2, type: "hello" }],
  ["a refusal in another protocol", { protocol: 999, type: "refused", message: "hi" }],
  ["a complaint about a request", { protocol: 1, type: "refused", message: "invalid" }],
];

/** An experiment at rest on step 5, and the message that brought it there. */
async function atStepFive() {
  const { s, wires } = session();
  s.init(W, WALK, 1);
  await rest(s);
  const w = wires[0] as Wire;
  let last: object = {};
  w.toPage = (m) => {
    last = m as object;
    return [m];
  };
  s.step(5);
  await until(s, () => s.view.step === 5 && !isBusy(s.view.status));
  return { s, wires, w, last };
}

describe("messages that cannot be trusted", () => {
  it.each([
    ...BAD_MESSAGES,
    ["a run that never began", { run: 9 }],
    ["a request that was never made", { request: 99 }],
    ["an older request", { request: 1 }],
    ["an older request with other values", { request: 1, step: 2, state: { x: 1 } }],
    ["a status that only the page has", { status: "disposed" }],
    ["a step that was never computed", { step: 4, furthest: 4, from: 5, rows: new Float64Array() }],
    ["other columns", { columns: ["a", "b"], from: 6, rows: new Float64Array() }],
    ["an event that is not finite", { events: [{ term: "", line: "", values: { a: 1 / 0 } }] }],
  ])("change nothing at rest: %s", async (_, change) => {
    const { s, wires, w, last } = await atStepFive();
    const before = s.view;
    const whole = BAD_MESSAGES.some(([, bad]) => bad === change);
    w.inject(whole ? change : { ...last, ...(change as object) });
    await new Promise((r) => setTimeout(r, 20));
    expect(s.view).toBe(before);
    expect([w.terminated, wires.length]).toEqual([false, 1]);
    s.step(); // and the same worker goes on
    expect((await until(s, () => s.view.step === 6)).rows.length).toBe(2 * 7);
  });

  it.each(BAD_MESSAGES)("replace a worker that owes an answer: %s", async (_, message) => {
    const { s, wires, w } = await atStepFive();
    const before = s.view;
    w.toPage = () => [];
    s.step(5);
    w.inject(message);
    const view = await until(s, () => s.view.status === "interrupted");
    expect([w.terminated, wires.length, view.error?.code]).toEqual([true, 2, "worker-lost"]);
    const { step, furthest, rows, state, summary, events, streams } = before;
    expect(view).toMatchObject({ step, furthest, rows, state, summary, events, streams });
    expect([s.run(), s.seek(1), s.reset()]).toEqual([false, false, true]);
    await until(s, () => s.view.status === "ready");
  });

  it("an answer to an older request of the same run does not end a newer one", async () => {
    const { s, w } = await atStepFive();
    const held: { request: number; status: string; step: number }[] = [];
    w.toPage = (m) => {
      held.push(m as (typeof held)[number]);
      return [];
    };
    s.seek(2);
    await until(s, () => held.length === 1);
    s.cancel();
    await until(s, () => held.length === 2);
    const [old, newest] = held as [(typeof held)[number], (typeof held)[number]];
    expect([old, newest]).toMatchObject([
      { run: 1, status: "paused", step: 2 },
      { run: 1, status: "stopped", step: 2, request: old.request + 1 },
    ]);
    w.inject(old);
    await new Promise((r) => setTimeout(r, 20));
    expect([s.view.status, s.view.step]).toEqual(["cancelling", 5]);
    expect(s.view.state?.step).toBe(5);
    w.inject(newest);
    expect(await until(s, () => s.view.status === "stopped")).toMatchObject({ step: 2 });
  });

  it("progress of an older request does not move the shown step", async () => {
    const { s, w, last } = await atStepFive();
    w.toPage = () => [];
    s.step(5);
    const { request } = w.sent.at(-1) as Wire["sent"][number];
    const late = { ...last, status: "running", step: 1, from: 6, rows: new Float64Array() };
    w.inject({ ...late, request: request - 1 });
    await new Promise((r) => setTimeout(r, 20));
    expect([s.view.status, s.view.step]).toEqual(["running", 5]);
  });
});

describe("a worker that fails", () => {
  it("by leaving out steps is replaced", async () => {
    const { s, wires } = session();
    s.init(W, WALK, 1);
    await rest(s);
    (wires[0] as Wire).toPage = (m) => {
      const message = m as { from: number; furthest: number; rows: Float64Array };
      return [{ ...message, from: 4, rows: message.rows.slice(-2 * (message.furthest - 3)) }];
    };
    s.step(6);
    expect((await until(s, () => s.view.status === "interrupted")).error?.message).toContain(
      "steps are missing",
    );
  });

  it("by throwing while it starts is reported once, and not started for ever", async () => {
    const { s, wires } = session(() => wire(LIMITS, false));
    s.init(W, WALK, 1);
    wires[0]?.onerror?.({} as ErrorEvent);
    expect(await until(s, () => s.view.status === "failed")).toMatchObject({
      error: { code: "worker-start" },
    });
    expect(wires.length).toBe(1);
    expect(s.reset()).toBe(true);
    expect(wires.length).toBe(2);
  });

  it("by not starting in time is reported", async () => {
    const { s } = session(() => wire(LIMITS, false), { startMs: 20 });
    s.init(W, WALK, 1);
    expect((await until(s, () => s.view.status === "failed")).error?.code).toBe("worker-start");
  });

  it("because the browser has no workers is reported", async () => {
    const { s } = session(() => {
      throw new Error("no workers");
    });
    s.init(W, WALK, 1);
    expect((await until(s, () => s.view.status === "failed")).error?.code).toBe("worker-start");
  });

  it("twice for the same start gives up", async () => {
    const { s, wires } = session(() => wire(LIMITS, false), { answerMs: 20 });
    s.init(W, WALK, 1);
    wires[0]?.inject({ protocol: 1, type: "hello" });
    await until(s, () => wires.length === 2);
    wires[1]?.inject({ protocol: 1, type: "hello" });
    expect((await until(s, () => s.view.status === "interrupted")).replaced).toBe(2);
  });
});

it("after dispose accepts and draws nothing", async () => {
  const { s, wires } = session();
  let drawn = 0;
  s.init(F, { work: 10_000 }, 1);
  await rest(s);
  s.run();
  s.subscribe(() => drawn++);
  s.dispose();
  expect(wires[0]?.terminated).toBe(true);
  await new Promise((r) => setTimeout(r, 30));
  expect([drawn, s.view.status]).toEqual([0, "disposed"]);
  expect([s.init(F, {}, 1), s.reset(), s.run(), s.cancel()]).toEqual([false, false, false, false]);
});

describe("random commands at random moments", () => {
  it.each([1, 2, 3, 4, 5, 6])("with seed %d never lead to a wrong state", async (seed) => {
    const truth = [1, 2].map((s) => reference(300, WALK, s));
    const { s, wires } = session();
    const random = new Rng(seed);
    const below = (n: number) => Math.floor(random.uniform() * n);
    s.init(W, WALK, 1);
    await rest(s);
    const commands = {
      init: () => s.init(W, WALK, 1 + below(2)),
      step: () => s.step(1 + below(40)),
      run: () => s.run(),
      pause: () => s.pause(),
      seek: () => s.seek(below(301)),
      reset: () => s.reset(),
      cancel: () => s.cancel(),
    };
    const names = Object.keys(commands) as (keyof typeof commands)[];
    let accepted = 0;
    for (let i = 0; i < 400; i++) {
      // Ending commands are rarer, or nearly every run would be over at once.
      const name = names[below(names.length)] as (typeof names)[number];
      if ((name === "cancel" || name === "init" || name === "reset") && below(4)) continue;
      accepted += Number(commands[name]());
      if (below(3) === 0) await new Promise((r) => setTimeout(r, below(4)));
      const { view } = s;
      const states = truth[view.seed - 1] as View[];
      if (!isBusy(view.status) && view.state) {
        const want = states[view.step] as View;
        if (!sameBits(view.state, want.state) || !sameBits(view.streams, want.streams)) {
          expect.fail(`command ${i}: wrong state at step ${view.step}`);
        }
      }
      for (let step = 0; 2 * step < view.rows.length; step++) {
        if (view.rows[2 * step] !== states[step]?.state.estimate) {
          expect.fail(`command ${i}: wrong row ${step} in run ${view.run}`);
        }
      }
    }
    expect(accepted).toBeGreaterThan(50);
    await until(s, () => !isBusy(s.view.status));
    expect(s.view.error).toBe(null);
    expect([wires.length, can(s.view.status, "reset")]).toEqual([1, true]);
  });

  it("preserves existing snapshots, metrics, events, and last valid state when a seek is rejected (P04 gate)", async () => {
    const { s } = session();
    s.init(W, WALK, 42);
    await rest(s);
    s.step(12);
    await until(s, () => s.view.step === 12 && !isBusy(s.view.status));
    const before = {
      step: s.view.step,
      furthest: s.view.furthest,
      state: structuredClone(s.view.state),
      events: structuredClone(s.view.events),
      trace: { ...s.view.trace },
      rows: new Float64Array(s.view.rows),
    };
    expect(before.trace.snapshots).toBeGreaterThan(1);
    expect(s.seek(-1)).toBe(false);
    expect(s.seek(before.furthest + 1)).toBe(false);
    expect(s.seek(2.5)).toBe(false);
    expect(s.seek(Number.NaN)).toBe(false);
    expect(s.view.step).toBe(before.step);
    expect(s.view.furthest).toBe(before.furthest);
    expect(s.view.state).toEqual(before.state);
    expect(s.view.events).toEqual(before.events);
    expect(s.view.trace).toEqual(before.trace);
    expect(s.view.rows).toEqual(before.rows);
  });
});
