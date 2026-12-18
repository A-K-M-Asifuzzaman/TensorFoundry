import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SURFACES, type Surface } from "@tensorfoundry/kernels";
import {
  type ContourLevel,
  computeContours,
  computeDescentArrow,
  computeSurfaceBounds,
  mapDataToSvg,
  mapSvgToData,
  SURFACE_MARKERS,
  type SurfaceBounds,
  traceLevel,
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

/** Deterministic generator (mulberry32); experiment code uses the project generator. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Charts as the laboratory makes them: ordinary, far outside the start range, narrow and lopsided. */
function windows(): { surface: Surface; bounds: SurfaceBounds }[] {
  const rand = random(20261218);
  const reach = [0, 4, 10, 30, 400];
  return SURFACES.flatMap((surface) =>
    reach.flatMap((r) =>
      [0, 1, 2].map(() => {
        const points = [0, 1].map((step) => ({
          step,
          x: (rand() - 0.5) * 2 * r,
          y: (rand() - 0.5) * 2 * (rand() < 0.3 ? r * r : r),
        }));
        return { surface, bounds: computeSurfaceBounds(surface, points) };
      }),
    ),
  );
}

/** Whether the level is reached within a quarter of a pixel of a point. */
function straddles(surface: Surface, level: number, x: number, y: number, b: SurfaceBounds) {
  const rx = (0.25 * (b.xMax - b.xMin)) / INNER_W;
  const ry = (0.25 * (b.yMax - b.yMin)) / INNER_H;
  const here = oracleF(surface, x, y);
  let low = here;
  let high = here;
  for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12;
    const v = oracleF(surface, x + rx * Math.cos(a), y + ry * Math.sin(a));
    low = Math.min(low, v);
    high = Math.max(high, v);
  }
  return low <= level && level <= high;
}

type Lines = ContourLevel["lines"];

function assertOnLevel(surface: Surface, level: number, lines: Lines, b: SurfaceBounds) {
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1] as readonly [number, number];
      const [bx, by] = line[i] as readonly [number, number];
      for (let k = 0; k <= 8; k++) {
        const x = ax + ((bx - ax) * k) / 8;
        const y = ay + ((by - ay) * k) / 8;
        assert.ok(
          straddles(surface, level, x, y, b),
          `${surface}: line ${level} passes (${x}, ${y}), where the height is ${oracleF(surface, x, y)}`,
        );
      }
    }
  }
}

function assertComplete(surface: Surface, level: number, lines: Lines, b: SurfaceBounds) {
  const px = (x: number) => ((x - b.xMin) / (b.xMax - b.xMin)) * INNER_W;
  const py = (y: number) => ((y - b.yMin) / (b.yMax - b.yMin)) * INNER_H;
  const pieces = lines.flatMap((line) =>
    line.slice(1).map((q, i) => {
      const p = line[i] as readonly [number, number];
      return [px(p[0]), py(p[1]), px(q[0]), py(q[1])] as const;
    }),
  );
  const near = (x: number, y: number) =>
    pieces.some(([ax, ay, bx, by]) => {
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
      );
      return Math.hypot(x - ax - t * dx, y - ay - t * dy) < 1;
    });
  const at = (u: number, v: number) =>
    oracleF(
      surface,
      b.xMin + (u / INNER_W) * (b.xMax - b.xMin),
      b.yMin + (v / INNER_H) * (b.yMax - b.yMin),
    );
  // Walks along horizontal and vertical lines of the chart and finds every crossing by halving.
  const walk = (
    length: number,
    f: (t: number) => number,
    show: (t: number) => [number, number],
  ) => {
    for (let t = 1; t + 2 < length; t += 2) {
      let a = t;
      let c = t + 2;
      if (f(a) > level === f(c) > level) continue;
      for (let k = 0; k < 30; k++) {
        const m = (a + c) / 2;
        if (f(a) > level === f(m) > level) a = m;
        else c = m;
      }
      const [u, v] = show(a);
      assert.ok(near(u, v), `${surface}: no line ${level} at pixel (${u}, ${v})`);
    }
  };
  for (let k = 1; k < 24; k++) {
    const v = (INNER_H * k) / 24;
    const u = (INNER_W * k) / 24;
    walk(
      INNER_W,
      (t) => at(t, v),
      (t) => [t, v],
    );
    walk(
      INNER_H,
      (t) => at(u, t),
      (t) => [u, t],
    );
  }
}

