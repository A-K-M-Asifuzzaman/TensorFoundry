import { afterEach, describe, expect, it, vi } from "vitest";
import { Rng } from "../src/rng";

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
      const rng = new Rng(42);
      for (let i = 0; i < 100; i++) rng.uniform();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
