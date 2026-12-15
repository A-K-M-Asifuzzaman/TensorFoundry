import { gradientDescent, type Kernel, Rng } from "@tensorfoundry/kernels";
import { describe, expect, it } from "vitest";
import {
  confirms,
  Experiment,
  type ExperimentRecord,
  MAX_RECORD_BYTES,
  RecordError,
  readRecord,
  writeRecord,
} from "../src/core";

const KERNELS = [gradientDescent as unknown as Kernel];
const CONFIG = { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 };

function finished(): Experiment {
  const e = new Experiment(gradientDescent as unknown as Kernel, CONFIG, 42);
  while (e.advance());
  return e;
}

const RECORD: ExperimentRecord = {
  schema: "tf-experiment/1",
  lab: "PL-04",
  kernelVersion: "1.0.0",
  seed: 42,
  config: CONFIG,
  dataset: { kind: "none", id: "none" },
  prediction: { kind: "choice", value: "oscillates-converges", confidence: 3 },
  mode: "prediction",
  result: { label: "computed", end: "completed", steps: 20, summary: finished().view().summary },
  environment: { userAgentFamily: "chromium" },
};
const TEXT = writeRecord(RECORD);

/** The record with one value replaced. `undefined` removes the field. */
function change(path: string, value: unknown): string {
  const copy = JSON.parse(TEXT);
  const keys = path.split(".");
  const last = keys.pop() as string;
  const parent = keys.reduce((o, key) => o[key], copy);
  if (value === undefined) delete parent[last];
  else Object.defineProperty(parent, last, { value, enumerable: true, configurable: true });
  return JSON.stringify(copy);
}

function problem(text: string): string {
  try {
    readRecord(text, KERNELS);
  } catch (e) {
    if (e instanceof RecordError) return e.field;
    throw e;
  }
  return "accepted";
}

describe("a record", () => {
  it("survives export and import, and gives the same result again", () => {
    const { record, kernel, reason } = readRecord(TEXT, KERNELS);
    expect([record, reason]).toEqual([RECORD, null]);
    const again = new Experiment(kernel as Kernel, record.config, record.seed);
    while (again.advance());
    expect(confirms(record.result.summary, again.view().summary)).toBe(true);
    expect(record.result.summary.loss).toBeCloseTo(0.685974, 6);
  });

  it("holds nothing about a person, a place or a time", () => {
    const names = [...TEXT.matchAll(/"([a-zA-Z0-9]+)":/g)].map((m) => m[1]);
    expect(new Set(names)).toEqual(
      new Set([
        ...["schema", "lab", "kernelVersion", "seed", "config", "dataset", "prediction", "mode"],
        ...["result", "environment", "surface", "x0", "y0", "lr", "steps", "kind", "id", "value"],
        ...["confidence", "label", "end", "summary", "step", "x", "y", "loss", "gradient"],
        ...["behaviour", "near", "userAgentFamily"],
      ]),
    );
  });

  it.each([
    ["1.0.1", "PL-04", "version 1.0.1 of PL-04 is not available here"],
    ["1.0.0", "PL-99", "PL-99 is not available here"],
  ])("of version %s of %s opens read-only with an explanation", (version, lab, reason) => {
    const text = change("kernelVersion", version).replace('"PL-04"', `"${lab}"`);
    const found = readRecord(text, KERNELS);
    expect([found.kernel, found.reason]).toEqual([null, reason]);
    expect(found.record.config).toEqual(CONFIG);
  });

  it("with a false summary is accepted, but not confirmed by a new run", () => {
    const { record } = readRecord(change("result.summary.loss", 0.1), KERNELS);
    const computed = finished().view().summary;
    expect(confirms(record.result.summary, computed)).toBe(false);
    expect(confirms({ ...computed, more: 1 }, computed)).toBe(false);
    expect(confirms({}, computed)).toBe(false);
    expect(confirms({ ...computed, x: (computed.x as number) * (1 + 1e-12) }, computed)).toBe(true);
  });

  it("keeps the label of whoever made it", () => {
    const { record } = readRecord(change("result.label", "illustrative"), KERNELS);
    expect(record.result.label).toBe("illustrative");
  });

  it("cannot be exported with an invalid value", () => {
    expect(() => writeRecord({ ...RECORD, seed: -1 })).toThrow(RecordError);
    expect(() => writeRecord({ ...RECORD, config: { ...RECORD.config, lr: Number.NaN } })).toThrow(
      "config.lr",
    );
  });
});

