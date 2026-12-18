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

  it("prints exact tick values across 2,400+ varied ranges including 0..1 and 0..10 (C1)", () => {
    const unit = computeAxisTicks(0, 1, 5);
    expect(unit?.ticks.map((v) => formatTick(v, "en", unit.step))).toEqual([
      "0",
      "0.25",
      "0.5",
      "0.75",
      "1",
    ]);

    const ten = computeAxisTicks(0, 10, 5);
    expect(ten?.ticks.map((v) => formatTick(v, "en", ten.step))).toEqual([
      "0",
      "2.5",
      "5",
      "7.5",
      "10",
    ]);

    const parseTick = (label: string) => Number(label.replaceAll("−", "-"));
    const exponents = [-12, -8, -4, -3, -2, -1, 0, 1, 2, 3, 5, 8, 11];
    const offsets = [-3.5, -1, -0.25, 0, 0.25, 1, 7.5, 100];
    const spans = [0.004, 0.05, 0.25, 0.7, 1, 2.5, 4, 7.5, 10, 25, 40, 100];
    const counts = [4, 5, 6];
    let checked = 0;

    for (const exp of exponents) {
      const base = 10 ** exp;
      for (const off of offsets) {
        for (const sp of spans) {
          const lo = off * base;
          const hi = lo + sp * base;
          for (const c of counts) {
            const scale = computeAxisTicks(lo, hi, c);
            expect(scale).not.toBeNull();
            if (!scale) continue;
            const labels = scale.ticks.map((v) => formatTick(v, "en", scale.step));
            expect(new Set(labels).size, `unique labels for [${lo}, ${hi}]`).toBe(labels.length);
            for (let i = 0; i < scale.ticks.length; i++) {
              const tick = scale.ticks[i] ?? 0;
              const parsed = parseTick(labels[i] ?? "");
              const tol = 1e-8 * Math.max(1e-30, Math.abs(tick), scale.step);
              expect(
                Math.abs(parsed - tick),
                `range [${lo}, ${hi}] step=${scale.step} tick=${tick} label=${labels[i]}`,
              ).toBeLessThanOrEqual(tol);
            }
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(2400);
  });

  it("keeps the lowest and highest value and the limit however dense the gaps are (C7, F12)", () => {
    // Expected values come from the series itself, not from the code under test.
    const check = (ys: readonly (number | null)[], max: number) => {
      const out = splitFiniteSegments(
        ys.map((y, x) => ({ x, y })),
        max,
      );
      const flat = out.flat();
      const finite = ys.filter((y) => y !== null);
      expect(flat.length).toBeLessThanOrEqual(max);
      expect(Math.min(...flat.map((p) => p.y))).toBe(Math.min(...finite));
      expect(Math.max(...flat.map((p) => p.y))).toBe(Math.max(...finite));
      for (const p of flat) expect(ys[p.x]).toBe(p.y);
      for (const run of out) {
        for (const [i, p] of run.entries()) {
          const before = run[i - 1];
          if (!before) continue;
          expect(p.x).toBeGreaterThan(before.x);
          expect(ys.slice(before.x, p.x)).not.toContain(null); // no line across a gap
        }
      }
    };
    // The two counterexamples of the P04-R03 audit.
    check(
      Array.from({ length: 9_000 }, (_, i) =>
        i % 3 === 2 ? null : i === 4_000 ? 100 : i === 4_001 ? 0 : i === 4_003 ? -100 : 0,
      ),
      5_000,
    );
    check(
      Array.from({ length: 9_000 }, (_, i) =>
        i % 3 === 2 ? null : i === 3 ? 100 : i === 4 ? -100 : 0,
      ),
      5_000,
    );
    check(
      Array.from({ length: 12_000 }, (_, i) => (i % 2 ? null : Math.sin(i))),
      5_000,
    );
    for (let every = 2; every < 12; every++) {
      for (const max of [4, 5, 7, 50, 333, 1_000]) {
        check(
          Array.from({ length: 2_000 }, (_, i) =>
            i % every === 1 ? null : Math.sin(i * every) * ((i * 37) % 101),
          ),
          max,
        );
      }
    }
  });

  it("preserves exact spikes, troughs, and missing-value gaps when downsampling 5,001+ points (P04 gate)", () => {
    // 1) 5,001-point series (1 above MAX_PLOT_POINTS = 5,000) with a 900 spike at step 1 & -50 trough at step 3,333
    const withSpike = Array.from({ length: 5_001 }, (_, i) => ({
      x: i,
      y: i === 1 ? 900 : i === 3_333 ? -50 : Math.sin(i * 0.01),
    }));
    const spikeSegs = splitFiniteSegments(withSpike, MAX_PLOT_POINTS);
    expect(spikeSegs).toHaveLength(1);
    const flatSpike = spikeSegs[0] ?? [];
    expect(flatSpike.length).toBeLessThanOrEqual(MAX_PLOT_POINTS);
    expect(flatSpike[0]?.x).toBe(0);
    expect(flatSpike.at(-1)?.x).toBe(5_000);
    expect(flatSpike.some((p) => p.x === 1 && p.y === 900)).toBe(true);
    expect(flatSpike.some((p) => p.x === 3_333 && p.y === -50)).toBe(true);

    // 2) 10,000-point series with two single-step missing-value gaps (NaN at 2,501 and null at 7,501)
    const withGaps = Array.from({ length: 10_000 }, (_, i) => ({
      x: i,
      y:
        i === 2_501
          ? Number.NaN
          : i === 7_501
            ? null
            : i === 500
              ? 420
              : i === 5_000
                ? -310
                : i === 9_000
                  ? 777
                  : 1,
    }));
    const gapSegs = splitFiniteSegments(withGaps, 1_000);
    // Gaps MUST NEVER be swallowed: exactly 3 contiguous finite segments
    expect(gapSegs).toHaveLength(3);
    const totalGapPts = gapSegs.reduce((sum, seg) => sum + seg.length, 0);
    expect(totalGapPts).toBeLessThanOrEqual(1_000);
    expect(gapSegs[0]?.some((p) => p.x === 500 && p.y === 420)).toBe(true);
    expect(gapSegs[1]?.some((p) => p.x === 5_000 && p.y === -310)).toBe(true);
    expect(gapSegs[2]?.some((p) => p.x === 9_000 && p.y === 777)).toBe(true);
    // Monotonic x within every segment and strictly separated across gaps
    for (const seg of gapSegs) {
      for (let i = 1; i < seg.length; i++) {
        expect(seg[i]?.x).toBeGreaterThan(seg[i - 1]?.x ?? -1);
      }
    }
    expect((gapSegs[0]?.at(-1)?.x ?? 0) < 2_501).toBe(true);
    expect((gapSegs[1]?.[0]?.x ?? 0) > 2_501).toBe(true);
    expect((gapSegs[1]?.at(-1)?.x ?? 0) < 7_501).toBe(true);
    expect((gapSegs[2]?.[0]?.x ?? 0) > 7_501).toBe(true);

    // 3) 20,000-point oscillating trajectory preserves global min, max, first, and last within 1,000 points
    const oscillating = Array.from({ length: 20_000 }, (_, i) => ({
      x: i,
      y: (i % 2 === 0 ? 1 : -1) * (10 + (i === 12_345 ? 500 : i === 4_321 ? 600 : 0)),
    }));
    const oscSegs = splitFiniteSegments(oscillating, 1_000);
    expect(oscSegs).toHaveLength(1);
    const oscPts = oscSegs[0] ?? [];
    expect(oscPts.length).toBeLessThanOrEqual(1_000);
    expect(oscPts[0]?.x).toBe(0);
    expect(oscPts.at(-1)?.x).toBe(19_999);
    expect(Math.min(...oscPts.map((p) => p.y))).toBe(-610);
    expect(Math.max(...oscPts.map((p) => p.y))).toBe(10);

    // 4) C7: Dense gaps (every 4th missing -> 2,500 peaks in 10,000 pts, and 5,000 runs in 20,000 pts)
    const dense10k = Array.from({ length: 10_000 }, (_, i) => ({
      x: i,
      y: i % 4 === 3 ? null : i % 4 === 1 ? 100 : 0,
    }));
    const dense10kSegs = splitFiniteSegments(dense10k, 5_000);
    expect(dense10kSegs).toHaveLength(2_500);
    const preservedPeaks = dense10kSegs.filter((s) => s.some((p) => p.y === 100)).length;
    expect(preservedPeaks).toBe(2_500);
    expect(dense10kSegs.reduce((sum, s) => sum + s.length, 0)).toBeLessThanOrEqual(5_000);

    const dense20k = Array.from({ length: 20_000 }, (_, i) => ({
      x: i,
      y: i % 4 === 3 ? null : i % 4 === 1 ? 100 : 0,
    }));
    const dense20kSegs = splitFiniteSegments(dense20k, 5_000);
    expect(dense20kSegs).toHaveLength(5_000);
    expect(dense20kSegs.reduce((sum, s) => sum + s.length, 0)).toBeLessThanOrEqual(5_000);
    // 5,000 places for 5,000 gaps: one run has to show the lowest value, or the range would be wrong.
    expect(dense20kSegs.filter((s) => s.some((p) => p.y === 100)).length).toBe(4_999);
    expect(dense20kSegs.flat().some((p) => p.y === 0)).toBe(true);

    // C7 property test: 90 randomized dense-gap series where totalSegs >= maxPoints / 2
    // MUST preserve BOTH the exact global min AND exact global max while respecting maxPoints
    let prng = 0x5f3759df;
    const rand = () => {
      prng = (prng + 0x6d2b79f5) | 0;
      let t = Math.imul(prng ^ (prng >>> 15), 1 | prng);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let trial = 0; trial < 90; trial++) {
      const series: Array<{ x: number; y: number | null }> = [];
      let gMin = Number.POSITIVE_INFINITY;
      let gMax = Number.NEGATIVE_INFINITY;
      let x = 0;
      const numSegs = 60 + Math.floor(rand() * 140);
      for (let s = 0; s < numSegs; s++) {
        const len = 2 + Math.floor(rand() * 6);
        for (let k = 0; k < len; k++) {
          const v = (rand() - 0.5) * 1000;
          if (v < gMin) gMin = v;
          if (v > gMax) gMax = v;
          series.push({ x: x++, y: v });
        }
        series.push({ x: x++, y: null });
      }
      const budget = Math.max(numSegs, Math.floor(numSegs * (1.0 + rand() * 1.1)));
      const out = splitFiniteSegments(series, budget);
      const flat = out.flat();
      expect(out.length).toBe(numSegs);
      expect(flat.length).toBeLessThanOrEqual(budget);
      const outYs = flat.map((p) => p.y);
      expect(Math.min(...outYs)).toBe(gMin);
      expect(Math.max(...outYs)).toBe(gMax);
    }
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
