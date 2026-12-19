import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gradientDescent } from "@tensorfoundry/kernels";
import { LIMITS } from "@tensorfoundry/runtime";
import type { WorkerLike } from "@tensorfoundry/runtime/client";
import { type Scope, serve } from "@tensorfoundry/runtime/host";
import { compareClaim, type ImportedClaim } from "../../src/lib/attempt-machine.ts";
import { workerReplay } from "../../src/lib/worker-replay.ts";
import { DEFAULT, replay } from "./helpers.ts";

/**
 * The real worker host behind two message channels in this thread, as in the runtime's own
 * session tests. `answer: false` makes a worker that never replies.
 */
function worker(answer = true): WorkerLike & { terminated: boolean } {
  const down = new MessageChannel();
  const up = new MessageChannel();
  let listener: ((event: MessageEvent<unknown>) => void) | null = null;
  const self = {
    terminated: false,
    onmessage: null as ((event: MessageEvent<unknown>) => void) | null,
    onmessageerror: null,
    onerror: null,
    postMessage(message: unknown) {
      down.port1.postMessage(message);
    },
    terminate() {
      self.terminated = true;
      for (const port of [down.port1, down.port2, up.port1, up.port2]) port.close();
    },
  };
  down.port2.onmessage = (event) => listener?.(event);
  up.port2.onmessage = (event) => {
    if (answer) self.onmessage?.({ data: event.data } as MessageEvent);
  };
  const scope: Scope = {
    postMessage: (message, transfer) => up.port1.postMessage(message, transfer),
    addEventListener: (_, l) => {
      listener = l;
    },
  };
  // Node.js runs a message to itself before any timer for ever; a worker takes turns.
  const Real = globalThis.MessageChannel;
  class FairChannel {
    port1: { onmessage: (() => void) | null } = { onmessage: null };
    port2 = { postMessage: () => setTimeout(() => this.port1.onmessage?.(), 0) };
  }
  globalThis.MessageChannel = FairChannel as never;
  try {
    serve([gradientDescent], LIMITS, scope);
  } finally {
    globalThis.MessageChannel = Real;
  }
  return self as never;
}

const plain = (r: object) => JSON.parse(JSON.stringify(r));

describe("Saved runs computed again in a worker of their own (R04-09, ADR-0002)", () => {
  it("give exactly the run computed in this process, also for long and failed runs", async () => {
    const workers: ReturnType<typeof worker>[] = [];
    const { compute, dispose } = workerReplay(() => {
      const w = worker();
      workers.push(w);
      return w;
    });
    const cases = [
      DEFAULT,
      { ...DEFAULT, steps: 500, lr: 0.01 },
      { surface: "valley", x0: -10, y0: 10, lr: 0.1, steps: 500 }, // overflows at step 3
      { surface: "valley", x0: 1, y0: 0, lr: 0.1, steps: 2 },
      { surface: "saddle", x0: 5, y0: 0, lr: 0.1, steps: 500 },
      { surface: "two-minima", x0: 0, y0: 0, lr: 0.02, steps: 1 },
    ] as const;
    // All at once: they are queued and must not mix.
    const results = await Promise.all(cases.map((c) => compute({ ...c }, 42))).finally(dispose);
    for (const [i, c] of cases.entries()) {
      assert.deepEqual(plain(results[i] ?? {}), plain(replay({ ...c }, 42)), JSON.stringify(c));
    }
    assert.equal(results[2]?.end, "failed");
    assert.equal(results[1]?.finalStep, 500);
    assert.equal(workers.length, 1, "one worker for all of them");
    assert.equal(workers[0]?.terminated, true);
  });

  it("fail, and do not hang, when the worker cannot start or never answers", async () => {
    const broken = workerReplay(() => {
      throw new Error("no worker here");
    });
    await assert.rejects(broken.compute(DEFAULT, 42));
    broken.dispose();

    const silent = workerReplay(() => worker(false));
    const waiting = silent.compute(DEFAULT, 42);
    const queued = silent.compute({ ...DEFAULT, lr: 0.03 }, 42);
    await new Promise((r) => setTimeout(r, 50));
    silent.dispose();
    await assert.rejects(waiting, /disposed/);
    await assert.rejects(queued, /disposed/);
    await assert.rejects(silent.compute(DEFAULT, 42), /disposed/);
  });

  it("go on after one run failed", async () => {
    let n = 0;
    const { compute, dispose } = workerReplay(() => {
      if (n++ === 0) throw new Error("the first worker fails");
      return worker();
    });
    await assert.rejects(compute(DEFAULT, 42));
    const after = await compute(DEFAULT, 42).finally(dispose);
    assert.deepEqual(plain(after), plain(replay(DEFAULT, 42)));
  });
});

describe("A loaded record is confirmed only if every result it states is computed (R04-04)", () => {
  const run = replay(DEFAULT, 42);
  const honest: ImportedClaim = {
    configKey: "",
    summary: { ...run.summary },
    steps: run.finalStep,
    end: run.end,
    dataset: "quadratic",
  };
  const fields = (claim: Partial<ImportedClaim>) =>
    compareClaim({ ...honest, ...claim }, run).map((f) => f.field);

  it("an honest record has no difference, even after rounding in the last digits", () => {
    assert.deepEqual(fields({}), []);
    const rounded = Object.fromEntries(
      Object.entries(run.summary).map(([k, v]) => [k, typeof v === "number" ? v * (1 + 1e-12) : v]),
    );
    assert.deepEqual(fields({ summary: rounded }), []);
  });

  it("names each field that is changed", () => {
    assert.deepEqual(fields({ end: "completed" === run.end ? "failed" : "completed" }), ["end"]);
    assert.deepEqual(fields({ steps: run.finalStep - 1 }), ["steps"]);
    assert.deepEqual(fields({ dataset: "valley" }), ["dataset"]);
    const [key, value] = Object.entries(run.summary).find(([, v]) => typeof v === "number") ?? [];
    assert.ok(key);
    assert.deepEqual(fields({ summary: { ...run.summary, [key]: Number(value) * 1.001 } }), [
      `summary.${key}`,
    ]);
    // A forged end and step count together: both are named (the R04-04 file).
    assert.deepEqual(fields({ end: "limited", steps: 3 }), ["end", "steps"]);
  });

  it("a value that the record adds or leaves out is a difference too", () => {
    assert.deepEqual(fields({ summary: { ...run.summary, extra: 1 } }), ["summary.extra"]);
    const [first] = Object.keys(run.summary);
    const { [first ?? ""]: _, ...less } = run.summary;
    assert.deepEqual(fields({ summary: less }), [`summary.${first}`]);
  });

  it("a record of a run that overflowed is compared with the overflow computed here", () => {
    const failed = replay({ surface: "valley", x0: -10, y0: 10, lr: 0.1, steps: 500 }, 42);
    assert.equal(failed.end, "failed");
    const claim = {
      ...honest,
      summary: { ...failed.summary },
      steps: failed.finalStep,
      end: "failed",
      dataset: "valley",
    };
    assert.deepEqual(compareClaim(claim, failed), []);
    assert.deepEqual(
      compareClaim({ ...claim, end: "completed", steps: 20 }, failed).map((f) => f.field),
      ["end", "steps"],
    );
  });
});
