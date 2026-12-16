/**
 * `tf-experiment/1`: an experiment as a file.
 *
 * A record holds what is needed to run the experiment again. It is data and is never executed. It
 * has no field for a name, an account, a date or free text, so it cannot carry them by accident.
 * Everything in an imported record is untrusted: values are checked here, the configuration by the
 * kernel, and the summary counts for nothing until the run has been computed again.
 *
 * Names follow three rules. An object has exactly the fields that are listed here, or, in `config`
 * and `summary`, short names of letters and digits. No name may appear twice in one object. No name
 * may be one that JavaScript gives a meaning to, see RESERVED.
 */
import { ConfigError, type Kernel, type Summary } from "@tensorfoundry/kernels";
import type { Prediction } from "./prediction";

export const RECORD_SCHEMA = "tf-experiment/1";
export const MAX_RECORD_BYTES = 1_000_000;
const MAX_DEPTH = 4;
const MAX_FIELDS = 32;
const MAX_TEXT = 64;
/** Everything that each object inherits, and `prototype`. A lookup with such a name finds a function. */
const RESERVED: ReadonlySet<string> = new Set([
  "__defineGetter__",
  "__defineSetter__",
  "__lookupGetter__",
  "__lookupSetter__",
  "__proto__",
  "constructor",
  "hasOwnProperty",
  "isPrototypeOf",
  "propertyIsEnumerable",
  "prototype",
  "toLocaleString",
  "toString",
  "valueOf",
]);

export const LABELS = ["computed", "precomputed", "illustrative"] as const;
export const ENGINES = ["chromium", "firefox", "webkit", "other"] as const;
const DATASETS = ["none", "generated", "file"] as const;
const MODES = ["prediction", "exploration"] as const;
const ENDS = ["completed", "stopped", "limited", "failed"] as const;

type Flat = Readonly<Record<string, number | string | boolean | null>>;
export type ExperimentRecord = {
  readonly schema: typeof RECORD_SCHEMA;
  readonly lab: string;
  readonly kernelVersion: string;
  readonly seed: number;
  readonly config: Flat;
  readonly dataset: { readonly kind: (typeof DATASETS)[number]; readonly id: string };
  readonly prediction: Prediction | null;
  readonly mode: (typeof MODES)[number];
  readonly result: {
    /** Where the numbers come from, as claimed by whoever exported them. */
    readonly label: (typeof LABELS)[number];
    readonly end: (typeof ENDS)[number];
    readonly steps: number;
    readonly summary: Summary;
  };
  readonly environment: { readonly userAgentFamily: (typeof ENGINES)[number] };
};

export class RecordError extends Error {
  /** The path of the invalid field, as "result.summary.loss", or "file". */
  readonly field: string;

  constructor(field: string, problem: string) {
    super(`${field}: ${problem}`);
    this.name = "RecordError";
    this.field = field;
  }
}

export type Imported = {
  readonly record: ExperimentRecord;
  /** The kernel that can run it again, or null: then it can only be looked at. */
  readonly kernel: Kernel | null;
  /** Why it is read-only. */
  readonly reason: string | null;
};

export function writeRecord(record: ExperimentRecord): string {
  // Reading it back guarantees that whatever is exported can be imported.
  return `${JSON.stringify(checkRecord(record), null, 2)}\n`;
}

/** @throws RecordError that names the invalid field */
export function readRecord(source: string, kernels: readonly Kernel[]): Imported {
  if (source.length > MAX_RECORD_BYTES || utf8Length(source) > MAX_RECORD_BYTES) {
    throw new RecordError("file", "is larger than 1 MB");
  }
  checkStructure(source);
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new RecordError("file", "is not valid JSON");
  }
  const record = checkRecord(value);
  const known = kernels.filter((k) => k.id === record.lab);
  const kernel = known.find((k) => k.version === record.kernelVersion);
  if (!kernel) {
    const reason = known.length
      ? `version ${record.kernelVersion} of ${record.lab} is not available here`
      : `${record.lab} is not available here`;
    return { record, kernel: null, reason };
  }
  try {
    const config = kernel.parseConfig(record.config) as Flat;
    return { record: { ...record, config }, kernel, reason: null };
  } catch (e) {
    if (e instanceof ConfigError) throw new RecordError(`config.${e.field}`, e.message);
    throw e;
  }
}

