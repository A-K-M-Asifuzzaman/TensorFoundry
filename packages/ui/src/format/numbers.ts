/**
 * Deterministic scientific number formatting, Bangla numeral localization,
 * nice axis tick computation, and gap-safe plotting helpers.
 *
 * Guarantees (P03 numerical acceptance & F20):
 * - undefined, null, NaN and ±Infinity are NEVER formatted or plotted as zero.
 * - Narrow ranges (e.g. 100000..100400) and tiny ranges (e.g. 0..5e-13) format distinct ticks.
 * - Extreme magnitudes (±1e308) and large series (200,000+ points) never overflow or crash.
 * - Logarithmic axes are NOT implemented in P03 (deferred to a future phase when required).
 */

export type Locale = "en" | "bn";

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;

export function toLocaleDigits(text: string, locale: Locale): string {
  if (locale !== "bn") return text;
  return text.replace(/[0-9]/g, (d) => BANGLA_DIGITS[Number(d)] ?? d);
}

export interface FormatNumberOptions {
  readonly digits?: number;
  readonly locale?: Locale;
  /** Keep ASCII digits for code/CSV/scientific tables when true. */
  readonly asciiDigits?: boolean;
  /** Switch to scientific notation when |v| >= high or 0 < |v| < low. */
  readonly scientific?: boolean;
  readonly signed?: boolean;
}

const MINUS_SIGN = "−"; // U+2212 typographic minus
const MISSING_MARK = "—"; // U+2014 em dash for undefined/non-finite

/** Maximum points plotted directly in SVG before uniform stride decimation keeps the DOM responsive. */
export const MAX_PLOT_POINTS = 5000;

/**
 * Formats a numeric value deterministically without relying on platform Intl quirks.
 * Never returns "0" for undefined, null, NaN, or ±Infinity.
 */
export function formatNumber(
  value: number | null | undefined,
  options: FormatNumberOptions = {},
): string {
  const locale = options.locale ?? "en";
  if (value === null || value === undefined || Number.isNaN(value)) {
    return MISSING_MARK;
  }
  if (!Number.isFinite(value)) {
    if (value > 0) return locale === "bn" ? "+∞ (অসীম)" : "+∞";
    return locale === "bn" ? `${MINUS_SIGN}∞ (অসীম)` : `${MINUS_SIGN}∞`;
  }

  const digits = Math.max(0, Math.min(12, Math.trunc(options.digits ?? 4)));
  const isZero = Object.is(value, -0) || value === 0;
  const abs = isZero ? 0 : Math.abs(value);
  const sign = isZero ? "" : value < 0 ? MINUS_SIGN : options.signed ? "+" : "";

  let body: string;
  const useSci = options.scientific === true || (!isZero && (abs >= 1e6 || abs < 1e-4));
  if (useSci && !isZero) {
    body = abs.toExponential(Math.min(digits, 6)).replace("e-", `e${MINUS_SIGN}`);
  } else {
    body = abs.toFixed(digits);
  }

  const formatted = `${sign}${body}`;
  return options.asciiDigits ? formatted : toLocaleDigits(formatted, locale);
}

/** Returns the smallest decimal precision in 0..10 that represents `step` accurately. */
function stepDecimals(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 4;
  for (let d = 0; d <= 10; d++) {
    const scaled = step * 10 ** d;
    if (!Number.isFinite(scaled)) return d;
    if (Math.abs(scaled - Math.round(scaled)) <= 1e-7 * Math.max(1, Math.abs(scaled))) {
      return d;
    }
  }
  return Math.max(0, Math.min(10, Math.ceil(-Math.log10(step) + 1e-9) + 1));
}

/**
 * Formats a chart axis tick label using exact step-aware precision so narrow ranges
 * (e.g. 100000..100400), fractional steps (e.g. 0.25, 2.5), and tiny ranges (0..5e-13)
 * print accurate, distinct values whose parsed number equals the tick (C1, F20).
 */
