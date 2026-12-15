/** Real workers in real engines. Node.js has no Web Worker, so these tests run only there. */
import { gradientDescent, type Kernel } from "@tensorfoundry/kernels";
import { afterEach, describe, expect, it } from "vitest";
import fixture from "../../../reference/fixtures/pl-04.json";
import { Session } from "../src/browser/client";
import { confirms, Experiment, isBusy, sameBits } from "../src/core";
import { faulty } from "./faulty";
import { walk } from "./walk";

const W = walk as unknown as Kernel;
const F = faulty as unknown as Kernel;
const WALK = { points: 1000, noise: 0.5, steps: 100 };

const open: Session[] = [];
const workers: Worker[] = [];
function session(): Session {
  const s = new Session(() => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    workers.push(worker);
    return worker;
  });
  open.push(s);
  return s;
}
afterEach(() => {
  for (const s of open.splice(0)) s.dispose();
  workers.length = 0;
});

function until(s: Session, done: (view: Session["view"]) => boolean): Promise<Session["view"]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`still ${s.view.status}`)), 12_000);
    const look = () => {
      if (!done(s.view)) return;
      clearTimeout(timer);
      stop();
      resolve(s.view);
    };
    const stop = s.subscribe(look);
    look();
  });
}

describe("a real worker", () => {
  it("replays a stochastic run bit for bit after seeks to 100 random steps", async () => {
    const truth = new Experiment(W, WALK, 42);
    const first = [truth.view()];
    while (truth.advance()) first.push(truth.view());

    const s = session();
    s.init(W, WALK, 42);
    await until(s, (v) => v.status === "ready");
    s.run();
    await until(s, (v) => v.status === "completed");
    let random = 7;
    const targets = Array.from({ length: 100 }, () => {
      random = (random * 48271) % 2147483647;
      return random % 101;
    });
    for (const target of [20, ...targets, 0, 64, 100]) {
      s.seek(target);
      const view = await until(s, (v) => v.step === target && !isBusy(v.status));
      const want = first[target];
      expect(want && sameBits(view.state, want.state)).toBe(true);
      expect(want && sameBits(view.streams, want.streams)).toBe(true);
    }
  });

  it.each(fixture.cases)("computes PL-04: $name", async ({ config, lastStep, overflows, rows }) => {
    const s = session();
    s.init(gradientDescent as unknown as Kernel, config, 0);
    await until(s, (v) => v.status === "ready");
    s.run();
    const end = await until(s, (v) => v.status === "completed" || v.status === "failed");
    expect([end.step, end.status]).toEqual([lastStep, overflows ? "failed" : "completed"]);
    const here = new Experiment(gradientDescent as unknown as Kernel, config, 0);
    while (here.advance());
    expect(confirms(end.summary ?? {}, here.view().summary)).toBe(true);
    const last = rows.at(-1) as number[];
    const size = Math.max(...(rows[0] as number[]).slice(1).map(Math.abs));
    [end.state?.x, end.state?.y].forEach((got, i) => {
      const want = last[i + 1] as number;
      expect(Math.abs((got as number) - want)).toBeLessThanOrEqual(
        1e-10 * Math.abs(want) + 1e-14 * size,
      );
    });
  });

  it("is replaced when a step never ends, and the next run works", async () => {
    const s = session();
    s.init(F, { steps: 100, hangAt: 30 }, 1);
    await until(s, (v) => v.status === "ready");
    s.step(20);
    await until(s, (v) => v.step === 20);
    s.run();
    await new Promise((r) => setTimeout(r, 100));
    const begin = performance.now();
    expect(s.pause()).toBe(true);
    expect(s.cancel()).toBe(true);
    const view = await until(s, (v) => v.status === "interrupted");
    const waited = performance.now() - begin;
    expect(waited).toBeGreaterThanOrEqual(495);
    expect(waited).toBeLessThan(1000);
    expect([view.error?.code, view.replaced, workers.length]).toEqual(["worker-lost", 1, 2]);
    expect(view.rows.length).toBe(2 * 21); // the completed steps that the page had seen
    s.init(W, WALK, 42);
    await until(s, (v) => v.status === "ready");
    s.run();
    expect((await until(s, (v) => v.status === "completed")).step).toBe(100);
  });

  it("is replaced when a new experiment finds it stuck", async () => {
    const s = session();
    s.init(F, { hangInit: 1 }, 1);
    await new Promise((r) => setTimeout(r, 300));
    expect(s.view.status).toBe("initializing");
    s.init(W, WALK, 42);
    const view = await until(s, (v) => v.status === "ready");
    expect([view.replaced, workers.length, view.kernel?.id]).toEqual([1, 2, "TEST-01"]);
  });

  it("that cannot be loaded is reported", async () => {
    const s = new Session(() => new Worker(new URL("./missing.js", location.href)));
    open.push(s);
    s.init(W, WALK, 1);
    expect((await until(s, (v) => v.status === "failed")).error?.code).toBe("worker-start");
  });
});