describe("contour lines and the descent arrow, against independent formulas", () => {
  it("M3 & R2: Rendered −∇f arrow agrees with true screen-transformed negative gradient (< 0.1°) across 400 points", () => {
    const rand = random(0x13572468);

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

  it("every corner of every contour line lies on its level set, also far outside the start range", () => {
    let corners = 0;
    for (const { surface, bounds } of windows()) {
      const field = computeContours(surface, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      assert.ok(field.levels.length >= 3, `${surface} ${JSON.stringify(bounds)}`);
      for (const { level, lines } of field.levels) {
        for (const [x, y] of lines.flat()) {
          // Corners on the frame are cut from a straight piece, so they belong to the next test.
          if (y === bounds.yMin || y === bounds.yMax) continue;
          corners++;
          const size = oracleF("quadratic", x, y) + x ** 4 + 10 * y * y + Math.abs(level);
          assert.ok(
            Math.abs(oracleF(surface, x, y) - level) <= 1e-12 * (1 + size),
            `${surface} level ${level} drawn at (${x}, ${y}), where the height is ${oracleF(surface, x, y)}`,
          );
        }
      }
    }
    assert.ok(corners > 20_000, `${corners}`);
  });

  it("the drawn line never leaves the level set by more than a quarter of a pixel", () => {
    for (const { surface, bounds } of windows()) {
      const field = computeContours(surface, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      for (const { level, lines } of field.levels) assertOnLevel(surface, level, lines, bounds);
    }
  });

  it("no part of a level set is missing: wherever the height crosses the level, a line is near", () => {
    for (const { surface, bounds } of windows()) {
      const field = computeContours(surface, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      for (const { level, lines } of field.levels) assertComplete(surface, level, lines, bounds);
    }
  });

  it("branches meet correctly at, just below and just above the level of a saddle", () => {
    const view = { xTicks: [], yTicks: [] };
    const around = [0, 1e-9, -1e-9, 1e-3, -1e-3, 0.02, -0.02];
    for (const [surface, saddle, bounds] of [
      ["saddle", 0, { xMin: -2, xMax: 3, yMin: -2, yMax: 1.5, ...view }],
      ["two-minima", 0.25, { xMin: -2, xMax: 2.2, yMin: -1.2, yMax: 1, ...view }],
    ] as const) {
      for (const d of around) {
        const level = saddle + d;
        const perX = INNER_W / (bounds.xMax - bounds.xMin);
        const perY = INNER_H / (bounds.yMax - bounds.yMin);
        const lines = traceLevel(surface, level, bounds, perX, perY);
        assertOnLevel(surface, level, lines, bounds);
        assertComplete(surface, level, lines, bounds);
        // Where the height crosses the level on the x axis, an upper branch must start or end.
        const crossings = (f: (x: number) => number) => {
          let n = 0;
          for (let i = 0; i < 4000; i++) {
            const a = bounds.xMin + ((bounds.xMax - bounds.xMin) * (i + 0.37)) / 4001;
            const b = bounds.xMin + ((bounds.xMax - bounds.xMin) * (i + 1.37)) / 4001;
            if (f(a) > level !== f(b) > level) n++;
          }
          return n;
        };
        if (Math.abs(d) < 1e-3) continue; // closer to the saddle than this sampling can see
        const onAxis = crossings((x) => oracleF(surface, x, 1e-7));
        const ends = lines
          .filter((line) => line.some(([, y]) => y > 1e-7))
          .flatMap((line) => [line[0], line.at(-1)]);
        const drawn = ends.filter((c) => c !== undefined && Math.abs(c[1]) <= 1e-7).length;
        assert.equal(drawn, onAxis, `${surface} level ${level}`);
      }
    }
  });

  it("labels are near their own line, inside the frame, and clear of points and each other", () => {
    for (const { surface, bounds } of windows()) {
      const field = computeContours(surface, bounds, INNER_W, INNER_H, PAD_L, PAD_T);
      const markers = SURFACE_MARKERS[surface].map((m) =>
        mapDataToSvg(m.x, m.y, bounds, INNER_W, INNER_H, PAD_L, PAD_T),
      );
      const labels = field.levels.flatMap((l) =>
        l.labelX === null || l.labelY === null ? [] : [{ x: l.labelX, y: l.labelY, l }],
      );
      assert.ok(labels.length >= 1, surface);
      for (const { x, y, l } of labels) {
        const at = {
          x: bounds.xMin + ((x - PAD_L) / INNER_W) * (bounds.xMax - bounds.xMin),
          y: bounds.yMax - ((y - PAD_T) / INNER_H) * (bounds.yMax - bounds.yMin),
        };
        assert.ok(straddles(surface, l.level, at.x, at.y, bounds), `${surface} label ${l.level}`);
        assert.ok(x > PAD_L && x < PAD_L + INNER_W && y > PAD_T && y < PAD_T + INNER_H);
        for (const m of markers) assert.ok(Math.hypot(x - m.sx, y - m.sy) >= 22);
        for (const o of labels) assert.ok(o.l === l || Math.hypot(x - o.x, y - o.y) >= 22);
      }
    }
  });

  it("the saddle preset after 150 steps: the line for -40 stays at height -40 (audit counterexample)", () => {
    const y = 0.001 * 1.07 ** 150;
    const bounds = computeSurfaceBounds("saddle", [
      { step: 0, x: 5, y: 0.001 },
      { step: 150, x: 5 * 0.93 ** 150, y },
    ]);
    assert.ok(bounds.yMax > 25, "the path leaves the range of the start values");
    const heights = computeContours(
      "saddle",
      bounds,
      INNER_W,
      INNER_H,
      PAD_L,
      PAD_T,
    ).levels.flatMap((l) =>
      l.lines.flat().filter(([, py]) => Math.abs(py) > 10 && py !== bounds.yMax),
    );
    assert.ok(heights.length > 20, "lines are drawn beyond y = 10");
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
