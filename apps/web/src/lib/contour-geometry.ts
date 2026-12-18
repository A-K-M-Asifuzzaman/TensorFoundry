import { evaluate, RANGES, type Surface } from "@tensorfoundry/kernels";
import { computeAxisTicks } from "@tensorfoundry/ui/format";

/**
 * Geometry of the (x, y) chart: axes, contour lines and the arrow of steepest descent.
 *
 * Contour lines are solved, not interpolated on a grid. On each of the four surfaces f(x, y) = c is
 * a quadratic equation in y, so every corner of a drawn line lies on the level set up to rounding,
 * at any distance from the origin and also where two branches meet at a saddle. Only the straight
 * piece between two corners differs from the curve. Error bound: docs/laboratory-development.md.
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
  /** Connected pieces in data coordinates. `pathD` draws the same corners in pixels. */
  readonly lines: readonly (readonly (readonly [x: number, y: number])[])[];
  readonly pathD: string;
  readonly labelX: number | null;
  readonly labelY: number | null;
}

export interface ContourField {
  readonly levels: readonly ContourLevel[];
  readonly spacing: "linear" | "log";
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
  return Number.isFinite(r) ? r : 0.5;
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
  // This picks a start, so it stays in the accepted range. The drawn surface has no such limit.
  const start = (v: number) => Math.max(RANGES.start[0], Math.min(RANGES.start[1], v));
  return {
    x: start(bounds.xMin + rx * (bounds.xMax - bounds.xMin)),
    y: start(bounds.yMin + ry * (bounds.yMax - bounds.yMin)),
  };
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
 * Largest accepted distance, in pixels, between the middle of a drawn piece and the curve. For a
 * smooth arc the distance to its chord is greatest near the middle, so this limits the whole piece.
 */
export const LEVEL_TOLERANCE_PX = 0.1;
const MAX_HALVINGS = 12;

/**
 * The level set f(x, y) = c as y = centre(x) +- sqrt(square(x)), with the x values where its shape
 * changes: the ends of a branch (square = 0) and x = 0, where branches meet at the level of a saddle.
 */
function levelBranch(surface: Surface, c: number) {
  const r = Math.sqrt(Math.max(0, 2 * c));
  switch (surface) {
    case "quadratic":
      return { centre: () => 0, square: (x: number) => ((r - x) * (r + x)) / 25, breaks: [-r, r] };
    case "valley":
      return {
        centre: (x: number) => x * x,
        square: (x: number) => ((r - (1 - x)) * (r + (1 - x))) / 10,
        breaks: [1 - r, 1 + r],
      };
    case "saddle":
      return {
        centre: () => 0,
        square: (x: number) => (c > 0 ? (x - r) * (x + r) : x * x - 2 * c),
        breaks: [-r, 0, r],
      };
    case "two-minima": {
      // (4c - (x^2 - 1)^2) / 2 as a product, so it stays accurate where a branch ends.
      const s = 2 * Math.sqrt(Math.max(0, c));
      const outer = Math.sqrt(1 + s);
      const inner = Math.sqrt(Math.max(0, 1 - s));
      return {
        centre: () => 0,
        square: (x: number) => ((outer - x) * (outer + x) * (s - 1 + x * x)) / 2,
        breaks: [-outer, -inner, 0, inner, outer],
      };
    }
  }
}

type Corner = readonly [x: number, y: number];

/** The level set inside the chart, as connected pieces that follow it to `LEVEL_TOLERANCE_PX`. */
export function traceLevel(
  surface: Surface,
  c: number,
  { xMin, xMax, yMin, yMax }: SurfaceBounds,
  perX: number,
  perY: number,
): Corner[][] {
  const { centre, square, breaks } = levelBranch(surface, c);
  const stops = [xMin, ...breaks.filter((x) => x > xMin && x < xMax), xMax].sort((a, b) => a - b);
  const lines: Corner[][] = [];
  for (let k = 1; k < stops.length; k++) {
    const a = stops[k - 1] as number;
    const b = stops[k] as number;
    if (a === b || !(square((a + b) / 2) > 0)) continue;
    // x = middle - half * cos(angle). At the end of a branch y changes like a square root, which is
    // steep in x but smooth in the angle.
    const at = (side: 1 | -1, t: number): Corner => {
      const x = t === 0 ? a : t === 1 ? b : (a + b) / 2 - ((b - a) / 2) * Math.cos(Math.PI * t);
      return [x, centre(x) + side * Math.sqrt(Math.max(0, square(x)))];
    };
    for (const side of [1, -1] as const) {
      const line: Corner[] = [at(side, 0)];
      const halve = (t0: number, p: Corner, t1: number, q: Corner, depth: number) => {
        const t = (t0 + t1) / 2;
        const m = at(side, t);
        const ys = [p[1], m[1], q[1]];
        const outside = ys.every((y) => y > yMax) || ys.every((y) => y < yMin);
        if (
          depth < MAX_HALVINGS &&
          !outside &&
          offChord(p, m, q, perX, perY) > LEVEL_TOLERANCE_PX
        ) {
          halve(t0, p, t, m, depth + 1);
          halve(t, m, t1, q, depth + 1);
        } else line.push(m, q);
      };
      const pieces = 24;
      for (let i = 0; i < pieces; i++) {
        const t1 = (i + 1) / pieces;
        halve(i / pieces, line.at(-1) as Corner, t1, at(side, t1), 0);
      }
      lines.push(...insideOf(line, yMin, yMax));
    }
  }
  return lines;
}

/** Distance in pixels of a point from the line through two others. */
function offChord(p: Corner, m: Corner, q: Corner, perX: number, perY: number): number {
  const dx = (q[0] - p[0]) * perX;
  const dy = (q[1] - p[1]) * perY;
  const mx = (m[0] - p[0]) * perX;
  const my = (m[1] - p[1]) * perY;
  const size = Math.hypot(dx, dy);
  return size === 0 ? Math.hypot(mx, my) : Math.abs(mx * dy - my * dx) / size;
}

/** Cuts a line where it leaves the chart. Nothing is moved: parts outside are only not drawn. */
function insideOf(line: readonly Corner[], yMin: number, yMax: number): Corner[][] {
  const out: Corner[][] = [];
  let piece: Corner[] = [];
  const close = () => {
    if (piece.length > 1) out.push(piece);
    piece = [];
  };
  const inside = ([, y]: Corner) => y >= yMin && y <= yMax;
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1] as Corner;
    const q = line[i] as Corner;
    if (Math.max(p[1], q[1]) < yMin || Math.min(p[1], q[1]) > yMax) {
      close();
      continue;
    }
    const edge = (c: Corner): Corner => {
      if (inside(c)) return c;
      const y = c[1] < yMin ? yMin : yMax;
      return [p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]), y];
    };
    if (piece.length === 0) piece.push(edge(p));
    piece.push(edge(q));
    if (!inside(q)) close();
  }
  close();
  return out;
}

