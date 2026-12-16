import {
  ConfigError,
  createStreams,
  type Kernel,
  type KernelEvent,
  type Plain,
  type PlainObject,
  restoreStreams,
  type StreamStates,
  type Streams,
  type Summary,
  streamStates,
} from "@tensorfoundry/kernels";
import { eventsProblem, valuesProblem } from "./contract";
import { type RuntimeError, RuntimeFailure } from "./errors";
import { LIMITS, type Limits } from "./limits";
import type { Status } from "./machine";
import { deepCopy, findNonFinite, sameBits } from "./plain";
import { type Snapshot, Trace } from "./trace";

type End = "completed" | "stopped" | "limited" | "failed";

/** What an experiment shows between two steps. It shares nothing with the experiment. */
export type View = {
  readonly status: Extract<Status, "ready" | "paused" | End>;
  readonly step: number;
  readonly furthest: number;
  readonly state: PlainObject;
  readonly summary: Summary;
  readonly events: readonly KernelEvent[];
  readonly streams: StreamStates;
  readonly error: RuntimeError | null;
};

/**
 * One run of a kernel: single steps, replay and the trace. It has no clock and no thread. Whoever
 * drives it calls `advance` as often as time allows, and may stop between any two steps.
 *
 * A step counts only when it is complete: if the kernel throws or returns something that breaks its
 * contract, the state and the random streams stay as they were after the last good step.
 */
export class Experiment {
  readonly kernel: Kernel;
  readonly config: PlainObject;
  readonly seed: number;
  readonly columns: readonly string[];
  readonly trace: Trace;
  readonly #limits: Limits;
  #state: PlainObject;
  #streams: Streams;
  #events: readonly KernelEvent[] = [];
  #step = 0;
  #furthest = 0;
  #end: End | null = null;
  #error: RuntimeError | null = null;