/**
 * Compares an imported summary with one computed here. Numbers may differ by 1e-9 relative, because
 * engines may round exp, log, sin and cos differently (ADR-0004).
 */
export function confirms(claimed: Summary, computed: Summary): boolean {
  const keys = Object.keys(computed);
  if (Object.keys(claimed).length !== keys.length) return false;
  return keys.every((key) => {
    if (!Object.hasOwn(claimed, key)) return false;
    const a = claimed[key];
    const b = computed[key];
    if (typeof a !== "number" || typeof b !== "number") return a === b;
    return Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b)) + 1e-300;
  });
}

export function checkRecord(value: unknown): ExperimentRecord {
  const r = exactly(value, "file", [
    "schema",
    "lab",
    "kernelVersion",
    "seed",
    "config",
    "dataset",
    "prediction",
    "mode",
    "result",
    "environment",
  ]);
  if (r.schema !== RECORD_SCHEMA) throw new RecordError("schema", `must be ${RECORD_SCHEMA}`);
  const dataset = exactly(r.dataset, "dataset", ["kind", "id"]);
  const result = exactly(r.result, "result", ["label", "end", "steps", "summary"]);
  const environment = exactly(r.environment, "environment", ["userAgentFamily"]);
  return {
    schema: RECORD_SCHEMA,
    lab: pattern(r.lab, "lab", /^[A-Z]{2,4}-\d{2,3}$/),
    kernelVersion: pattern(r.kernelVersion, "kernelVersion", /^\d{1,4}\.\d{1,4}\.\d{1,4}$/),
    seed: whole(r.seed, "seed", 0, 0xffffffff),
    config: flat(r.config, "config"),
    dataset: {
      kind: choice(dataset.kind, "dataset.kind", DATASETS),
      id: pattern(dataset.id, "dataset.id", /^[a-z0-9][a-z0-9.-]{0,63}$/),
    },
    prediction: prediction(r.prediction),
    mode: choice(r.mode, "mode", MODES),
    result: {
      label: choice(result.label, "result.label", LABELS),
      end: choice(result.end, "result.end", ENDS),
      steps: whole(result.steps, "result.steps", 0, 1_000_000),
      summary: summary(result.summary),
    },
    environment: {
      userAgentFamily: choice(environment.userAgentFamily, "environment.userAgentFamily", ENGINES),
    },
  };
}

function prediction(value: unknown): Prediction | null {
  if (value === null) return null;
  const p = exactly(value, "prediction", ["kind", "value", "confidence"]);
  return {
    kind: choice(p.kind, "prediction.kind", ["choice"] as const),
    value: pattern(p.value, "prediction.value", /^[a-z0-9][a-z0-9-]{0,63}$/),
    confidence: whole(p.confidence, "prediction.confidence", 1, 5),
  };
}

function summary(value: unknown): Summary {
  const checked = flat(value, "result.summary");
  for (const [key, v] of Object.entries(checked)) {
    if (typeof v === "boolean") throw new RecordError(`result.summary.${key}`, "has a wrong type");
  }
  return checked as Summary;
}

function exactly<K extends string>(
  value: unknown,
  path: string,
  keys: readonly K[],
): Readonly<Record<K, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new RecordError(path, "must be an object");
  }
  const inside = (key: string) => (path === "file" ? key : `${path}.${key}`);
  const extra = Object.keys(value).find((key) => !(keys as readonly string[]).includes(key));
  if (extra !== undefined) throw new RecordError(inside(extra.slice(0, 40)), "is not expected");
  const missing = keys.find((key) => !Object.hasOwn(value, key));
  if (missing !== undefined) throw new RecordError(inside(missing), "is missing");
  return value as Record<K, unknown>;
}

