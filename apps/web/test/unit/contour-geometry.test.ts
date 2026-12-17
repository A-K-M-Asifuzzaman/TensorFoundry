import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SURFACES, type Surface } from "@tensorfoundry/kernels";
import {
  computeContours,
  computeDescentArrow,
  computeSurfaceBounds,
  mapDataToSvg,
  mapSvgToData,
  SURFACE_MARKERS,
} from "../../src/lib/contour-geometry.ts";

/** Independent mathematical surface oracle (NOT imported from production code or PL-04!). */
function oracleF(surface: Surface, x: number, y: number): number {
  switch (surface) {
    case "quadratic":
      return 0.5 * (x * x + 25 * y * y);
    case "valley":
      return 0.5 * ((1 - x) ** 2 + 10 * (y - x * x) ** 2);
    case "saddle":
      return 0.5 * (x * x - y * y);
    case "two-minima":
      return 0.25 * (x * x - 1) ** 2 + 0.5 * y * y;
  }
}

/** Independent analytic gradient oracle (verified against central differences). */
function oracleGrad(surface: Surface, x: number, y: number): { gx: number; gy: number } {
  switch (surface) {
    case "quadratic":
      return { gx: x, gy: 25 * y };
    case "valley": {
      const b = y - x * x;
      return { gx: -(1 - x) - 20 * x * b, gy: 10 * b };
    }
    case "saddle":
      return { gx: x, gy: -y };
    case "two-minima":
      return { gx: x * (x * x - 1), gy: y };
  }
}

const PAD_L = 52;
const PAD_T = 18;
const INNER_W = 468;
const INNER_H = 180;

