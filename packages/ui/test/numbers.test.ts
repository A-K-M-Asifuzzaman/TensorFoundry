import { describe, expect, it } from "vitest";
import {
  computeAxisTicks,
  formatNumber,
  formatTick,
  splitFiniteSegments,
  toLocaleDigits,
} from "../src/format/numbers.ts";

describe("Scientific number formatting and axis ticks (P03 numerical acceptance)", () => {
  it("never formats undefined, null, NaN, or ±Infinity as zero", () => {
    for (const bad of [undefined, null, Number.NaN]) {
      expect(formatNumber(bad)).toBe("—");
      expect(formatNumber(bad, { locale: "bn" })).toBe("—");
      expect(formatNumber(bad)).not.toContain("0");
    }
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("+∞");
    expect(formatNumber(Number.NEGATIVE_INFINITY)).toBe("−∞");
    expect(formatNumber(Number.POSITIVE_INFINITY, { locale: "bn" })).toContain("অসীম");
    expect(formatTick(Number.NaN)).toBe("—");
    expect(formatTick(Number.POSITIVE_INFINITY)).toBe("—");
  });

  it("formats finite numbers deterministically in English and Bangla with typographic minus", () => {
    expect(formatNumber(1.171194, { digits: 6 })).toBe("1.171194");
    expect(formatNumber(-0.07, { digits: 2 })).toBe("−0.07");
    expect(formatNumber(-0, { digits: 2 })).toBe("0.00");
    expect(formatNumber(0.685974, { digits: 4, locale: "bn" })).toBe("০.৬৮৬০");
    expect(formatNumber(0.685974, { digits: 4, locale: "bn", asciiDigits: true })).toBe("0.6860");
    expect(toLocaleDigits("Step 20", "bn")).toBe("Step ২০");
    expect(formatNumber(1.2e-6, { digits: 2 })).toBe("1.20e−6");
  });

  it("computes deterministic nice axis ticks and rejects non-finite bounds", () => {
    const scale = computeAxisTicks(0, 25, 6);
    expect(scale).not.toBeNull();
    expect(scale?.min).toBe(0);
    expect(scale?.max).toBe(25);
    expect(scale?.ticks).toEqual([0, 5, 10, 15, 20, 25]);

    const small = computeAxisTicks(0.01, 0.12, 5);
    expect(small).not.toBeNull();
    expect(small?.min).toBeLessThanOrEqual(0.01);
    expect(small?.max).toBeGreaterThanOrEqual(0.12);

    const constant = computeAxisTicks(5, 5, 5);
    expect(constant).not.toBeNull();
    expect((constant?.max ?? 0) - (constant?.min ?? 0)).toBeGreaterThan(0);

    expect(computeAxisTicks(Number.NaN, 10)).toBeNull();
    expect(computeAxisTicks(0, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("splits non-finite / undefined y-values into gaps instead of plotting zero", () => {
    const segs = splitFiniteSegments([
      { x: 0, y: 12 },
      { x: 1, y: 8 },
      { x: 2, y: undefined },
      { x: 3, y: null },
      { x: 4, y: Number.NaN },
      { x: 5, y: Number.POSITIVE_INFINITY },
      { x: 6, y: 2.5 },
      { x: 7, y: 1.2 },
    ]);
    expect(segs).toHaveLength(2);
    expect(segs[0]?.map((p) => p.x)).toEqual([0, 1]);
    expect(segs[1]?.map((p) => p.x)).toEqual([6, 7]);
    // Confirm no zero point was synthesized
    for (const seg of segs) {
      for (const pt of seg) {
        expect(pt.y).not.toBe(0);
      }
    }
  });
});