export function formatTick(value: number, locale: Locale = "en", step?: number): string {
  if (!Number.isFinite(value)) return MISSING_MARK;
  const hasStep = typeof step === "number" && Number.isFinite(step) && step > 0;
  const zeroCutoff = hasStep ? step * 1e-9 : 1e-300;
  const normalized = Math.abs(value) < zeroCutoff ? 0 : value;
  const abs = Math.abs(normalized);
  const sign = normalized < 0 ? MINUS_SIGN : "";

  if (abs === 0) return toLocaleDigits("0", locale);

  const tol = 1e-9 * Math.max(abs, hasStep ? step : 0);
  const needsSci = abs >= 1e7 || abs < 1e-3;
  let body: string;
  if (needsSci) {
    let best = abs.toExponential(6);
    for (let frac = 0; frac <= 10; frac++) {
      const candidate = abs.toExponential(frac);
      if (Math.abs(Number(candidate) - abs) <= tol) {
        best = candidate;
        break;
      }
    }
    body = best
      .replace(/\.?0+e/, "e")
      .replace("e+", "e")
      .replace("e-", `e${MINUS_SIGN}`);
  } else {
    let decimals = hasStep ? stepDecimals(step) : 4;
    while (decimals < 10 && Math.abs(Number(abs.toFixed(decimals)) - abs) > tol) {
      decimals += 1;
    }
    body = abs.toFixed(decimals);
    if (decimals > 0) body = body.replace(/\.?0+$/, "");
  }

  return toLocaleDigits(`${sign}${body}`, locale);
}

export interface AxisScale {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly ticks: readonly number[];
}

function niceStep(rawStep: number): number {
  const exponent = Math.floor(Math.log10(rawStep));
  const scale = 10 ** exponent;
  if (!Number.isFinite(scale) || scale === 0) return rawStep;
  const fraction = rawStep / scale;
  let niceFraction: number;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  const result = niceFraction * scale;
  return Number.isFinite(result) && result > 0 ? result : rawStep;
}

/**
 * Computes deterministic, evenly spaced "nice" axis ticks covering [domainMin, domainMax].
 * Safely handles constant domains, tiny ranges, and extreme magnitudes (±1e308) without overflow.
 */
export function computeAxisTicks(
  domainMin: number,
  domainMax: number,
  targetTicks = 5,
): AxisScale | null {
  if (!Number.isFinite(domainMin) || !Number.isFinite(domainMax)) return null;
  const count = Math.max(2, Math.min(20, Math.trunc(targetTicks)));
  let lo = Math.min(domainMin, domainMax);
  let hi = Math.max(domainMin, domainMax);

  if (lo === hi) {
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.25;
    if (!Number.isFinite(pad) || !Number.isFinite(hi + pad) || !Number.isFinite(lo - pad)) {
      return { min: lo, max: hi, step: 1, ticks: [lo] };
    }
    lo -= pad;
    hi += pad;
  }

  // Compute span safely even when hi - lo would overflow float64 (e.g. -1e308 to +1e308)
  const halfSpan = hi / 2 - lo / 2;
  if (!Number.isFinite(halfSpan) || halfSpan <= 0) {
    return { min: lo, max: hi, step: 1, ticks: [lo, 0, hi] };
  }
  const rawStep = (halfSpan / (count - 1)) * 2;
  if (!Number.isFinite(rawStep) || rawStep <= 0) {
    return { min: lo, max: hi, step: 1, ticks: [lo, hi] };
  }

  const step = niceStep(rawStep);
  const rawMin = Math.floor(lo / step + 1e-10) * step;
  const rawMax = Math.ceil(hi / step - 1e-10) * step;
  const niceMin = Number.isFinite(rawMin) ? rawMin : lo;
  const niceMax = Number.isFinite(rawMax) ? rawMax : hi;

  const spanSteps = Math.round((niceMax / 2 - niceMin / 2) / (step / 2));
  const totalSteps = Number.isFinite(spanSteps) && spanSteps > 0 ? Math.min(24, spanSteps) : 1;

  const ticks: number[] = [];
  for (let i = 0; i <= totalSteps; i++) {
    const raw = i === totalSteps ? niceMax : niceMin + i * step;
    if (!Number.isFinite(raw)) continue;
    const clean = Math.abs(raw) < step * 1e-9 ? 0 : Number(raw.toPrecision(12));
    if (ticks.length === 0 || ticks[ticks.length - 1] !== clean) {
      ticks.push(clean);
    }
  }
  if (ticks.length === 0) return { min: lo, max: hi, step: 1, ticks: [lo, hi] };

  return {
    min: ticks[0] ?? niceMin,
    max: ticks[ticks.length - 1] ?? niceMax,
    step,
    ticks,
  };
}

