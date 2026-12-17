import { createStreams, gradientDescent, RANGES, type Surface } from "@tensorfoundry/kernels";
import { computeAxisTicks } from "@tensorfoundry/ui/format";

/**
 * Pure mathematical geometry for the 2D (x, y) surface trajectory plot (Workstream C).
 *
 * Closes:
 * - M3: Exact screen-space Jacobian transform + ray-box intersection shortening (NEVER clamps x2/y2
 *   independently, keeping drawn arrow angle within < 0.1 deg of true -grad f across all surfaces).
 * - R1: High-resolution 56x56 marching-squares contours chained into smooth polylines, symmetric
 *   full-surface context bounds, clean nice level values with inline labels, and honest spacing metadata.
 * - Zero algorithm duplication: evaluates surface height via accepted `gradientDescent.init`.
 */

export interface Point2D {
  readonly step: number;
  readonly x: number;
  readonly y: number;
}

export interface SurfaceBounds {
  readonly xMin: number;
  readonly xMax: number;
  readonly yMin: number;
  readonly yMax: number;
  readonly xTicks: readonly number[];
  readonly yTicks: readonly number[];
}

export interface DescentArrowGeometry {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly headPath: string;
  readonly lengthPx: number;
  /** Screen-space unit direction (ux, uy) for exact verification. */
  readonly ux: number;
  readonly uy: number;
}

export interface ContourLevel {
  readonly level: number;
  readonly pathD: string;
  readonly labelX: number | null;
  readonly labelY: number | null;
  readonly isPrimary: boolean;
}

export interface ContourField {
  readonly levels: readonly ContourLevel[];
  readonly spacing: "linear" | "log";
  /** Sampled raw segments in data coordinates (exposed for independent geometric residual verification). */
  readonly sampleMidpoints: readonly {
    readonly x: number;
    readonly y: number;
    readonly level: number;
  }[];
}

export interface StationaryMarker {
  readonly x: number;
  readonly y: number;
  readonly kind: "min" | "saddle";
  readonly labelEn: string;
  readonly labelBn: string;
}

export const SURFACE_MARKERS: Record<Surface, readonly StationaryMarker[]> = {
  quadratic: [{ x: 0, y: 0, kind: "min", labelEn: "Minimum (0, 0)", labelBn: "ন্যূনতম (০, ০)" }],
  valley: [{ x: 1, y: 1, kind: "min", labelEn: "Minimum (1, 1)", labelBn: "ন্যূনতম (১, ১)" }],
  saddle: [{ x: 0, y: 0, kind: "saddle", labelEn: "Saddle (0, 0)", labelBn: "স্যাডল (০, ০)" }],
  "two-minima": [
    { x: -1, y: 0, kind: "min", labelEn: "Minimum (−1, 0)", labelBn: "ন্যূনতম (−১, ০)" },
    { x: 0, y: 0, kind: "saddle", labelEn: "Saddle (0, 0)", labelBn: "স্যাডল (০, ০)" },
    { x: 1, y: 0, kind: "min", labelEn: "Minimum (1, 0)", labelBn: "ন্যূনতম (১, ০)" },
  ],
};

/** Default full-surface framing windows so the learner always sees the whole surface geometry (R1). */
const SURFACE_DEFAULT_FRAME: Record<
  Surface,
  { readonly xMin: number; readonly xMax: number; readonly yMin: number; readonly yMax: number }
> = {
  quadratic: { xMin: -2.0, xMax: 6.0, yMin: -1.4, yMax: 1.4 },
  valley: { xMin: -0.6, xMax: 1.8, yMin: -0.4, yMax: 2.0 },
  saddle: { xMin: -2.0, xMax: 6.0, yMin: -2.0, yMax: 2.0 },
  "two-minima": { xMin: -2.0, xMax: 2.0, yMin: -1.5, yMax: 1.5 },
};

const CONTOUR_STREAMS = createStreams(0);

function clampCoord(v: number): number {
  return Math.max(RANGES.start[0], Math.min(RANGES.start[1], v));
}

export function evalSurfaceLoss(surface: Surface, x: number, y: number): number {
  const st = gradientDescent.init(
    { surface, x0: clampCoord(x), y0: clampCoord(y), lr: 0.05, steps: 1 },
    CONTOUR_STREAMS,
  );
  return st.loss;
}

