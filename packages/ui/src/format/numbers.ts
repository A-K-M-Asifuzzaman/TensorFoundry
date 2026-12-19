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
 * Splits a series into its runs of finite values, so that a missing, NaN or infinite value is a gap
 * in the line and never a zero.
 *
 * A series with more than `maxPoints` finite values is thinned. At most `maxPoints` are returned, no
 * line is drawn across a gap, and the lowest and the highest value of the series are always among
 * them. A run keeps its ends and the lowest and highest value of each of its parts as far as its
 * share allows.
 *
 * When capacity runs out, this is the order of priority. Each run needs one point, and a run that
 * holds the lowest or the highest value of the series needs one point for each of them. If the runs
 * need more than `maxPoints` in all, whole runs are left out: the runs with the two extremes are
 * always kept, and of the others `maxPoints - 2` are kept, evenly spread. This can happen with fewer
 * runs than `maxPoints`: 5,000 runs of two values each, with both extremes in the first, need 5,001
 * points, so at the cap of 5,000 one run is left out (R04-11). A PL-04 trace has at most 501 values
 * and never comes near this.
 */
export function splitFiniteSegments(
  points: readonly DataPoint[],
  maxPoints = MAX_PLOT_POINTS,
): PlottablePoint[][] {
  const finite: PlottablePoint[][] = [];
  let open = false;
  let total = 0;
  points.forEach((p, index) => {
    if (!Number.isFinite(p?.x) || typeof p.y !== "number" || !Number.isFinite(p.y)) {
      open = false;
      return;
    }
    if (!open) finite.push([]);
    open = true;
    total++;
    finite.at(-1)?.push({ index, x: p.x, y: p.y });
  });
  if (total <= maxPoints) return finite;

  const lowest = (run: readonly PlottablePoint[]) => run.reduce((a, b) => (b.y <= a.y ? b : a));
  const highest = (run: readonly PlottablePoint[]) => run.reduce((a, b) => (b.y > a.y ? b : a));
  const inOrder = (kept: Set<PlottablePoint>) => [...kept].sort((a, b) => a.index - b.index);
  const ends = [lowest(finite.map(lowest)), highest(finite.map(highest))];
  const extremes = (run: PlottablePoint[]) => ends.filter((p) => run.includes(p));

  const need = (run: PlottablePoint[]) => Math.max(1, extremes(run).length);
  let runs = finite;
  if (runs.reduce((sum, run) => sum + need(run), 0) > maxPoints) {
    const others = runs.filter((run) => extremes(run).length === 0);
    const room = Math.max(0, maxPoints - 2);
    const left = new Set(
      others.filter(
        (_, i) =>
          Math.floor((i * room) / others.length) !== Math.floor(((i - 1) * room) / others.length),
      ),
    );
    runs = runs.filter((run) => left.has(run) || extremes(run).length > 0);
  }
  const needed = runs.map(need);
  const spare = maxPoints - needed.reduce((a, b) => a + b, 0);
  const kept = runs.reduce((sum, run) => sum + run.length, 0);

  return runs.map((run, i) => {
    const least = needed[i] as number;
    const share = least + Math.floor((spare * run.length) / kept);
    if (run.length <= share) return run;
    const chosen = new Set(extremes(run));
    if (share < 4) {
      const first = run[0] as PlottablePoint;
      const last = run.at(-1) as PlottablePoint;
      const middle = (first.y + last.y) / 2;
      const top = highest(run);
      const low = lowest(run);
      const peak = top.y - middle >= middle - low.y ? top : low;
      for (const p of [peak, first, last]) if (chosen.size < share) chosen.add(p);
      return inOrder(chosen);
    }
    chosen.add(run[0] as PlottablePoint).add(run.at(-1) as PlottablePoint);
    const parts = Math.max(1, Math.floor((share - 4) / 2));
    for (let part = 0; part < parts && chosen.size <= share - 2; part++) {
      const from = Math.floor((part * run.length) / parts);
      const slice = run.slice(from, Math.floor(((part + 1) * run.length) / parts));
      if (slice.length > 0) chosen.add(lowest(slice)).add(highest(slice));
    }
    return inOrder(chosen);
  });
}
