/**
 * Messages between the interface and the worker. Both sides check what they receive: the two can
 * come from different versions, and a damaged message must not become a wrong result.
 *
 * `run` numbers experiments and `request` numbers requests. Every request gets exactly one final
 * answer that repeats both, unless a later request replaced it. While the worker computes it sends
 * at most one `state` message with a busy status until the interface acknowledges it.
 */
import {
  type KernelEvent,
  type PlainObject,
  restoreStreams,
  type StreamStates,
  type Summary,
} from "@tensorfoundry/kernels";
import { eventsProblem, MOST_COLUMNS, valuesProblem } from "./contract";
import { ERROR_CODES, type RuntimeError, RuntimeFailure } from "./errors";
import type { Status } from "./machine";
import { findNonFinite } from "./plain";

export const PROTOCOL = 1;
const MOST_STEPS = 1_000_000; // far above any limit; keeps numbers sane

/** What a worker can say about itself. The other statuses exist only on the page. */
const REPORTED = [
  "initializing",
  "ready",
  "paused",
  "running",
  "seeking",
  "completed",
  "stopped",
  "limited",
  "failed",
] as const satisfies readonly Status[];

type Head = { readonly protocol: typeof PROTOCOL; readonly run: number; readonly request: number };
export type Request = Head &
  (
    | {
        readonly type: "init";
        readonly kernel: string;
        readonly version: string;
        readonly config: PlainObject;
        readonly seed: number;
      }
    | { readonly type: "step"; readonly count: number }
    | { readonly type: "seek"; readonly step: number }
    | { readonly type: "run" | "pause" | "cancel" | "ack" }
  );

export type TraceInfo = {
  readonly snapshots: number;
  readonly bytes: number;
  readonly spacing: number;
};
/** Measured by the worker for the last run, seek or step. */
export type Timing = {
  readonly computeMs: number;
  readonly chunks: number;
  readonly longestChunkMs: number;
};

export type StateMessage = Head & {
  readonly type: "state";
  readonly status: (typeof REPORTED)[number];
  readonly step: number;
  readonly furthest: number;
  readonly columns: readonly string[];
  /** Metrics of the steps from `from`, one row for each step. NaN means "not defined". */
  readonly from: number;
  readonly rows: Float64Array<ArrayBuffer>;
  readonly state: PlainObject | null;
  readonly summary: Summary | null;
  readonly events: readonly KernelEvent[];
  readonly streams: StreamStates | null;
  readonly trace: TraceInfo;
  readonly timing: Timing;
  readonly error: RuntimeError | null;
};
export type Response =
  | { readonly protocol: typeof PROTOCOL; readonly type: "hello" }
  | { readonly protocol: typeof PROTOCOL; readonly type: "refused"; readonly message: string }
  | StateMessage;

function refuse(what: string): never {
  throw new RuntimeFailure("invalid-message", `invalid message: ${what}`);
}

type Fields<K extends string> = Readonly<Record<K, unknown>>;

function object<K extends string>(value: unknown, what: string, keys: readonly K[]): Fields<K> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) refuse(what);
  const found = Object.keys(value);
  if (found.length !== keys.length || !keys.every((key) => Object.hasOwn(value, key))) {
    refuse(`fields of ${what}`);
  }
  return value as Fields<K>;
}

function whole(value: unknown, what: string, min: number, max: number): number {
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) refuse(what);
  return value as number;
}

function text(value: unknown, what: string, most: number): string {
  if (typeof value !== "string" || value.length > most) refuse(what);
  return value;
}

function finite(value: unknown, what: string): number {
  if (typeof value !== "number" || !(value >= 0 && value < Number.POSITIVE_INFINITY)) refuse(what);
  return value;
}

function typeOf(value: unknown): unknown {
  return typeof value === "object" && value !== null ? (value as { type?: unknown }).type : null;
}

const HEAD = ["protocol", "type", "run", "request"] as const;

function head(m: Fields<(typeof HEAD)[number]>): Head {
  if (m.protocol !== PROTOCOL) refuse("protocol version");
  return {
    protocol: PROTOCOL,
    run: whole(m.run, "run", 1, Number.MAX_SAFE_INTEGER),
    request: whole(m.request, "request", 1, Number.MAX_SAFE_INTEGER),
  };
}

export function parseRequest(value: unknown): Request {
  const type = typeOf(value);
  switch (type) {
    case "init": {
      const m = object(value, "init", [...HEAD, "kernel", "version", "config", "seed"]);
      if (typeof m.config !== "object" || m.config === null || Array.isArray(m.config)) {
        refuse("config");
      }
      return {
        ...head(m),
        type,
        kernel: text(m.kernel, "kernel", 64),
        version: text(m.version, "version", 32),
        config: m.config as PlainObject, // checked by the kernel itself
        seed: whole(m.seed, "seed", 0, 0xffffffff),
      };
    }
    case "step": {
      const m = object(value, "step", [...HEAD, "count"]);
      return { ...head(m), type, count: whole(m.count, "count", 1, MOST_STEPS) };
    }
    case "seek": {
      const m = object(value, "seek", [...HEAD, "step"]);
      return { ...head(m), type, step: whole(m.step, "step", 0, MOST_STEPS) };
    }
    case "run":
    case "pause":
    case "cancel":
    case "ack":
      return { ...head(object(value, type, HEAD)), type };
    default:
      return refuse("type");
  }
}