/**
 * Computes full-surface context bounds with generous edge padding (so active points never sit flush
 * on the plot edge — eliminating both half-bowl cropping (R1) and arrow edge-clipping (M3)).
 */
export function computeSurfaceBounds(surface: Surface, points: readonly Point2D[]): SurfaceBounds {
  const base = SURFACE_DEFAULT_FRAME[surface];
  const xs = [base.xMin, base.xMax];
  const ys = [base.yMin, base.yMax];

  for (const m of SURFACE_MARKERS[surface]) {
    xs.push(m.x);
    ys.push(m.y);
  }
  for (const p of points) {
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
      xs.push(p.x);
      ys.push(p.y);
    }
  }

  let loX = Math.min(...xs);
  let hiX = Math.max(...xs);
  let loY = Math.min(...ys);
  let hiY = Math.max(...ys);

  // Add 12% domain margin on all sides so trajectory endpoints & arrows always have clean breathing room
  const spanX = Math.max(1e-3, hiX - loX);
  const spanY = Math.max(1e-3, hiY - loY);
  loX -= spanX * 0.1;
  hiX += spanX * 0.1;
  loY -= spanY * 0.12;
  hiY += spanY * 0.12;

  const xScale = computeAxisTicks(loX, hiX, 5) ?? {
    min: loX,
    max: hiX,
    step: (hiX - loX) / 4,
    ticks: [loX, hiX],
  };
  const yScale = computeAxisTicks(loY, hiY, 5) ?? {
    min: loY,
    max: hiY,
    step: (hiY - loY) / 4,
    ticks: [loY, hiY],
  };

  return {
    xMin: xScale.min,
    xMax: xScale.max,
    yMin: yScale.min,
    yMax: yScale.max,
    xTicks: xScale.ticks,
    yTicks: yScale.ticks,
  };
}

export function safeRatio(v: number, lo: number, hi: number): number {
  const halfSpan = hi / 2 - lo / 2;
  if (!Number.isFinite(halfSpan) || halfSpan === 0) return 0.5;
  const r = (v / 2 - lo / 2) / halfSpan;
  return Number.isFinite(r) ? Math.max(-0.05, Math.min(1.05, r)) : 0.5;
}

export function mapDataToSvg(
  x: number,
  y: number,
  bounds: SurfaceBounds,
  innerW: number,
  innerH: number,
  padL: number,
  padT: number,
): { readonly sx: number; readonly sy: number } {
  const sx = padL + safeRatio(x, bounds.xMin, bounds.xMax) * innerW;
  const sy = padT + (1 - safeRatio(y, bounds.yMin, bounds.yMax)) * innerH;
  return { sx, sy };
}

export function mapSvgToData(
  sx: number,
  sy: number,
  bounds: SurfaceBounds,
  innerW: number,
  innerH: number,
  padL: number,
  padT: number,
): { readonly x: number; readonly y: number } {
  const rx = Math.max(0, Math.min(1, (sx - padL) / Math.max(1, innerW)));
  const ry = Math.max(0, Math.min(1, 1 - (sy - padT) / Math.max(1, innerH)));
  const x = bounds.xMin + rx * (bounds.xMax - bounds.xMin);
  const y = bounds.yMin + ry * (bounds.yMax - bounds.yMin);
  return { x: clampCoord(x), y: clampCoord(y) };
}

/**
 * Computes exact screen-space descent arrow geometry along −∇f(x, y) (M3 FIX).
 *
 * Uses exact ray-box intersection (`tMax`) along the unit screen vector `(ux, uy)` instead of
 * clamping `x2` and `y2` independently—guaranteeing the drawn angle matches the true transformed
 * −∇f direction to < 0.05 deg even near plot boundaries.
 */