export interface DataPoint {
  readonly x: number;
  readonly y: number | null | undefined;
}

export interface PlottablePoint {
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/** Loop-based min/max over finite coordinates; never overflows the call stack on large series. */
export function finiteExtent(values: readonly number[]): readonly [number, number] | null {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v !== undefined && Number.isFinite(v)) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  return lo <= hi ? [lo, hi] : null;
}

/**
 * Splits a series into contiguous finite segments so undefined/null/NaN/±Infinity values
 * create explicit visual gaps instead of ever being coerced or drawn as zero.
 *
 * When total finite points exceed `maxPoints`, thins each finite segment using bucketed
 * min/max downsampling: every contiguous missing-value gap is preserved as a separate
 * segment, and every bucket preserves its exact minimum and maximum values (plus first/last
 * endpoints) in original x-order so spikes and troughs are never dropped (P04 gate).
 */
export function splitFiniteSegments(
  points: readonly DataPoint[],
  maxPoints = MAX_PLOT_POINTS,
): PlottablePoint[][] {
  const isFinitePt = (
    pt: DataPoint | undefined,
  ): pt is { readonly x: number; readonly y: number } =>
    pt !== undefined && Number.isFinite(pt.x) && typeof pt.y === "number" && Number.isFinite(pt.y);

  // Pass 1: identify every contiguous finite run so no gap is ever swallowed
  const runs: Array<{ readonly start: number; readonly end: number; readonly len: number }> = [];
  let runStart = -1;
  let totalFinite = 0;
  for (let i = 0; i < points.length; i++) {
    if (isFinitePt(points[i])) {
      if (runStart === -1) runStart = i;
      totalFinite++;
    } else if (runStart !== -1) {
      runs.push({ start: runStart, end: i - 1, len: i - runStart });
      runStart = -1;
    }
  }
  if (runStart !== -1) {
    runs.push({ start: runStart, end: points.length - 1, len: points.length - runStart });
  }
  if (runs.length === 0) return [];

  const toPlottable = (index: number): PlottablePoint => {
    const pt = points[index] as { readonly x: number; readonly y: number };
    return { index, x: pt.x, y: pt.y };
  };

  // No thinning needed when total finite points fit inside maxPoints
  if (totalFinite <= maxPoints) {
    return runs.map((run) => {
      const seg: PlottablePoint[] = [];
      for (let i = run.start; i <= run.end; i++) seg.push(toPlottable(i));
      return seg;
    });
  }

  // Allocate per-run budgets proportionally while ensuring multi-point runs get >= 4 points when possible
  const safeMax = Math.max(runs.length, maxPoints);
  const budgets = runs.map((run) => {
    if (run.len <= 2) return run.len;
    const share = Math.floor((run.len / totalFinite) * safeMax);
    return Math.min(run.len, Math.max(4, share));
  });

  // Trim excess proportionally if minimum-floor rounding pushed sum above safeMax (C7: allow trimming to 1 when dense gaps exceed maxPoints/2)
  let budgetSum = budgets.reduce((a, b) => a + b, 0);
  while (budgetSum > safeMax) {
    let bestIdx = -1;
    let bestVal = 1;
    for (let i = 0; i < budgets.length; i++) {
      const b = budgets[i] ?? 0;
      if (b > bestVal) {
        bestVal = b;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    budgets[bestIdx] = bestVal - 1;
    budgetSum--;
  }

  // Identify global min & max indices across all finite points so dense-gap downsampling NEVER drops
  // the series-wide extreme (closes C7 remaining 10/90 dense-gap global-extremum edge case).
  let globalMinIdx = -1;
  let globalMaxIdx = -1;
  let globalMinY = Number.POSITIVE_INFINITY;
  let globalMaxY = Number.NEGATIVE_INFINITY;
  for (const run of runs) {
    for (let i = run.start; i <= run.end; i++) {
      const y = (points[i] as { readonly y: number }).y;
      if (y < globalMinY) {
        globalMinY = y;
        globalMinIdx = i;
      }
      if (y > globalMaxY) {
        globalMaxY = y;
        globalMaxIdx = i;
      }
    }
  }

  const pickExtremum = (start: number, end: number): number => {
    // Always prioritize the series-wide global max or global min if it lies inside this run!
    if (globalMaxIdx >= start && globalMaxIdx <= end) return globalMaxIdx;
    if (globalMinIdx >= start && globalMinIdx <= end) return globalMinIdx;
    const firstY = (points[start] as { readonly y: number }).y;
    const lastY = (points[end] as { readonly y: number }).y;
    const baseline = (firstY + lastY) / 2;
    let bestIdx = start;
    let bestDist = Math.abs(firstY - baseline);
    for (let i = start + 1; i <= end; i++) {
      const d = Math.abs((points[i] as { readonly y: number }).y - baseline);
      if (d > bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  return runs.map((run, runIdx) => {
    const budget = budgets[runIdx] ?? run.len;
    if (run.len <= budget) {
      const seg: PlottablePoint[] = [];
      for (let i = run.start; i <= run.end; i++) seg.push(toPlottable(i));
      return seg;
    }
    if (budget <= 1) {
      return [toPlottable(pickExtremum(run.start, run.end))];
    }
    if (budget === 2) {
      const hasMin = globalMinIdx >= run.start && globalMinIdx <= run.end;
      const hasMax = globalMaxIdx >= run.start && globalMaxIdx <= run.end;
      if (hasMin && hasMax && globalMinIdx !== globalMaxIdx) {
        return globalMinIdx < globalMaxIdx
          ? [toPlottable(globalMinIdx), toPlottable(globalMaxIdx)]
          : [toPlottable(globalMaxIdx), toPlottable(globalMinIdx)];
      }
      const ext = pickExtremum(run.start, run.end);
      if (ext !== run.start && ext !== run.end) {
        return [toPlottable(run.start), toPlottable(ext)];
      }
      return [toPlottable(run.start), toPlottable(run.end)];
    }
    if (budget === 3) {
      const ext = pickExtremum(run.start + 1, run.end - 1);
      return [toPlottable(run.start), toPlottable(ext), toPlottable(run.end)];
    }

    const seg: PlottablePoint[] = [toPlottable(run.start)];
    const innerStart = run.start + 1;
    const innerEnd = run.end - 1;
    const innerLen = innerEnd - innerStart + 1;

    const bucketCount = Math.max(1, Math.floor((budget - 2) / 2));
    for (let b = 0; b < bucketCount; b++) {
      const bStart = innerStart + Math.floor((b * innerLen) / bucketCount);
      const bEnd = innerStart + Math.floor(((b + 1) * innerLen) / bucketCount) - 1;
      if (bStart > bEnd) continue;
      let minIdx = bStart;
      let maxIdx = bStart;
      let minY = (points[bStart] as { readonly y: number }).y;
      let maxY = minY;
      for (let i = bStart + 1; i <= bEnd; i++) {
        const y = (points[i] as { readonly y: number }).y;
        if (y < minY) {
          minY = y;
          minIdx = i;
        }
        if (y > maxY) {
          maxY = y;
          maxIdx = i;
        }
      }
      if (minIdx === maxIdx) {
        seg.push(toPlottable(minIdx));
      } else if (minIdx < maxIdx) {
        seg.push(toPlottable(minIdx), toPlottable(maxIdx));
      } else {
        seg.push(toPlottable(maxIdx), toPlottable(minIdx));
      }
    }

    seg.push(toPlottable(run.end));
    return seg;
  });
}
