import { afterEach, describe, expect, it, vi } from "vitest";
import { createStreams, gradientDescent, type Kernel, type PlainObject, SURFACES } from "../src";
import { average } from "./average";

// Add every new kernel here, with a configuration as the page would send it.
const KERNELS: [Kernel, PlainObject][] = [
  [average, { draws: 20 }],
  ...SURFACES.map((surface): [Kernel, PlainObject] => [
    gradientDescent,
    { surface, x0: 1, y0: 1, lr: 0.01, steps: 5 },
  ]),
];

// The run-time half of scripts/check_boundaries.ts: it also catches a name that is built from text.
const refuse = (name: string) => () => {
  throw new Error(`numerical code used ${name}`);
};

afterEach(() => vi.unstubAllGlobals());

describe("numerical code", () => {
  it("draws nothing from the platform", () => {
    vi.spyOn(Math, "random").mockImplementation(refuse("Math.random"));
    vi.spyOn(Date, "now").mockImplementation(refuse("Date.now"));
    vi.spyOn(performance, "now").mockImplementation(refuse("performance.now"));
    vi.spyOn(crypto, "getRandomValues").mockImplementation(refuse("crypto.getRandomValues"));
    vi.stubGlobal("fetch", refuse("fetch"));
    try {
      expect(() => Math.random()).toThrow("Math.random");
      const streams = createStreams(42);
      for (const [kernel, raw] of KERNELS) {
        const config = kernel.parseConfig(raw);
        let state = kernel.init(config, streams);
        for (let i = 0; i < 5; i++) state = kernel.step(state, config, streams).state;
        kernel.metrics(state, config);
        kernel.summary(state, config, false);
      }
      for (let i = 0; i < 100; i++) streams.data.uniform();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
