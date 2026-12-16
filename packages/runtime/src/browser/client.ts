import type {
  Kernel,
  KernelEvent,
  PlainObject,
  StreamStates,
  Summary,
} from "@tensorfoundry/kernels";
import {
  type Command,
  can,
  isBusy,
  PROTOCOL,
  parseResponse,
  type Request,
  type Response,
  type RuntimeError,
  RuntimeFailure,
  type Status,
  type Timing,
  type TraceInfo,
} from "../core";

/** The part of a Worker that is used, so that a test can stand in for it. */
export type WorkerLike = {
  postMessage(message: unknown): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};

/** What to draw. A new object for each change, so it can be compared by identity. */
export type SessionView = {
  readonly status: Status;
  /** Number of the experiment. It changes with `init` and `reset`. */
  readonly run: number;
  readonly kernel: { readonly id: string; readonly version: string } | null;
  readonly config: PlainObject | null;
  readonly seed: number;
  readonly step: number;
  readonly furthest: number;
  readonly columns: readonly string[];
  /** Metrics of steps 0 to `furthest`, one row for each. NaN means "not defined". */
  readonly rows: Float64Array;
  readonly state: PlainObject | null;
  readonly summary: Summary | null;
  readonly events: readonly KernelEvent[];
  readonly streams: StreamStates | null;
  readonly trace: TraceInfo;
  readonly timing: Timing;
  readonly error: RuntimeError | null;
  /** How often a worker had to be replaced. */
  readonly replaced: number;
};

/** Before there is an experiment, and on a server. */
export const EMPTY: SessionView = {
  status: "idle",
  run: 0,
  kernel: null,
  config: null,
  seed: 0,
  step: 0,
  furthest: 0,
  columns: [],
  rows: new Float64Array(0),
  state: null,
  summary: null,
  events: [],
  streams: null,
  trace: { snapshots: 0, bytes: 0, spacing: 1 },
  timing: { computeMs: 0, chunks: 0, longestChunkMs: 0 },
  error: null,
  replaced: 0,
};

export type SessionOptions = {
  /** A worker that does not answer `init` or `cancel` in this time is replaced. */
  readonly answerMs?: number;
  /** Time to load and start the worker file. */
  readonly startMs?: number;
  /** Calls a function before the next frame is drawn. */
  readonly nextFrame?: (draw: () => void) => void;
};

type Body = Request extends infer R
  ? R extends Request
    ? Omit<R, "protocol" | "run" | "request">
    : never
  : never;

/**
 * One experiment at a time, computed in a worker. The page calls the commands and draws `view`.
 *
 * Each command returns false, and changes nothing, if the state machine does not allow it. Answers
 * are matched by worker, run and request, so whatever an old worker, an old run or an overtaken
 * request still sends cannot change what is shown.
 *
 * A message that breaks the protocol is never used, not even in part. If no answer is awaited,
 * nothing else happens. Otherwise it may have been that answer, so the worker is replaced; the last
 * valid step stays on the page.
 */
