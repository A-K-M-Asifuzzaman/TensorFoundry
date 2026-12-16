import type { Kernel } from "@tensorfoundry/kernels";
import {
  buffersOf,
  can,
  Experiment,
  isBusy,
  LIMITS,
  type Limits,
  PROTOCOL,
  parseRequest,
  type Request,
  type Response,
  type RuntimeError,
  RuntimeFailure,
  type StateMessage,
  type Status,
} from "../core";

/** The part of a worker's global scope that is used, so that a test can stand in for it. */
export type Scope = {
  postMessage(message: unknown, transfer: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
};

const CHUNK_MS = 20;
const MESSAGE_MS = 1000 / 30;

type Job = {
  readonly request: number;
  readonly status: "running" | "seeking";
  readonly target: number;
};

/**
 * Runs kernels inside a Web Worker. A laboratory's worker file is one call of this function.
 *
 * Work is cut into chunks of about 20 ms. Between two chunks the browser delivers waiting messages,
 * so a pause or a cancel takes effect after the chunk that is running. One step cannot be cut: if a
 * single step takes longer, so does the chunk, and the interface replaces a worker that is stuck.
 */
export function serve(
  kernels: readonly Kernel[],
  limits: Limits = LIMITS,
  scope: Scope = self as unknown as Scope,
): void {
  let experiment: Experiment | null = null;
  let run = 0;
  let job: Job | null = null;
  let computeMs = 0; // counts against the limit
  let timing = { computeMs: 0, chunks: 0, longestChunkMs: 0 };
  let sent = 0; // rows of steps below this one are with the interface
  let sentAt = Number.NEGATIVE_INFINITY;
  let unacknowledged = false;

  // A message to oneself is a task like any other. setTimeout would wait at least 4 ms.
  const channel = new MessageChannel();
  let scheduled = false;
  const schedule = () => {
    if (!scheduled) channel.port2.postMessage(null);
    scheduled = true;
  };
  channel.port1.onmessage = () => {
    scheduled = false;
    if (experiment && job) chunk(experiment, job);
  };

  function chunk(current: Experiment, { target, status, request }: Job): void {
    const start = performance.now();
    const known = current.furthest;
    let now = start;
    let more = true;
    while (more && current.step < target && now - start < CHUNK_MS) {
      more = current.advance();
      now = performance.now();
    }
    const spent = now - start;
    timing = {
      computeMs: timing.computeMs + spent,
      chunks: timing.chunks + 1,
      longestChunkMs: Math.max(timing.longestChunkMs, spent),
    };
    // Replaying known steps is free, or looking around would use up the time of the experiment.
    if (current.furthest > known) computeMs += spent;
    if (computeMs >= limits.computeMs) current.limit("time-limit");

    const rests = !more || current.step >= target || (status === "running" && ended(current));
    if (rests) {
      job = null;
      answer(request);
      return;
    }
    // One message at a time: a slow page gets fewer and larger updates, never a queue.
    if (!unacknowledged && now - sentAt >= MESSAGE_MS) {
      unacknowledged = true;
      post(request, status);
    }
    schedule();
  }

  function ended(current: Experiment): boolean {
    return current.status !== "ready" && current.status !== "paused";
  }

  function start(next: Job): void {
    timing = { computeMs: 0, chunks: 0, longestChunkMs: 0 };
    job = next;
    schedule();
  }

  /** The final answer to a request. */
  function answer(request: number, error?: RuntimeError): void {
    post(request, experiment?.status ?? "failed", error);
  }

  function post(request: number, status: StateMessage["status"], error?: RuntimeError): void {
    const head = { protocol: PROTOCOL, type: "state", run, request, status, timing } as const;
    let message: StateMessage;
    if (experiment) {
      const { trace, columns } = experiment;
      const view = experiment.view();
      message = {
        ...head,
        // A broken summary ends the run while the view is made.
        status: isBusy(status) ? status : view.status,
        step: view.step,
        furthest: view.furthest,
        columns,
        from: sent,
        rows: trace.rows(sent, view.furthest),
        state: view.state,
        summary: view.summary,
        events: view.events,
        streams: view.streams,
        trace: { snapshots: trace.count, bytes: trace.bytes, spacing: trace.spacing },
        error: error ?? view.error,
      };
      sent = view.furthest + 1;
    } else {
      message = {
        ...head,
        step: 0,
        furthest: 0,
        columns: [],
        from: 0,
        rows: new Float64Array(0),
        state: null,
        summary: null,
        events: [],
        streams: null,
        trace: { snapshots: 0, bytes: 0, spacing: 1 },
        error: error ?? null,
      };
    }
    sentAt = performance.now();
    // Every buffer in the message is a copy made for it, so giving it away takes nothing from the
    // kernel or the trace.
    const buffers = buffersOf([message.rows, message.state]);
    scope.postMessage(message satisfies Response, buffers);
  }

  function init(request: Extract<Request, { type: "init" }>): void {
    run = request.run;
    experiment = null;
    job = null;
    computeMs = 0;
    sent = 0;
    unacknowledged = false;
    timing = { computeMs: 0, chunks: 0, longestChunkMs: 0 };
    // Sent before any work, so that the page can tell a slow start from a worker that is stuck.
    post(request.request, "initializing");
    try {
      const kernel = kernels.find((k) => k.id === request.kernel && k.version === request.version);
      if (!kernel) {
        throw new RuntimeFailure(
          "unknown-kernel",
          `no kernel ${request.kernel} ${request.version} in this worker`,
        );
      }
      const begin = performance.now();
      experiment = new Experiment(kernel, request.config, request.seed, limits);
      computeMs = performance.now() - begin;
      timing = { computeMs, chunks: 1, longestChunkMs: computeMs };
      answer(request.request);
    } catch (e) {
      experiment = null;
      answer(request.request, errorOf(e));
    }
  }

  function handle(request: Request): void {
    if (request.type === "init") {
      if (request.run > run) init(request);
      return; // an older experiment can never replace a newer one
    }
    if (request.run !== run) return;
    if (request.type === "ack") {
      unacknowledged = false;
      return;
    }
    const status: Status = job?.status ?? experiment?.status ?? "failed";
    if (request.type === "pause" || request.type === "cancel") {
      // The run may have ended while the message was on its way. Then there is nothing to stop, and
      // the answer says how it ended.
      job = null;
      if (request.type === "cancel") experiment?.stop();
      answer(request.request);
      return;
    }
    if (!experiment || !can(status, request.type)) {
      answer(request.request, {
        code: "invalid-transition",
        message: `${request.type} is not possible while ${status}`,
      });
      return;
    }
    if (request.type === "seek") {
      try {
        job = null;
        experiment.rewind(request.step);
        start({ request: request.request, status: "seeking", target: request.step });
      } catch (e) {
        answer(request.request, errorOf(e));
      }
      return;
    }
    const target =
      request.type === "step" ? experiment.step + request.count : Number.POSITIVE_INFINITY;
    start({ request: request.request, status: "running", target });
  }

  scope.addEventListener("message", (event) => {
    let request: Request;
    try {
      request = parseRequest(event.data);
    } catch (e) {
      const { message } = errorOf(e);
      scope.postMessage({ protocol: PROTOCOL, type: "refused", message } satisfies Response, []);
      return;
    }
    handle(request);
  });
  scope.postMessage({ protocol: PROTOCOL, type: "hello" } satisfies Response, []);
}

function errorOf(e: unknown): RuntimeError {
  if (e instanceof RuntimeFailure) return e.error;
  const text = e instanceof Error ? `${e.name}: ${e.message}` : "unknown error";
  return { code: "kernel-threw", message: text.slice(0, 300) };
}