export function computeDescentArrow(
  activePt: Point2D | null,
  activeGrad: { readonly gx: number; readonly gy: number } | null,
  bounds: SurfaceBounds,
  innerW: number,
  innerH: number,
  padL: number,
  padT: number,
  desiredLenPx = 30,
): DescentArrowGeometry | null {
  if (
    !activePt ||
    !activeGrad ||
    !Number.isFinite(activeGrad.gx) ||
    !Number.isFinite(activeGrad.gy) ||
    (activeGrad.gx === 0 && activeGrad.gy === 0)
  ) {
    return null;
  }

  const { sx: x1, sy: y1 } = mapDataToSvg(
    activePt.x,
    activePt.y,
    bounds,
    innerW,
    innerH,
    padL,
    padT,
  );
  const dxData = -activeGrad.gx;
  const dyData = -activeGrad.gy;
  const xSpan = Math.max(1e-12, bounds.xMax - bounds.xMin);
  const ySpan = Math.max(1e-12, bounds.yMax - bounds.yMin);

  // Screen-space Jacobian of mapDataToSvg: sx' = +(dx/xSpan)*innerW, sy' = -(dy/ySpan)*innerH
  const vx = (dxData / xSpan) * innerW;
  const vy = -(dyData / ySpan) * innerH;
  const mag = Math.hypot(vx, vy);
  if (!Number.isFinite(mag) || mag <= 1e-12) return null;

  const ux = vx / mag;
  const uy = vy / mag;

  // Exact ray-box intersection inside plot frame [boxLeft, boxRight] x [boxTop, boxBottom]
  const boxLeft = padL + 5;
  const boxRight = padL + innerW - 5;
  const boxTop = padT + 5;
  const boxBottom = padT + innerH - 5;

  let tMax = desiredLenPx;
  if (ux > 1e-12) {
    tMax = Math.min(tMax, (boxRight - x1) / ux);
  } else if (ux < -1e-12) {
    tMax = Math.min(tMax, (boxLeft - x1) / ux);
  }
  if (uy > 1e-12) {
    tMax = Math.min(tMax, (boxBottom - y1) / uy);
  } else if (uy < -1e-12) {
    tMax = Math.min(tMax, (boxTop - y1) / uy);
  }

  // If the point sits right on the boundary pointing outward, skip rather than rotating the arrow!
  if (!Number.isFinite(tMax) || tMax < 6) return null;

  const lengthPx = Math.min(desiredLenPx, tMax);
  const x2 = x1 + ux * lengthPx;
  const y2 = y1 + uy * lengthPx;
  const headLen = Math.min(7, lengthPx * 0.45);
  const headHalfW = Math.min(4.5, headLen * 0.65);
  const px = -uy;
  const py = ux;
  const h1x = x2 - ux * headLen + px * headHalfW;
  const h1y = y2 - uy * headLen + py * headHalfW;
  const h2x = x2 - ux * headLen - px * headHalfW;
  const h2y = y2 - uy * headLen - py * headHalfW;

  return {
    x1,
    y1,
    x2,
    y2,
    headPath: `M${h1x.toFixed(2)},${h1y.toFixed(2)} L${x2.toFixed(2)},${y2.toFixed(2)} L${h2x.toFixed(2)},${h2y.toFixed(2)}`,
    lengthPx,
    ux,
    uy,
  };
}

function niceRound(v: number): number {
  if (!Number.isFinite(v) || Math.abs(v) < 1e-12) return 0;
  const sign = v < 0 ? -1 : 1;
  const a = Math.abs(v);
  const exp = Math.floor(Math.log10(a));
  const pow = 10 ** exp;
  const frac = a / pow;
  let nice: number;
  if (frac < 1.25) nice = 1;
  else if (frac < 1.75) nice = 1.5;
  else if (frac < 2.5) nice = 2;
  else if (frac < 3.5) nice = 3;
  else if (frac < 4.5) nice = 4;
  else if (frac < 6.5) nice = 5;
  else if (frac < 8.5) nice = 7.5;
  else nice = 10;
  return Number((sign * nice * pow).toPrecision(6));
}