export class Session {
  readonly #createWorker: () => WorkerLike;
  readonly #options: Required<SessionOptions>;
  readonly #listeners = new Set<() => void>();
  #worker: WorkerLike | null = null;
  #ready = false; // the worker has said hello
  #run = 0;
  #request = 0;
  #now: SessionView = EMPTY; // newest
  #view: SessionView = EMPTY; // as last drawn
  #buffer = new Float64Array(0);
  #framePending = false;
  #nextSeek: number | null = null;
  #answeredRun = 0; // the newest run that a worker has begun
  #retriedRun = 0; // the newest run whose `init` was sent to a second worker
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(createWorker: () => WorkerLike, options: SessionOptions = {}) {
    this.#createWorker = createWorker;
    this.#options = {
      answerMs: 500,
      startMs: 10_000,
      nextFrame: (draw) => requestAnimationFrame(draw),
      ...options,
    };
  }

  /** The state to draw. It changes at most once in a frame. */
  get view(): SessionView {
    return this.#view;
  }

  /** Bound, so that it can be handed to React as it is. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** @throws ConfigError if the configuration is invalid; the current experiment then stays */
  init(kernel: Kernel, config: unknown, seed: number): boolean {
    if (!this.#can("init")) return false;
    const checked = kernel.parseConfig(config);
    this.#begin({ id: kernel.id, version: kernel.version }, checked, seed);
    return true;
  }

  /** The same configuration and seed again from step 0, with an empty trace. */
  reset(): boolean {
    const { kernel, config, seed } = this.#now;
    if (!this.#can("reset") || !kernel || !config) return false;
    this.#begin(kernel, config, seed);
    return true;
  }

  step(count = 1): boolean {
    if (!Number.isInteger(count) || count < 1 || !this.#can("step")) return false;
    this.#send({ type: "step", count }, "running");
    return true;
  }

  run(): boolean {
    if (!this.#can("run")) return false;
    this.#send({ type: "run" }, "running");
    return true;
  }

  /** Stops after the chunk that is running. The last completed step is shown. */
  pause(): boolean {
    if (!this.#can("pause")) return false;
    this.#send({ type: "pause" }, "pausing");
    return true;
  }

  /** Goes to a computed step. While one seek is under way only the newest wish is remembered. */
  seek(step: number): boolean {
    if (!Number.isInteger(step) || step < 0 || step > this.#now.furthest) return false;
    if (!this.#can("seek")) return false;
    if (this.#now.status === "seeking") this.#nextSeek = step;
    else this.#send({ type: "seek", step }, "seeking");
    return true;
  }

  /** Ends the run and keeps its completed steps. A worker that does not react is replaced. */
  cancel(): boolean {
    if (!this.#can("cancel")) return false;
    this.#send({ type: "cancel" }, "cancelling");
    this.#watch(this.#options.answerMs);
    return true;
  }

  /** Frees the worker at once. The session cannot be used afterwards. */
  dispose(): void {
    this.#dropWorker();
    this.#now = this.#view = { ...EMPTY, status: "disposed", run: this.#run };
    this.#listeners.clear();
  }

  #can(command: Command): boolean {
    return can(this.#now.status, command);
  }

  #begin(kernel: { id: string; version: string }, config: PlainObject, seed: number): void {
    this.#run++;
    this.#buffer = new Float64Array(0);
    const { replaced } = this.#now;
    this.#now = { ...EMPTY, run: this.#run, kernel, config, seed, replaced };
    this.#sendInit();
  }

  #sendInit(): void {
    const { kernel, config, seed } = this.#now;
    if (!kernel || !config) return;
    if (!this.#worker && !this.#startWorker()) return;
    const { id, version } = kernel;
    this.#send({ type: "init", kernel: id, version, config, seed }, "initializing");
    this.#watch(this.#ready ? this.#options.answerMs : this.#options.startMs);
  }

  #send(body: Body, status: Status): void {
    this.#request++;
    this.#nextSeek = null;
    this.#post(body, this.#request);
    this.#update({ status, error: null });
  }

  #post(body: Body, request: number): void {
    this.#worker?.postMessage({ protocol: PROTOCOL, run: this.#run, request, ...body });
  }

  #update(change: Partial<SessionView>): void {
    this.#now = { ...this.#now, ...change };
    if (this.#framePending) return;
    this.#framePending = true;
    this.#options.nextFrame(() => {
      this.#framePending = false;
      if (this.#now.status === "disposed") return;
      this.#view = this.#now;
      for (const listener of this.#listeners) listener();
    });
  }

  #startWorker(): boolean {
    this.#ready = false;
    try {
      const worker = this.#createWorker();
      this.#worker = worker;
      // A callback of a worker that was replaced finds that it is not the current one any more.
      const current = (act: () => void) => () => {
        if (this.#worker === worker) act();
      };
      worker.onmessage = (event) => current(() => this.#receive(event.data))();
      worker.onmessageerror = current(() => this.#distrust("a message could not be read"));
      worker.onerror = (event) => {
        event.preventDefault?.();
        current(() => this.#lost("the worker stopped with an error"))();
      };
      return true;
    } catch {
      this.#failStart();
      return false;
    }
  }

  #failStart(): void {
    this.#dropWorker();
    this.#update({
      status: "failed",
      error: { code: "worker-start", message: "the computation could not be started" },
    });
  }

  #dropWorker(): void {
    clearTimeout(this.#timer);
    const worker = this.#worker;
    this.#worker = null;
    if (!worker) return;
    worker.onmessage = null;
    worker.onmessageerror = null;
    worker.onerror = null;
    worker.terminate();
  }

  #watch(ms: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      // If the page itself was blocked, the answer may be waiting behind this timer. Let it in.
      this.#timer = setTimeout(() => this.#lost("the worker did not answer in time"), 10);
    }, ms);
  }

  /** A message was damaged, or answers a question that nobody asked. */
  #distrust(problem: string): void {
    if (isBusy(this.#now.status)) this.#lost(problem);
  }

  /**
   * Replaces the worker. The last valid step and the charted values stay. The trace was in the old
   * worker, so no other step can be shown and the run cannot go on.
   */
  #lost(message: string): void {
    const initializing = this.#now.status === "initializing";
    if (!this.#ready && initializing) {
      this.#failStart();
      return;
    }
    const started = this.#ready;
    this.#dropWorker();
    // A worker that never started would fail in the same way again. The next `init` tries anew.
    if (started && !this.#startWorker()) return;
    const replaced = this.#now.replaced + 1;
    if (initializing && this.#answeredRun !== this.#run && this.#retriedRun !== this.#run) {
      // The old worker was still busy with the experiment before this one. Try once more.
      this.#retriedRun = this.#run;
      this.#update({ replaced });
      this.#sendInit();
      return;
    }
    this.#update({
      status: "interrupted",
      replaced,
      error: { code: "worker-lost", message },
    });
  }

  #receive(data: unknown): void {
    let message: Response;
    try {
      message = parseResponse(data);
    } catch (e) {
      this.#distrust(e instanceof RuntimeFailure ? e.message : "a message could not be read");
      return;
    }
    if (message.type === "hello") {
      this.#ready = true;
      if (this.#now.status === "initializing") this.#watch(this.#options.answerMs);
      return;
    }
    if (message.type === "refused") {
      this.#distrust(message.message);
      return;
    }
    if (message.run > this.#run || message.request > this.#request) {
      this.#distrust("an answer to a request that was never made");
      return;
    }
    if (message.run !== this.#run) return; // an experiment that has been replaced
    const newest = message.request === this.#request;

    // A worker sends each step once and in order, whichever request it belongs to.
    const { columns, furthest, trace, timing } = message;
    const known = this.#now.rows.length;
    const at = message.from * columns.length;
    if (at !== known || (known > 0 && columns.join() !== this.#now.columns.join())) {
      if (newest) this.#distrust(at > known ? "steps are missing" : "known steps were sent again");
      return;
    }
    this.#answeredRun = message.run;
    const rows = this.#append(at, message.rows);
    const result = { columns, furthest, rows, trace, timing };
    if (isBusy(message.status)) {
      this.#post({ type: "ack" }, message.request);
      if (newest) clearTimeout(this.#timer);
      // A pause or a cancel may be on its way already. Then only the new steps are of use.
      const { step, state, summary, events, streams } = message;
      this.#update(newest ? { ...result, step, state, summary, events, streams } : result);
      return;
    }
    if (!newest) {
      this.#update(result); // the steps are valid, but a newer request decides what to show
      return;
    }
    clearTimeout(this.#timer);
    const { status, step, state, summary, events, streams, error } = message;
    this.#update({ ...result, status, step, state, summary, events, streams, error });
    const next = this.#nextSeek;
    this.#nextSeek = null;
    if (next !== null && next !== step) this.seek(next);
  }

  /** Adds rows at a place in the buffer, and returns all rows. Old views keep their own length. */
  #append(at: number, rows: Float64Array): Float64Array {
    const length = Math.max(this.#now.rows.length, at + rows.length);
    if (length > this.#buffer.length) {
      const larger = new Float64Array(Math.max(length, 2 * this.#buffer.length));
      larger.set(this.#buffer);
      this.#buffer = larger;
    }
    this.#buffer.set(rows, at);
    return this.#buffer.subarray(0, length);
  }
}
