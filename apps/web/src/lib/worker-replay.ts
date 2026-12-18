import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import { Session, type SessionView, type WorkerLike } from "@tensorfoundry/runtime/client";
import { makeResult, type RunResult } from "./attempt-machine.ts";
import type { Compute } from "./lesson-state.ts";

/**
 * Computes saved runs again in a worker of their own (ADR-0002), one after the other, while the
 * page's own worker stays free for the learner. Each run is a normal session: init, run, and the
 * rows and summary of its end. A worker that cannot start, stops or does not answer makes that run
 * fail; the caller leaves it out and says so. `dispose` ends the worker and fails what is waiting.
 */
export function workerReplay(createWorker: () => WorkerLike): {
  readonly compute: Compute;
  readonly dispose: () => void;
} {
  // Frames are not needed: nothing is drawn, and a tab in the background gets none.
  let session: Session | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let disposed = false;
  const waiting = new Set<(reason: Error) => void>();

  const one = (config: GradientDescentConfig, seed: number) =>
    new Promise<RunResult>((resolve, reject) => {
      if (disposed) return reject(new Error("disposed"));
      session ??= new Session(createWorker, { nextFrame: (draw) => queueMicrotask(draw) });
      const s = session;
      let started = false;
      let off = () => {};
      const fail = (reason: Error) => {
        off();
        waiting.delete(fail);
        reject(reason);
      };
      waiting.add(fail);
      off = s.subscribe(() => {
        const view: SessionView = s.view;
        if (view.seed !== seed || JSON.stringify(view.config) !== JSON.stringify(config)) return;
        const { status, furthest, columns, rows, summary, error } = view;
        if (status === "ready" && !started) {
          started = true;
          s.run();
          return;
        }
        const ended =
          status === "completed" ||
          status === "limited" ||
          (status === "failed" && error?.code === "not-finite");
        if (ended && summary) {
          off();
          waiting.delete(fail);
          resolve(makeResult({ config, seed, end: status, furthest, columns, rows, summary }));
        } else if (status === "failed" || status === "interrupted" || status === "disposed") {
          fail(new Error(error?.message ?? status));
        }
      });
      try {
        if (!s.init(gradientDescent, config, seed)) fail(new Error("the worker is busy"));
      } catch (e) {
        fail(e instanceof Error ? e : new Error(String(e)));
      }
    });

  return {
    compute: (config, seed) => {
      const result = queue.then(() => one(config, seed));
      queue = result.catch(() => undefined);
      return result;
    },
    dispose: () => {
      disposed = true;
      for (const fail of [...waiting]) fail(new Error("disposed"));
      session?.dispose();
      session = null;
    },
  };
}