  /** @throws RuntimeFailure if the configuration is refused or step 0 cannot be computed */
  constructor(kernel: Kernel, config: unknown, seed: number, limits: Limits = LIMITS) {
    this.kernel = kernel;
    this.#limits = limits;
    this.seed = seed;
    try {
      this.config = deepCopy(kernel.parseConfig(config));
      const points = kernel.dataPoints?.(this.config) ?? 0;
      if (!(points <= limits.dataPoints)) {
        throw new RuntimeFailure("over-limit", `at most ${limits.dataPoints} data points`);
      }
      this.#streams = createStreams(seed);
      this.#state = kernel.init(this.config, this.#streams);
      const metrics = this.#check(this.#state, [], 0);
      this.columns = Object.freeze(Object.keys(metrics));
      this.trace = new Trace(this.columns.length, limits);
      this.trace.writeRow(0, this.#row(metrics));
      this.trace.offer(0, () => this.#snapshot());
    } catch (e) {
      if (e instanceof ConfigError) {
        throw new RuntimeFailure("invalid-config", e.message, { field: e.field });
      }
      throw asFailure(e, 0);
    }
  }

  get step(): number {
    return this.#step;
  }
  /** The last step that was computed. */
  get furthest(): number {
    return this.#furthest;
  }

  get status(): View["status"] {
    // Other ends close the run; after `completed` one may look back and go on again.
    if (this.#end && (this.#end !== "completed" || this.#step === this.#furthest)) return this.#end;
    return this.#furthest === 0 ? "ready" : "paused";
  }

  /** Computes the next step. Returns false, and changes nothing, if there is none. */
  advance(): boolean {
    if (this.#end && this.#step === this.#furthest) return false;
    const before = streamStates(this.#streams);
    const step = this.#step + 1;
    try {
      const next = this.kernel.step(this.#state, this.config, this.#streams);
      const row = this.#row(this.#check(next.state, next.events, step));
      if (step > this.#furthest) this.trace.writeRow(step, row);
      else this.#compare(step, row);
      this.#state = next.state;
      this.#events = next.events;
      this.#step = step;
      if (step > this.#furthest) {
        this.#furthest = step;
        if (next.done) this.#end = "completed";
        else if (step >= this.#limits.steps) this.limit("step-limit");
      }
      this.trace.offer(step, () => this.#snapshot());
      return true;
    } catch (e) {
      const { error } = asFailure(e, step);
      // The step may be complete and only its snapshot too large. Then the step stays.
      if (this.#step !== step) this.#streams = restoreStreams(before);
      this.#end = "failed";
      this.#error = error;
      return false;
    }
  }

  /**
   * Goes to the nearest known state at or before a step. `advance` then leads exactly to it: the
   * random streams are restored as well, so nothing is drawn twice and nothing is skipped. If that
   * fails, the experiment stays where it is.
   */
  rewind(target: number): void {
    if (!Number.isInteger(target) || target < 0 || target > this.#furthest) {
      throw new RuntimeFailure("invalid-message", `seek needs a step from 0 to ${this.#furthest}`);
    }
    const snapshot = this.trace.nearest(target);
    if (this.#step <= target && this.#step >= (snapshot?.step ?? 0)) return;
    if (snapshot && this.#restore(snapshot)) return;
    const streams = createStreams(this.seed);
    let state: PlainObject;
    try {
      state = this.kernel.init(this.config, streams);
      this.#compare(0, this.#row(this.#check(state, [], 0)));
    } catch (e) {
      throw asFailure(e, 0);
    }
    this.trace.discard();
    this.#streams = streams;
    this.#state = state;
    this.#step = 0;
    this.#events = [];
    this.trace.offer(0, () => this.#snapshot());
  }

  /** Ends the run. The completed steps stay. */
  stop(): void {
    this.#end ??= "stopped";
  }

  limit(code: "step-limit" | "time-limit"): void {
    if (this.#end) return;
    this.#end = "limited";
    const text = code === "step-limit" ? "the limit of steps" : "the limit of computing time";
    this.#error = { code, message: `the run reached ${text}`, step: this.#furthest };
  }

  view(): View {
    const summary = this.#summary(); // first, because a broken one ends the run
    return {
      status: this.status,
      step: this.#step,
      furthest: this.#furthest,
      state: deepCopy(this.#state),
      summary,
      events: deepCopy<Plain>(this.#events) as unknown as readonly KernelEvent[],
      streams: streamStates(this.#streams),
      error: this.#error && { ...this.#error },
    };
  }

  #summary(): Summary {
    const failed = this.#end === "failed" && this.#step === this.#furthest;
    try {
      const summary = this.kernel.summary(
        this.#state,
        this.config,
        failed && this.#error?.code === "not-finite",
      );
      const problem = valuesProblem(summary, "summary", true);
      if (problem) throw new RuntimeFailure("kernel-threw", problem, { step: this.#step });
      const bad = findNonFinite(summary, "summary");
      if (bad) throw notFinite(bad, this.#step);
      return { ...summary };
    } catch (e) {
      this.#end = "failed";
      this.#error ??= asFailure(e, this.#step).error;
      return {};
    }
  }

  /** The metrics of a step that keeps the contract. Throws for any other step. */
  #check(state: PlainObject, events: readonly KernelEvent[], step: number) {
    const metrics = this.kernel.metrics(state, this.config);
    const problem = valuesProblem(metrics, "metrics") ?? eventsProblem(events);
    if (problem) throw new RuntimeFailure("kernel-threw", problem, { step });
    const bad =
      findNonFinite(state, "state") ??
      findNonFinite(metrics, "metrics") ??
      findNonFinite(events as unknown as Plain, "events");
    if (bad) throw notFinite(bad, step);
    return metrics;
  }

  #compare(step: number, row: readonly number[]): void {
    if (this.trace.sameRow(step, row)) return;
    throw new RuntimeFailure("not-reproducible", "a replayed step gave another result", { step });
  }

  #row(metrics: Readonly<Record<string, number | null>>): number[] {
    const names = this.columns ?? Object.keys(metrics);
    if (Object.keys(metrics).join() !== names.join()) {
      throw new RuntimeFailure("kernel-threw", "the kernel changed the names of its metrics");
    }
    return names.map((name) => metrics[name] ?? Number.NaN);
  }

  #snapshot(): Snapshot {
    return {
      snapshotSchema: "tf-snapshot/1",
      kernel: { id: this.kernel.id, version: this.kernel.version },
      config: this.config,
      seed: this.seed,
      step: this.#step,
      state: deepCopy(this.#state),
      rngStates: streamStates(this.#streams),
      events: deepCopy<Plain>(this.#events) as unknown as readonly KernelEvent[],
    };
  }

  /** False if the snapshot is damaged or belongs to something else. Nothing is changed then. */
  #restore(s: Snapshot): boolean {
    try {
      const fits =
        s.snapshotSchema === "tf-snapshot/1" &&
        s.kernel.id === this.kernel.id &&
        s.kernel.version === this.kernel.version &&
        s.seed === this.seed &&
        Number.isInteger(s.step) &&
        s.step >= 0 &&
        s.step <= this.#furthest &&
        sameBits(s.config, this.config) &&
        findNonFinite(s.state, "state") === null;
      if (!fits) return false;
      const streams = restoreStreams(s.rngStates);
      this.#state = deepCopy(s.state);
      this.#streams = streams;
      this.#step = s.step;
      this.#events = s.events;
      return true;
    } catch {
      return false;
    }
  }
}

function notFinite(where: string, step: number): RuntimeFailure {
  return new RuntimeFailure("not-finite", `${where} is not finite`, { step });
}

function asFailure(e: unknown, step: number): RuntimeFailure {
  if (e instanceof RuntimeFailure) return e;
  const text = e instanceof Error ? `${e.name}: ${e.message}` : "unknown error";
  return new RuntimeFailure("kernel-threw", text, { step });
}
