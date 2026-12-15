import { afterEach, describe, expect, it, vi } from "vitest";
import { createStreams, gradientDescent, SURFACES } from "../src";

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
      for (const surface of SURFACES) {
        const raw = { surface, x0: 1, y0: 1, lr: 0.01, steps: 5 };
        const config = gradientDescent.parseConfig(raw);
        let state = gradientDescent.init(config, streams);
        for (let i = 0; i < 5; i++) state = gradientDescent.step(state, config, streams).state;
        gradientDescent.metrics(state, config);
        gradientDescent.summary(state, config, false);
      }
      for (let i = 0; i < 100; i++) streams.data.uniform();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