describe("2D contour & descent-arrow geometry — M3, R1, R2 mathematical invariants", () => {
  it("M3 & R2: Rendered −∇f arrow agrees with true screen-transformed negative gradient (< 0.1°) across 400 points", () => {
    // Deterministic PRNG (ADR-0004)
    let seed = 0x13572468;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Specific critical regression points including Saddle (5, 1) and (5, 0.001) & boundary edges
    const critical: ReadonlyArray<{ surface: Surface; x: number; y: number }> = [
      { surface: "saddle", x: 5, y: 1 },
      { surface: "saddle", x: 5, y: 0.001 },
      { surface: "saddle", x: 0.001, y: 3.5 },
      { surface: "quadratic", x: 5, y: 1 },
      { surface: "quadratic", x: -4.8, y: -1.6 },
      { surface: "valley", x: 1.05, y: 1.05 },
      { surface: "valley", x: -0.5, y: 1.8 },
      { surface: "two-minima", x: -0.2, y: 1 },
      { surface: "two-minima", x: 0.0, y: 1 },
    ];

    const allPoints = [...critical];
    for (const surface of SURFACES) {
      for (let i = 0; i < 100; i++) {
        allPoints.push({
          surface,
          x: (rand() - 0.5) * 9,
          y: (rand() - 0.5) * 4,
        });
      }
    }

    let checkedArrows = 0;
    for (const { surface, x, y } of allPoints) {
      const bounds = computeSurfaceBounds(surface, [{ step: 0, x, y }]);
      const { gx, gy } = oracleGrad(surface, x, y);
      const arrow = computeDescentArrow(
        { step: 0, x, y },
        { gx, gy },
        bounds,
        INNER_W,
        INNER_H,
        PAD_L,
        PAD_T,
      );
      if (Math.hypot(gx, gy) < 1e-12) {
        assert.equal(arrow, null);
        continue;
      }
      if (!arrow) continue; // right on boundary pointing outward
      checkedArrows++;

      // True screen-space direction of -∇f:
      // d(sx)/dt = (-gx / xSpan) * innerW, d(sy)/dt = (+gy / ySpan) * innerH (y is inverted in SVG!)
      const expDx = (-gx / (bounds.xMax - bounds.xMin)) * INNER_W;
      const expDy = (gy / (bounds.yMax - bounds.yMin)) * INNER_H;
      const expNorm = Math.hypot(expDx, expDy);
      const obsDx = arrow.x2 - arrow.x1;
      const obsDy = arrow.y2 - arrow.y1;
      const obsNorm = Math.hypot(obsDx, obsDy);
      assert.ok(obsNorm >= 6);

      const cosTheta = Math.max(
        -1,
        Math.min(1, (expDx * obsDx + expDy * obsDy) / (expNorm * obsNorm)),
      );
      const angleDeg = (Math.acos(cosTheta) * 180) / Math.PI;
      assert.ok(
        angleDeg < 0.1,
        `Arrow rotated by ${angleDeg.toFixed(3)}° on ${surface} at (${x.toFixed(3)}, ${y.toFixed(3)})`,
      );

      // Independent descent check: small data step along rendered arrow MUST reduce oracleF!
      const tipData = mapSvgToData(arrow.x2, arrow.y2, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      const dirX = tipData.x - x;
      const dirY = tipData.y - y;
      const dirLen = Math.hypot(dirX, dirY);
      const eps = 1e-6 / Math.max(1, dirLen);
      const fNow = oracleF(surface, x, y);
      const fNext = oracleF(surface, x + eps * dirX, y + eps * dirY);
      assert.ok(
        fNext < fNow,
        `Arrow did not descend on ${surface} at (${x}, ${y}): fNow=${fNow}, fNext=${fNext}`,
      );
    }
    assert.ok(checkedArrows >= 350, `Expected >= 350 checked arrows, got ${checkedArrows}`);
  });

  it("Stationary points produce no spurious descent arrow", () => {
    for (const surface of SURFACES) {
      for (const m of SURFACE_MARKERS[surface]) {
        const bounds = computeSurfaceBounds(surface, [{ step: 0, x: m.x, y: m.y }]);
        const { gx, gy } = oracleGrad(surface, m.x, m.y);
        assert.ok(Math.hypot(gx, gy) < 1e-12);
        const arrow = computeDescentArrow(
          { step: 0, x: m.x, y: m.y },
          { gx, gy },
          bounds,
          INNER_W,
          INNER_H,
          PAD_L,
          PAD_T,
        );
        assert.equal(arrow, null);
      }
    }
  });

  it("R1: 56x56 marching-squares contours agree closely with exact oracleF(x, y) level sets", () => {
    for (const surface of SURFACES) {
      const start =
        surface === "valley"
          ? { step: 0, x: 1.05, y: 1.05 }
          : surface === "two-minima"
            ? { step: 0, x: -0.2, y: 1 }
            : { step: 0, x: 5, y: 1 };
      const bounds = computeSurfaceBounds(surface, [start]);

      // Symmetric full-bowl framing for quadratic (xMin < 0 < xMax, yMin < 0 < yMax)
      if (surface === "quadratic") {
        assert.ok(bounds.xMin <= -4.5 && bounds.xMax >= 5.5);
        assert.ok(bounds.yMin <= -1.2 && bounds.yMax >= 1.2);
      }

      const field = computeContours(surface, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      assert.ok(
        field.levels.length >= 5,
        `${surface} produced too few contour levels: ${field.levels.length}`,
      );
      assert.ok(field.sampleMidpoints.length >= 30, `${surface} produced too few midpoints`);

      // Verify every sampled contour midpoint satisfies |oracleF(x, y) - level| within tight tolerance
      const fScale = Math.max(1, ...field.levels.map((l) => Math.abs(l.level)));
      let maxRelErr = 0;
      for (const mp of field.sampleMidpoints) {
        const fTrue = oracleF(surface, mp.x, mp.y);
        const relErr = Math.abs(fTrue - mp.level) / Math.max(1, Math.abs(mp.level), fScale * 0.05);
        if (relErr > maxRelErr) maxRelErr = relErr;
      }
      assert.ok(
        maxRelErr < 0.04,
        `${surface} contour residual too high: maxRelErr=${maxRelErr.toFixed(4)}`,
      );

      // Verify all rendered primary labels stay >= 22 px clear of stationary markers
      const markerSvg = SURFACE_MARKERS[surface].map((m) =>
        mapDataToSvg(m.x, m.y, bounds, INNER_W, INNER_H, PAD_L, PAD_T),
      );
      let labeledCount = 0;
      for (const lvl of field.levels) {
        if (lvl.isPrimary && lvl.labelX !== null && lvl.labelY !== null) {
          labeledCount++;
          for (const mp of markerSvg) {
            const dist = Math.hypot(lvl.labelX - mp.sx, lvl.labelY - mp.sy);
            assert.ok(dist >= 22, `${surface} label ${lvl.level} collided with marker (${dist}px)`);
          }
        }
      }
      assert.ok(labeledCount >= 1, `${surface} must display at least one labeled primary contour`);
    }
  });

  it("Direct manipulation coordinate round-trip mapSvgToData(mapDataToSvg(p)) === p", () => {
    const bounds = computeSurfaceBounds("quadratic", [{ step: 0, x: 5, y: 1 }]);
    for (const [x, y] of [
      [0, 0],
      [5, 1],
      [-3.25, -1.4],
      [2.1, 0.75],
    ] as const) {
      const svg = mapDataToSvg(x, y, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      const back = mapSvgToData(svg.sx, svg.sy, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      assert.ok(Math.abs(back.x - x) < 1e-9);
      assert.ok(Math.abs(back.y - y) < 1e-9);
    }
  });
});