describe("an import is refused, and the field is named", () => {
  it.each([
    ["schema", "tf-experiment/2", "schema"],
    ["schema", undefined, "schema"],
    ["lab", "../../etc", "lab"],
    ["lab", 4, "lab"],
    ["kernelVersion", "1.0", "kernelVersion"],
    ["seed", 1.5, "seed"],
    ["seed", -1, "seed"],
    ["seed", 2 ** 32, "seed"],
    ["seed", "42", "seed"],
    ["config", null, "config"],
    ["config", [], "config"],
    ["config.lr", 5, "config.lr"],
    ["config.lr", "0.07", "config.lr"],
    ["config.lr", undefined, "config.lr"],
    ["config.steps", 501, "config.steps"],
    ["config.surface", "plane", "config.surface"],
    ["config.surface", "<img src=x onerror=alert(1)>", "config.surface"],
    ["config.extra", 1, "config.extra"],
    ["config.__proto__", 1, "config.__proto__"],
    ["config.constructor", 1, "config.constructor"],
    ["config.nested", { a: 1 }, "config.nested"],
    ["dataset.kind", "url", "dataset.kind"],
    ["dataset.id", "https://example.com/x", "dataset.id"],
    ["prediction.confidence", 6, "prediction.confidence"],
    ["prediction.value", "javascript:alert(1)", "prediction.value"],
    ["prediction.kind", "text", "prediction.kind"],
    ["prediction", "converges", "prediction"],
    ["mode", "cheating", "mode"],
    ["result.label", "real", "result.label"],
    ["result.end", "running", "result.end"],
    ["result.steps", -1, "result.steps"],
    ["result.summary.loss", true, "result.summary.loss"],
    ["result.summary.loss", "<b>", "result.summary.loss"],
    ["environment.userAgentFamily", "Mozilla/5.0", "environment.userAgentFamily"],
    ["environment.userAgent", "Mozilla/5.0", "environment.userAgent"],
    ["email", "a@example.com", "email"],
    ["__proto__", { admin: true }, "__proto__"],
  ])("%s = %s", (path, value, field) => {
    expect(problem(change(path, value))).toBe(field);
    expect(({} as Record<string, unknown>).admin).toBe(undefined);
  });

  it.each([
    ["nothing", ""],
    ["text", "hello"],
    ["half a file", TEXT.slice(0, TEXT.length / 2)],
    ["a list", "[]"],
    ["null", "null"],
    ["a number", "42"],
    ["NaN", TEXT.replace("0.07", "NaN")],
    ["two records", TEXT + TEXT],
    ["a comment", `// x\n${TEXT}`],
    ["deep lists", "[".repeat(100_000)],
    ["deep objects", `${'{"a":'.repeat(100_000)}1${"}".repeat(100_000)}`],
    ["depth hidden after a quote", `{"a\\"":${"[".repeat(50)}`],
  ])("%s", (_, text) => {
    expect(problem(text)).toBe("file");
  });

  it("a number too large for float64", () => {
    expect(problem(TEXT.replace('"x0": 5', '"x0": 1e999'))).toBe("config.x0");
  });

  it("more than 1 MB, counted in bytes", () => {
    const pad = (n: number, c: string) => TEXT + c.repeat(n);
    expect(problem(pad(MAX_RECORD_BYTES - TEXT.length, " "))).toBe("accepted");
    expect(problem(pad(MAX_RECORD_BYTES - TEXT.length + 1, " "))).toBe("file");
    expect(problem(`"${"é".repeat(MAX_RECORD_BYTES / 2)}"`)).toBe("file");
  });

  it("too many fields", () => {
    const many = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`f${i}`, i]));
    expect(problem(change("config", many))).toBe("config");
  });
});

describe("fuzzing with a fixed seed", () => {
  const random = new Rng(20261216);
  const below = (n: number) => Math.floor(random.uniform() * n);
  const pick = <T>(values: readonly T[]) => values[below(values.length)] as T;
  const ODD = [
    ...['"', "{", "}", "[", "]", ",", ":", "\\", "\\u0000", "\u0000", "\ud800", "é", "-", "e9"],
    ...["999999999999", "null", "true", '"__proto__":', "<script>", "0.07", " ", "\n"],
  ];

  it("20,000 damaged files are refused with a field, or are valid", () => {
    let accepted = 0;
    for (let i = 0; i < 20_000; i++) {
      let text = TEXT;
      for (let n = 1 + below(4); n > 0; n--) {
        const at = below(text.length);
        text = text.slice(0, at) + pick(["", pick(ODD)]) + text.slice(at + below(6));
      }
      let found: ReturnType<typeof readRecord>;
      try {
        found = readRecord(text, KERNELS);
      } catch (e) {
        if (!(e instanceof RecordError)) throw e;
        continue;
      }
      accepted++;
      // Whatever is accepted can be written again unchanged, and its configuration can be run.
      expect(readRecord(writeRecord(found.record), KERNELS).record).toEqual(found.record);
      if (found.kernel) new Experiment(found.kernel, found.record.config, found.record.seed);
    }
    expect(accepted).toBeGreaterThan(0);
    expect(accepted).toBeLessThan(10_000);
  });

  it("10,000 files of random JSON are refused", () => {
    const value = (depth: number): unknown => {
      const kind = below(depth > 5 ? 5 : 7);
      if (kind === 0) return null;
      if (kind === 1) return random.uniform() < 0.5;
      if (kind === 2) return (random.uniform() - 0.5) * 10 ** below(300);
      if (kind === 3) return pick(ODD);
      if (kind === 4) return pick(Object.values(RECORD));
      if (kind === 5) return Array.from({ length: below(4) }, () => value(depth + 1));
      const keys = Array.from({ length: below(12) }, () => pick([...Object.keys(RECORD), "x"]));
      return Object.fromEntries(keys.map((key) => [key, value(depth + 1)]));
    };
    for (let i = 0; i < 10_000; i++) {
      expect(problem(JSON.stringify(value(0)))).not.toBe("accepted");
    }
  });
});
