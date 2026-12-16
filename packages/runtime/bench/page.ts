/** Measures the runtime on a real page. `run.ts` opens it in three engines and prints the result. */
import type { Kernel } from "@tensorfoundry/kernels";
import { Session, type SessionView } from "../src/browser/client";
import { isBusy } from "../src/core";
import { faulty } from "../test/faulty";
import { walk } from "../test/walk";

const WALK = walk as unknown as Kernel;
const FAULTY = faulty as unknown as Kernel;
const output = document.querySelector("output") as HTMLOutputElement;

/** Longest time between two tasks of the page, from a chain of messages. Works in every engine. */
function watchGaps() {
  const channel = new MessageChannel();
  let last = performance.now();
  let longest = 0;
  let on = true;
  channel.port1.onmessage = () => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
    if (on) channel.port2.postMessage(null);
  };
  channel.port2.postMessage(null);
  return () => {
    on = false;
    return longest;
  };
}

function until(s: Session, done: (v: SessionView) => boolean): Promise<SessionView> {
  return new Promise((resolve) => {
    const look = () => {
      if (!done(s.view)) return;
      stop();
      resolve(s.view);
    };
    const stop = s.subscribe(look);
    look();
  });
}
const status = (s: Session, ...wanted: string[]) => until(s, (v) => wanted.includes(v.status));
/** Waits for the new experiment. The view may still show the one before. */
function start(s: Session, kernel: Kernel, config: object) {
  const { run } = s.view;
  s.init(kernel, config, 1);
  return until(s, (v) => v.run > run && v.status === "ready");
}

function open() {
  const s = new Session(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  let draws = 0;
  s.subscribe(() => {
    draws++;
    // As much drawing as a small chart needs, so that the page is not measured idle.
    output.textContent = `${s.view.status} ${s.view.step} ${s.view.rows.at(-1)}`;
  });
  return { s, draws: () => draws };
}

const quantiles = (values: number[]) => {
  const v = values.toSorted((a, b) => a - b);
  const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))] as number;
  return { n: v.length, median: at(0.5), p95: at(0.95), max: at(1) };
};

async function measure() {
  const long: number[] = [];
  const observes = PerformanceObserver.supportedEntryTypes.includes("longtask");
  if (observes) {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) long.push(entry.duration);
    }).observe({ entryTypes: ["longtask"] });
  }

  // 5,000 steps of about 0.4 ms: two seconds in which the page must stay free.
  const load = { steps: 5000, work: 40_000, size: 1000 };
  const { s, draws } = open();
  await start(s, FAULTY, load);
  const gaps = watchGaps();
  const begin = performance.now();
  const drawnBefore = draws();
  s.run();
  const end = await status(s, "completed", "limited");
  const seconds = (performance.now() - begin) / 1000;
  const run = {
    steps: end.step,
    status: end.status,
    seconds,
    computeMs: end.timing.computeMs,
    chunks: end.timing.chunks,
    longestChunkMs: end.timing.longestChunkMs,
    drawsPerSecond: (draws() - drawnBefore) / seconds,
    longestGapMs: gaps(),
    longTasksMs: observes ? long.slice() : null,
    trace: end.trace,
  };

  const seeks: number[] = [];
  for (let i = 0; i < 40; i++) {
    const target = (i * 2654435761) % 5001;
    const begun = performance.now();
    s.seek(target);
    await until(s, (v) => v.step === target && !isBusy(v.status));
    seeks.push(performance.now() - begun);
  }

  const pauses: number[] = [];
  const cancels: number[] = [];
  for (let i = 0; i < 40; i++) {
    await start(s, FAULTY, load);
    s.run();
    await until(s, (v) => v.status === "running" && v.furthest > 0);
    await new Promise((r) => setTimeout(r, (i * 7) % 40));
    const begun = performance.now();
    if (i % 2) s.pause();
    else s.cancel();
    await status(s, "paused", "stopped");
    (i % 2 ? pauses : cancels).push(performance.now() - begun);
  }

  const recoveries: number[] = [];
  for (let i = 0; i < 5; i++) {
    await start(s, FAULTY, { hangAt: 3 });
    s.run();
    await new Promise((r) => setTimeout(r, 50));
    const begun = performance.now();
    s.cancel();
    await status(s, "interrupted");
    recoveries.push(performance.now() - begun);
  }

  // The largest allowed number of data points: 40 kB in each state, so the trace must thin out.
  await start(s, WALK, { points: 5000, noise: 1, steps: 10_000 });
  s.run();
  const large = await status(s, "completed", "limited", "failed");
  const begun = performance.now();
  s.seek(large.trace.spacing - 1 + large.trace.spacing);
  await until(s, (v) => !isBusy(v.status) && v.step < large.step);
  const stochastic = {
    steps: large.step,
    status: large.status,
    computeMs: large.timing.computeMs,
    trace: large.trace,
    worstSeekMs: performance.now() - begun,
  };

  // A step that never finishes the run: the limit of time must end it.
  await start(s, FAULTY, { work: 1_000_000 });
  const limitStart = performance.now();
  s.run();
  const limited = await status(s, "limited");
  const limit = {
    status: limited.status,
    code: limited.error?.code,
    steps: limited.step,
    seconds: (performance.now() - limitStart) / 1000,
  };
  s.dispose();
  return {
    run,
    seekMs: quantiles(seeks),
    pauseMs: quantiles(pauses),
    cancelMs: quantiles(cancels),
    replaceMs: quantiles(recoveries),
    stochastic,
    limit,
  };
}

Object.assign(globalThis, { measure });