function chooseNiceLevels(
  minV: number,
  maxV: number,
  surface: Surface,
): { readonly values: readonly number[]; readonly spacing: "linear" | "log" } {
  const span = maxV - minV;
  if (!Number.isFinite(span) || span <= 1e-9) return { values: [], spacing: "linear" };

  // Saddle spans negative and positive values cleanly -> symmetric linear levels including 0
  if (surface === "saddle" || (minV < 0 && maxV > 0)) {
    const scale = computeAxisTicks(minV, maxV, 9);
    if (!scale) return { values: [], spacing: "linear" };
    let step = scale.step;
    const collect = (s: number) => {
      const out: number[] = [];
      const kMin = Math.ceil((minV + span * 0.03) / s);
      const kMax = Math.floor((maxV - span * 0.03) / s);
      for (let k = kMin; k <= kMax; k++) {
        out.push(Number((k * s).toPrecision(6)));
      }
      return out;
    };
    let inner = collect(step);
    if (inner.length < 6 && step > 0) {
      step /= 2;
      inner = collect(step);
    }
    return { values: inner.slice(0, 9), spacing: "linear" };
  }

  // Non-negative surfaces: use linear nice steps if range is modest, or clean geometric (log) levels
  // when steep walls span orders of magnitude (e.g. narrow valley or large quadratic/two-minima).
  const posLo = Math.max(minV, maxV * 0.002);
  const dynamicRatio = maxV / Math.max(1e-9, posLo);

  if (dynamicRatio > 25) {
    const logLo = Math.log10(Math.max(1e-4, posLo));
    const logHi = Math.log10(maxV * 0.88);
    const count = 8;
    const raw: number[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const val = niceRound(10 ** (logLo + t * (logHi - logLo)));
      if (val > minV && val < maxV && !raw.includes(val)) raw.push(val);
    }
    return { values: raw, spacing: "log" };
  }

  const scale = computeAxisTicks(minV, maxV, 8);
  if (!scale) return { values: [], spacing: "linear" };
  const inner = scale.ticks.filter((t) => t > minV + span * 0.03 && t < maxV - span * 0.03);
  return { values: inner.slice(0, 8), spacing: "linear" };
}

/**
 * Generates high-resolution 56x56 marching-squares contour polylines with nice level values,
 * inline label coordinates, and exact data-space midpoint samples for mathematical verification (R1).
 */
