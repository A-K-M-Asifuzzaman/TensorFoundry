import type { Streams } from "./streams";

/**
 * Data that can be copied, sent to another thread and compared bit for bit: no functions, class
 * instances, Map, Set, Date or undefined. Values of a kernel are finite; an undefined quantity is
 * `null`, never NaN.
 */
export type Plain =
  null | boolean | number | string | Float64Array | Uint32Array | readonly Plain[] | PlainObject;
export type PlainObject = { readonly [key: string]: Plain };

/** One thing that happened in a step, named by the equation term and the code line it belongs to. */
export type KernelEvent = {
  readonly term: string;
  readonly line: string;
  readonly values: Readonly<Record<string, number | null>>;
};

/** Numbers to plot for a step. The keys never change during a run. `null` means "not defined". */
export type Metrics = Readonly<Record<string, number | null>>;
export type Summary = Readonly<Record<string, number | string | null>>;

/**
 * An algorithm that the runtime can run, stop, replay and check. See docs/kernel-development.md.
 *
 * Every function is pure. It reads nothing but its arguments, changes nothing but the streams, and
 * keeps nothing between calls. Use `type`, not `interface`, for Config and State.
 */
export interface Kernel<
  Config extends PlainObject = PlainObject,
  State extends PlainObject = PlainObject,
> {
  /** "PL-04" */
  readonly id: string;
  /** Changes whenever any output can change. */
  readonly version: string;
  /** Returns a checked copy, or throws a ConfigError that names the field. */
  parseConfig(value: unknown): Config;
  /** Number of data points that `init` creates, for the limit of the runtime. */
  dataPoints?(config: Config): number;
  init(config: Config, streams: Streams): State;
  /** The next state as a new object. `done` means that the algorithm has finished. */
  step(
    state: State,
    config: Config,
    streams: Streams,
  ): { state: State; events: readonly KernelEvent[]; done: boolean };
  metrics(state: State, config: Config): Metrics;
  /** The result in a few values. `failed` tells that the next step was not finite. */
  summary(state: State, config: Config, failed: boolean): Summary;
}
