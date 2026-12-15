import type { KernelEvent, PlainObject, StreamStates } from "@tensorfoundry/kernels";
import { RuntimeFailure } from "./errors";
import type { Limits } from "./limits";
import { byteSize } from "./plain";

/** Everything that decides the next step. It stays in memory: it is never exported or imported. */
export type Snapshot = {
  readonly snapshotSchema: "tf-snapshot/1";
  readonly kernel: { readonly id: string; readonly version: string };
  readonly config: PlainObject;
  readonly seed: number;
  readonly step: number;
  /** A deep copy, never a reference to live state. */
  readonly state: PlainObject;
  readonly rngStates: StreamStates;
  /** What happened in this step. It is shown, but has no influence on the next step. */
  readonly events: readonly KernelEvent[];
};

const STREAM_BYTES = 3 * 4 * 8;

/**
 * Snapshots of some steps, plus the metrics of every step for the charts.
 *
 * A snapshot is kept for each multiple of `spacing`. When the budget is full, `spacing` doubles and
 * the snapshots in between are dropped, so step 0 always stays and a seek recomputes fewer than
 * `spacing` steps.
 */
export class Trace {
  readonly #limits: Limits;
  readonly #columns: number;
  readonly #kept: { snapshot: Snapshot; bytes: number }[] = [];
  #snapshotBytes = 0;
  #rows: Float64Array;
  #spacing = 1;

  constructor(columns: number, limits: Limits) {
    this.#limits = limits;
    this.#columns = columns;
    this.#rows = new Float64Array(columns * 16);
  }

  /** Counted bytes. See `byteSize` for what cannot be counted. */
  get bytes(): number {
    return this.#snapshotBytes + this.#rows.byteLength;
  }
  get count(): number {
    return this.#kept.length;
  }
  get spacing(): number {
    return this.#spacing;
  }

  /** Keeps the snapshot if its step is due. `make` runs only then, because copying costs time. */
  offer(step: number, make: () => Snapshot): void {
    const last = this.#kept.at(-1)?.snapshot.step ?? -1;
    if (step <= last || step % this.#spacing !== 0) return;
    const snapshot = make();
    const bytes = byteSize(snapshot.state) + byteSize(snapshot.events) + STREAM_BYTES;
    if (bytes + this.#rows.byteLength > this.#limits.traceBytes) {
      throw new RuntimeFailure(
        "over-limit",
        `the state of one step needs ${bytes} bytes, and the trace may use ${this.#limits.traceBytes}`,
        { step },
      );
    }
    while (
      this.bytes + bytes > this.#limits.traceBytes ||
      this.#kept.length >= this.#limits.snapshots
    ) {
      if (this.#kept.length <= 1) return; // step 0 and this one do not fit together
      this.#thin();
    }
    if (step % this.#spacing !== 0) return;
    this.#kept.push({ snapshot, bytes });
    this.#snapshotBytes += bytes;
  }

  #thin(): void {
    this.#spacing *= 2;
    const keep = this.#kept.filter(({ snapshot }) => snapshot.step % this.#spacing === 0);
    this.#kept.splice(0, this.#kept.length, ...keep);
    this.#snapshotBytes = keep.reduce((sum, { bytes }) => sum + bytes, 0);
  }

  /** The newest snapshot at or before a step. */
  nearest(step: number): Snapshot | undefined {
    return this.#kept.findLast(({ snapshot }) => snapshot.step <= step)?.snapshot;
  }

  /** Forgets the snapshots, because one cannot be trusted. The metrics stay to check the replay. */
  discard(): void {
    this.#kept.length = 0;
    this.#snapshotBytes = 0;
  }

  /** Stores the metrics of a step. NaN stands for "not defined". */
  writeRow(step: number, row: readonly number[]): void {
    const end = (step + 1) * this.#columns;
    if (end > this.#rows.length) {
      const most = (this.#limits.steps + 1) * this.#columns;
      const larger = new Float64Array(Math.max(end, Math.min(most, 2 * this.#rows.length)));
      larger.set(this.#rows);
      this.#rows = larger;
      while (this.bytes > this.#limits.traceBytes && this.#kept.length > 1) this.#thin();
    }
    this.#rows.set(row, step * this.#columns);
  }

  sameRow(step: number, row: readonly number[]): boolean {
    const start = step * this.#columns;
    return row.every((value, i) => Object.is(value, this.#rows[start + i]));
  }

  /** A copy of the metrics from one step to another, both included. */
  rows(from: number, to: number): Float64Array<ArrayBuffer> {
    return new Float64Array(this.#rows.subarray(from * this.#columns, (to + 1) * this.#columns));
  }
}