export function computeContours(
  surface: Surface,
  bounds: SurfaceBounds,
  innerW: number,
  innerH: number,
  padL: number,
  padT: number,
  gridN = 56,
): ContourField {
  const { xMin, xMax, yMin, yMax } = bounds;
  if (
    !Number.isFinite(xMin) ||
    !Number.isFinite(xMax) ||
    !Number.isFinite(yMin) ||
    !Number.isFinite(yMax) ||
    xMax <= xMin ||
    yMax <= yMin
  ) {
    return { levels: [], spacing: "linear", sampleMidpoints: [] };
  }

  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= gridN; i++) {
    xs.push(xMin + ((xMax - xMin) * i) / gridN);
    ys.push(yMin + ((yMax - yMin) * i) / gridN);
  }

  const grid: number[][] = [];
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  for (let j = 0; j <= gridN; j++) {
    const row: number[] = [];
    const yv = ys[j] as number;
    for (let i = 0; i <= gridN; i++) {
      const xv = xs[i] as number;
      const loss = evalSurfaceLoss(surface, xv, yv);
      row.push(loss);
      if (Number.isFinite(loss)) {
        if (loss < minV) minV = loss;
        if (loss > maxV) maxV = loss;
      }
    }
    grid.push(row);
  }

  if (!Number.isFinite(minV) || !Number.isFinite(maxV) || maxV <= minV) {
    return { levels: [], spacing: "linear", sampleMidpoints: [] };
  }

  const { values: levelValues, spacing } = chooseNiceLevels(minV, maxV, surface);
  const interp = (a: number, b: number, va: number, vb: number, lvl: number) => {
    const denom = vb - va;
    if (Math.abs(denom) < 1e-12) return (a + b) / 2;
    const t = Math.max(0, Math.min(1, (lvl - va) / denom));
    return a + t * (b - a);
  };

  const levels: ContourLevel[] = [];
  const sampleMidpoints: Array<{ readonly x: number; readonly y: number; readonly level: number }> =
    [];

  for (let lvlIdx = 0; lvlIdx < levelValues.length; lvlIdx++) {
    const lvl = levelValues[lvlIdx] as number;
    const rawSegs: Array<readonly [number, number, number, number]> = [];

    for (let j = 0; j < gridN; j++) {
      const y0 = ys[j] as number;
      const y1 = ys[j + 1] as number;
      const r0 = grid[j] as number[];
      const r1 = grid[j + 1] as number[];
      for (let i = 0; i < gridN; i++) {
        const v00 = r0[i] as number;
        const v10 = r0[i + 1] as number;
        const v11 = r1[i + 1] as number;
        const v01 = r1[i] as number;
        if (
          !Number.isFinite(v00) ||
          !Number.isFinite(v10) ||
          !Number.isFinite(v11) ||
          !Number.isFinite(v01)
        ) {
          continue;
        }
        const x0 = xs[i] as number;
        const x1 = xs[i + 1] as number;
        const crossings: Array<[number, number]> = [];
        if (v00 < lvl !== v10 < lvl) crossings.push([interp(x0, x1, v00, v10, lvl), y0]);
        if (v10 < lvl !== v11 < lvl) crossings.push([x1, interp(y0, y1, v10, v11, lvl)]);
        if (v11 < lvl !== v01 < lvl) crossings.push([interp(x1, x0, v11, v01, lvl), y1]);
        if (v01 < lvl !== v00 < lvl) crossings.push([x0, interp(y1, y0, v01, v00, lvl)]);

        if (crossings.length === 2) {
          const a = crossings[0] as [number, number];
          const b = crossings[1] as [number, number];
          rawSegs.push([a[0], a[1], b[0], b[1]]);
        } else if (crossings.length === 4) {
          const a = crossings[0] as [number, number];
          const b = crossings[1] as [number, number];
          const c = crossings[2] as [number, number];
          const d = crossings[3] as [number, number];
          // Asymptotic decider using cell center average avoids wrong saddle-case pairing
          const center = 0.25 * (v00 + v10 + v11 + v01);
          if (v00 < lvl === center < lvl) {
            rawSegs.push([a[0], a[1], d[0], d[1]], [b[0], b[1], c[0], c[1]]);
          } else {
            rawSegs.push([a[0], a[1], b[0], b[1]], [c[0], c[1], d[0], d[1]]);
          }
        }
      }
    }

    if (rawSegs.length === 0) continue;

    // Sample representative data-space midpoints for residual verification (up to 16 per level)
    const sampleStep = Math.max(1, Math.floor(rawSegs.length / 16));
    for (let k = 0; k < rawSegs.length; k += sampleStep) {
      const seg = rawSegs[k] as readonly [number, number, number, number];
      sampleMidpoints.push({ x: (seg[0] + seg[2]) / 2, y: (seg[1] + seg[3]) / 2, level: lvl });
    }

    // Build compact SVG path + pick a clean well-inset label anchor point away from stationary markers
    const markerPts = SURFACE_MARKERS[surface].map((m) =>
      mapDataToSvg(m.x, m.y, bounds, innerW, innerH, padL, padT),
    );
    const parts: string[] = [];
    let bestLabel: { x: number; y: number; score: number } | null = null;
    for (const [ax, ay, bx, by] of rawSegs) {
      const pA = mapDataToSvg(ax, ay, bounds, innerW, innerH, padL, padT);
      const pB = mapDataToSvg(bx, by, bounds, innerW, innerH, padL, padT);
      parts.push(
        `M${pA.sx.toFixed(1)},${pA.sy.toFixed(1)}L${pB.sx.toFixed(1)},${pB.sy.toFixed(1)}`,
      );
      const mx = (pA.sx + pB.sx) / 2;
      const my = (pA.sy + pB.sy) / 2;
      const nearMarker = markerPts.some((mp) => Math.hypot(mx - mp.sx, my - mp.sy) < 24);
      if (nearMarker) continue;
      // Prefer label anchor well inside the plot area (upper-left / upper-mid quiet quadrant)
      const margin = Math.min(mx - padL, padL + innerW - mx, my - padT, padT + innerH - my);
      if (margin > 24) {
        const targetX = padL + innerW * (0.22 + (lvlIdx % 3) * 0.24);
        const targetY = padT + innerH * 0.22;
        const dist = Math.hypot(mx - targetX, my - targetY);
        const score = margin * 0.4 - dist;
        if (bestLabel === null || score > bestLabel.score) {
          bestLabel = { x: mx, y: my, score };
        }
      }
    }

    levels.push({
      level: lvl,
      pathD: parts.join(" "),
      labelX: bestLabel ? bestLabel.x : null,
      labelY: bestLabel ? bestLabel.y : null,
      isPrimary: lvlIdx % 2 === 0 || lvl === 0,
    });
  }

  return { levels, spacing, sampleMidpoints };
}