/** An object of numbers, short texts, booleans and null, with harmless names. -0 becomes 0. */
function flat(value: unknown, path: string): Flat {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new RecordError(path, "must be an object");
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_FIELDS) throw new RecordError(path, "has too many fields");
  for (const [key, v] of entries) {
    const at = `${path}.${key.slice(0, 40)}`;
    if (RESERVED.has(key)) throw new RecordError(at, "is a reserved name");
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,39}$/.test(key)) throw new RecordError(at, "is not a valid name");
    if (typeof v === "string") pattern(v, at, /^[a-zA-Z0-9][a-zA-Z0-9.-]{0,63}$/);
    else if (typeof v === "number") {
      if (!Number.isFinite(v)) throw new RecordError(at, "must be a finite number");
    } else if (v !== null && typeof v !== "boolean") throw new RecordError(at, "has a wrong type");
  }
  return Object.fromEntries(entries.map(([key, v]) => [key, v === 0 ? 0 : v])) as Flat;
}

function pattern(value: unknown, path: string, shape: RegExp): string {
  if (typeof value !== "string" || value.length > MAX_TEXT || !shape.test(value)) {
    throw new RecordError(path, "has an unexpected form");
  }
  return value;
}

function choice<T extends string>(value: unknown, path: string, values: readonly T[]): T {
  const found = values.find((v) => v === value);
  if (found === undefined) throw new RecordError(path, `must be one of ${values.join(", ")}`);
  return found;
}

function whole(value: unknown, path: string, min: number, max: number): number {
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw new RecordError(path, `must be a whole number from ${min} to ${max}`);
  }
  return (value as number) + 0; // JSON can hold -0, and -0 + 0 is 0
}

function utf8Length(source: string): number {
  let bytes = 0;
  for (const character of source) {
    const code = character.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/**
 * Follows the text once, before JSON.parse, for two things that cannot be seen afterwards:
 *
 * - A name that appears twice in one object. JSON.parse keeps the last value without a word, and
 *   another program may keep the first, so the same file would mean two experiments (RFC 8259, 4).
 * - Deep nesting, for which some engines run out of stack.
 *
 * Names are compared as JSON.parse reads them, so an escaped letter makes no difference. Whether the
 * text is valid JSON is left to JSON.parse: for valid JSON this reading is exact, and everything
 * else is refused there.
 */
function checkStructure(source: string): void {
  // The objects and arrays around the current place. An array has no names.
  const open: { readonly names: Set<string> | null; readonly path: string; last: string }[] = [];
  let nameNext = false; // the next text is a name, because it follows "{" or a comma in an object
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    const inside = open.at(-1);
    if (c === '"') {
      const start = i++;
      while (i < source.length && source[i] !== '"') i += source[i] === "\\" ? 2 : 1;
      if (!nameNext || !inside?.names) continue;
      nameNext = false;
      const name = readName(source.slice(start, i + 1));
      inside.last = `${inside.path}${name.slice(0, 40)}`;
      if (inside.names.has(name)) throw new RecordError(inside.last, "appears more than once");
      inside.names.add(name);
    } else if (c === "{" || c === "[") {
      if (open.length === MAX_DEPTH) throw new RecordError("file", "is nested too deeply");
      nameNext = c === "{";
      const path = inside?.names ? `${inside.last}.` : (inside?.path ?? "");
      open.push({ names: nameNext ? new Set() : null, path, last: "" });
    } else if (c === "}" || c === "]") {
      nameNext = false;
      open.pop();
    } else if (c === ",") nameNext = Boolean(inside?.names);
  }
}

function readName(quoted: string): string {
  try {
    return JSON.parse(quoted) as string;
  } catch {
    throw new RecordError("file", "is not valid JSON");
  }
}