const STATE_KEYS = [
  ...HEAD,
  "status",
  "step",
  "furthest",
  "columns",
  "from",
  "rows",
  "state",
  "summary",
  "events",
  "streams",
  "trace",
  "timing",
  "error",
] as const;

export function parseResponse(value: unknown): Response {
  const type = typeOf(value);
  if (type === "hello") {
    const m = object(value, "hello", ["protocol", "type"]);
    if (m.protocol !== PROTOCOL) refuse("protocol version");
    return { protocol: PROTOCOL, type };
  }
  if (type === "refused") {
    const m = object(value, "refused", ["protocol", "type", "message"]);
    if (m.protocol !== PROTOCOL) refuse("protocol version");
    return { protocol: PROTOCOL, type, message: text(m.message, "message", 400) };
  }
  if (type !== "state") return refuse("type");

  const m = object(value, "state", STATE_KEYS);
  const status = REPORTED.find((s) => s === m.status) ?? refuse("status");
  const furthest = whole(m.furthest, "furthest", 0, MOST_STEPS);
  const from = whole(m.from, "from", 0, furthest + 1);
  if (!Array.isArray(m.columns) || m.columns.length > MOST_COLUMNS) refuse("columns");
  const columns = (m.columns as unknown[]).map((name) => text(name, "column", 64));
  if (new Set(columns).size !== columns.length) refuse("columns");
  if (!(m.rows instanceof Float64Array)) refuse("rows");
  if (m.rows.length !== (furthest + 1 - from) * columns.length) refuse("length of rows");
  if (m.rows.some((v) => Math.abs(v) === Number.POSITIVE_INFINITY))
    refuse("infinite number in rows");
  const trace = object(m.trace, "trace", ["snapshots", "bytes", "spacing"]);
  const timing = object(m.timing, "timing", ["computeMs", "chunks", "longestChunkMs"]);
  const problem =
    (m.summary === null ? null : valuesProblem(m.summary, "summary", true)) ??
    eventsProblem(m.events);
  if (problem) refuse(problem);
  return {
    ...head(m),
    type,
    status,
    step: whole(m.step, "step", 0, furthest),
    furthest,
    columns,
    from,
    rows: m.rows as Float64Array<ArrayBuffer>,
    state: plain(m.state, "state") as PlainObject | null,
    summary: plain(m.summary, "summary") as Summary | null,
    events: plain(m.events, "events") as KernelEvent[],
    streams: streams(m.streams),
    trace: {
      snapshots: whole(trace.snapshots, "snapshots", 0, MOST_STEPS),
      bytes: whole(trace.bytes, "bytes", 0, Number.MAX_SAFE_INTEGER),
      spacing: whole(trace.spacing, "spacing", 1, Number.MAX_SAFE_INTEGER),
    },
    timing: {
      computeMs: finite(timing.computeMs, "computeMs"),
      chunks: whole(timing.chunks, "chunks", 0, Number.MAX_SAFE_INTEGER),
      longestChunkMs: finite(timing.longestChunkMs, "longestChunkMs"),
    },
    error: parseError(m.error),
  };
}

/** Plain data of finite numbers, or null. A state may be nested, but nothing else may hide in it. */
function plain(value: unknown, what: string): unknown {
  if (typeof value !== "object" || (what === "state" && isList(value))) refuse(what);
  let bad: string | null;
  try {
    bad = findNonFinite(value as PlainObject, what);
  } catch {
    return refuse(`${what} is not plain data`); // or nested so deeply that the stack is too small
  }
  if (bad) refuse(`${bad} is not finite`);
  return value;
}

const isList = (value: unknown) => Array.isArray(value) || ArrayBuffer.isView(value);

function streams(value: unknown): StreamStates | null {
  if (value === null) return null;
  try {
    restoreStreams(value);
  } catch {
    refuse("streams");
  }
  return value as StreamStates;
}

function parseError(value: unknown): RuntimeError | null {
  if (value === null) return null;
  const optional = (["field", "step"] as const).filter(
    (key) => typeof value === "object" && Object.hasOwn(value, key),
  );
  const e = object(value, "error", ["code", "message", ...optional]);
  return {
    code: ERROR_CODES.find((code) => code === e.code) ?? refuse("error code"),
    message: text(e.message, "error message", 300),
    ...(optional.includes("field") ? { field: text(e.field, "error field", 64) } : {}),
    ...(optional.includes("step") ? { step: whole(e.step, "error step", 0, MOST_STEPS) } : {}),
  };
}
