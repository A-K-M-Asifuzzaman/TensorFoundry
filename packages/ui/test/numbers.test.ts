import { describe, expect, it } from "vitest";
import {
  computeAxisTicks,
  finiteExtent,
  formatNumber,
  formatTick,
  MAX_PLOT_POINTS,
  splitFiniteSegments,
  toLocaleDigits,
} from "../src/format/numbers.ts";
import illustrativeGd from "../src/specimen/illustrative-gd.json";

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

  it("produces distinct tick labels for large narrow ranges, tiny ranges, and ±1e308 without overflow (F20)", () => {
    const big = computeAxisTicks(100000, 100400, 5);
    expect(big).not.toBeNull();
    const bigLabels = (big?.ticks ?? []).map((v) => formatTick(v, "en", big?.step));
    expect(new Set(bigLabels).size).toBe(bigLabels.length);

    const tiny = computeAxisTicks(0, 5e-13, 5);
    expect(tiny).not.toBeNull();
    const tinyLabels = (tiny?.ticks ?? []).map((v) => formatTick(v, "en", tiny?.step));
    expect(new Set(tinyLabels).size).toBe(tinyLabels.length);

    const extreme = computeAxisTicks(-1e308, 1e308, 5);
    expect(extreme).not.toBeNull();
    for (const v of extreme?.ticks ?? []) {
      expect(Number.isFinite(v)).toBe(true);
    }

    // 200,000 points must not throw RangeError (stack overflow from Math.min(...arr))
    const huge = Array.from({ length: 200_000 }, (_, i) => ({ x: i, y: i * 0.01 }));
    const ext = finiteExtent(huge.map((p) => p.y));
    expect(ext).toEqual([0, 1999.99]);
    const segs = splitFiniteSegments(huge);
    const totalPlotted = segs.reduce((acc, s) => acc + s.length, 0);
    expect(totalPlotted).toBeLessThanOrEqual(MAX_PLOT_POINTS + 1);
    expect(segs[0]?.[0]?.x).toBe(0);
    expect(segs.at(-1)?.at(-1)?.x).toBe(199_999);
  });

  it("matches exact closed-form quadratic gradient descent for all stored specimen presets (F11, F17)", () => {
    // f(x, y) = (x^2 + 25 y^2)/2 from (5, 1): x_k = 5*(1 - lr)^k, y_k = (1 - 25*lr)^k
    for (const [lrKey, steps] of Object.entries(illustrativeGd.presets)) {
      const lr = Number(lrKey);
      expect(steps).toHaveLength(21);
      for (const row of steps) {
        const expectedX = 5 * (1 - lr) ** row.step;
        const expectedY = (1 - 25 * lr) ** row.step;
        const expectedLoss = 0.5 * (expectedX * expectedX + 25 * expectedY * expectedY);
        expect(Math.abs(row.x - expectedX)).toBeLessThan(1e-6);
        expect(Math.abs(row.y - expectedY)).toBeLessThan(1e-6);
        // Stored JSON values are rounded to 6 decimal places (max rounding error 5e-7)
        expect(Math.abs(row.loss - expectedLoss)).toBeLessThan(1e-6);
      }
    }

    // F11: η = 0.04 at step 20 is 12.5 * 0.96^40 = 2.442077..., rounds to 2.4421 (not 2.4414)
    const step20_04 = illustrativeGd.presets["0.04"][20];
    expect(formatNumber(step20_04?.loss, { digits: 4 })).toBe("2.4421");
    expect(formatNumber(step20_04?.loss, { digits: 4 })).not.toBe("2.4414");

    // η = 0.07 at step 20 matches 0.685974 -> 0.6860
    const step20_07 = illustrativeGd.presets["0.07"][20];
    expect(formatNumber(step20_07?.loss, { digits: 4 })).toBe("0.6860");

    // F05: η = 0.09 exceeds 10,000 display limit at step 15 (still finite), step 14 is < 10,000
    const lr09 = illustrativeGd.presets["0.09"];
    expect(lr09[14]?.loss).toBeLessThan(10_000);
    expect(lr09[15]?.loss).toBeGreaterThan(10_000);
    expect(Number.isFinite(lr09[15]?.loss)).toBe(true);
  });
});