/** Smallest and largest height in the chart, from a grid and the stationary points. */
function heightRange(surface: Surface, { xMin, xMax, yMin, yMax }: SurfaceBounds) {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  const see = (x: number, y: number) => {
    const { loss } = evaluate(surface, x, y);
    if (!Number.isFinite(loss)) return;
    low = Math.min(low, loss);
    high = Math.max(high, loss);
  };
  for (let i = 0; i <= 32; i++) {
    for (let j = 0; j <= 32; j++) {
      see(xMin + ((xMax - xMin) * i) / 32, yMin + ((yMax - yMin) * j) / 32);
    }
  }
  for (const m of SURFACE_MARKERS[surface]) {
    if (m.x >= xMin && m.x <= xMax && m.y >= yMin && m.y <= yMax) see(m.x, m.y);
  }
  return { low, high };
}

/** Contour lines at round heights, with a place for the label of each. */
export function computeContours(
  surface: Surface,
  bounds: SurfaceBounds,
  innerW: number,
  innerH: number,
  padL: number,
  padT: number,
): ContourField {
  const none: ContourField = { levels: [], spacing: "linear" };
  const { xMin, xMax, yMin, yMax } = bounds;
  if (![xMin, xMax, yMin, yMax].every(Number.isFinite) || xMax <= xMin || yMax <= yMin) return none;
  const { low, high } = heightRange(surface, bounds);
  if (!(high > low)) return none;

  const perX = innerW / (xMax - xMin);
  const perY = innerH / (yMax - yMin);
  const toPx = ([x, y]: Corner) => [padL + (x - xMin) * perX, padT + (yMax - y) * perY] as const;
  const markers = SURFACE_MARKERS[surface].map((m) => toPx([m.x, m.y]));
  const { values, spacing } = chooseNiceLevels(low, high, surface);

  const levels: ContourLevel[] = [];
  const taken: (readonly [number, number])[] = [];
  for (const level of values) {
    const lines = traceLevel(surface, level, bounds, perX, perY);
    if (lines.length === 0) continue;
    const pixels = lines.map((line) => line.map(toPx));
    const pathD = pixels
      .map((line) => `M${line.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join("L")}`)
      .join("");

    // The label sits on its line, away from the frame, the stationary points and other labels.
    let label: readonly [number, number] | null = null;
    let best = 0;
    for (const p of pixels.flat()) {
      const [px, py] = p;
      const room = Math.min(
        px - padL - 20,
        padL + innerW - 20 - px,
        py - padT - 10,
        padT + innerH - 10 - py,
      );
      const away = [...markers, ...taken].reduce(
        (least, [ox, oy]) => Math.min(least, Math.hypot(px - ox, (py - oy) * 1.8)),
        120,
      );
      const score = Math.min(room, 40) + away;
      if (room > 0 && away > 40 && score > best) {
        best = score;
        label = p;
      }
    }
    if (label) taken.push(label);
    levels.push({ level, lines, pathD, labelX: label?.[0] ?? null, labelY: label?.[1] ?? null });
  }
  return { levels, spacing };
}
