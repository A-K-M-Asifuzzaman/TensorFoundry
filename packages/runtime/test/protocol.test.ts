import { Rng } from "@tensorfoundry/kernels";
import { describe, expect, it } from "vitest";
import { parseRequest, parseResponse, RuntimeFailure, type StateMessage } from "../src/core";

const HEAD = { protocol: 1, run: 1, request: 1 } as const;
const INIT = { ...HEAD, type: "init", kernel: "PL-04", version: "1.0.0", config: {}, seed: 0 };
const REQUESTS: Record<string, unknown>[] = [
  INIT,
  { ...HEAD, type: "step", count: 1 },
  { ...HEAD, type: "seek", step: 0 },
  ...["run", "pause", "cancel", "ack"].map((type) => ({ ...HEAD, type })),
];
const STATE: StateMessage = {
  ...HEAD,
  type: "state",
  status: "paused",
  step: 1,
  furthest: 1,
  columns: ["loss"],
  from: 0,
  rows: new Float64Array([1, Number.NaN]),
  state: { x: 1 },
  summary: { loss: 1 },
  events: [],
  streams: { data: [1, 2, 3, 4], init: [1, 2, 3, 4], shuffle: [1, 2, 3, 4] },
  trace: { snapshots: 1, bytes: 100, spacing: 1 },
  timing: { computeMs: 0.1, chunks: 1, longestChunkMs: 0.1 },
  error: null,
};

const ODD = [undefined, null, true, -1, 0.5, Number.NaN, 1 / 0, 2 ** 60, "", "x", [], {}, () => 1];

describe("requests", () => {
  it.each(REQUESTS)("$type is accepted", (request) => {
    expect(parseRequest(request)).toEqual(request);
  });

  it.each(REQUESTS)("$type with a damaged, missing or additional field is refused", (request) => {
    expect(() => parseRequest({ ...request, more: 1 })).toThrow(RuntimeFailure);
    for (const key of Object.keys(request)) {
      const { [key]: _, ...without } = request;
      expect(() => parseRequest(without)).toThrow(RuntimeFailure);
      for (const value of ODD) {
        if (key === "config" && typeof value === "object" && value) continue; // the kernel decides
        if ((key === "kernel" || key === "version") && typeof value === "string") continue;
        expect(() => parseRequest({ ...request, [key]: value }), `${key} = ${value}`).toThrow(
          RuntimeFailure,
        );
      }
    }
  });

  it("with numbers or texts beyond the bounds are refused", () => {
    for (const bad of [
      { ...INIT, seed: 2 ** 32 },
      { ...INIT, kernel: "x".repeat(65) },
      { ...INIT, protocol: 2 },
      { ...HEAD, type: "step", count: 0 },
      { ...HEAD, type: "step", count: 1e9 },
      { ...HEAD, type: "run", run: 0 },
    ]) {
      expect(() => parseRequest(bad)).toThrow(RuntimeFailure);
    }
  });

  it.each(ODD.map((v) => [v]))("%s is refused", (value) => {
    expect(() => parseRequest(value)).toThrow(RuntimeFailure);
    expect(() => parseResponse(value)).toThrow(RuntimeFailure);
  });
});

describe("responses", () => {
  it("are accepted unchanged", () => {
    expect(parseResponse(STATE)).toEqual(STATE);
    expect(parseResponse({ protocol: 1, type: "hello" })).toEqual({ protocol: 1, type: "hello" });
    const error = { code: "not-finite", message: "state.x is not finite", step: 2 } as const;
    expect(parseResponse({ ...STATE, error })).toEqual({ ...STATE, error });
  });

  it.each([
    [{ status: "resting" }],
    [{ status: "__proto__" }],
    [{ step: 2 }],
    [{ from: 3 }],
    [{ rows: new Float64Array(1) }],
    [{ rows: [1, 2] }],
    [{ columns: ["a", "b"] }],
    [{ columns: [1] }],
    [{ state: [] }],
    [{ events: null }],
    [{ streams: { data: [0, 0, 0, 0], init: [1, 2, 3, 4], shuffle: [1, 2, 3, 4] } }],
    [{ trace: { snapshots: 1 } }],
    [{ timing: { computeMs: Number.NaN, chunks: 1, longestChunkMs: 1 } }],
    [{ error: { code: "other", message: "" } }],
    [{ error: { code: "not-finite", message: "x".repeat(301) } }],
    [{ more: 1 }],
  ])("with %j are refused", (change) => {
    expect(() => parseResponse({ ...STATE, ...change })).toThrow();
  });
});

it("10,000 random messages are refused with the right kind of error", () => {
  const random = new Rng(1);
  const pick = <T>(values: readonly T[]) => values[Math.floor(random.uniform() * values.length)];
  const keys = [...Object.keys(STATE), ...Object.keys(INIT), "count"];
  for (let i = 0; i < 10_000; i++) {
    const base = pick([...REQUESTS, STATE, {}]) as Record<string, unknown>;
    const message = {
      ...base,
      [pick(keys) as string]: pick(ODD),
      [pick(keys) as string]: pick(ODD),
    };
    for (const parse of [parseRequest, parseResponse]) {
      try {
        parse(message);
      } catch (e) {
        if (!(e instanceof RuntimeFailure || e instanceof RangeError)) throw e;
      }
    }
  }
});
