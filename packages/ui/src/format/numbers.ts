/**
 * Deterministic scientific number formatting, Bangla numeral localization,
 * nice axis tick computation, and gap-safe plotting helpers.
 *
 * Guarantee (P03 numerical acceptance): undefined, null, NaN and ±Infinity are
 * NEVER formatted or plotted as zero.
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
    // Strip trailing fractional zeros when default precision is used and not fixed-width table?
    // Keeping exact fixed decimals keeps tabular columns aligned cleanly.
  }

  const formatted = `${sign}${body}`;
  return options.asciiDigits ? formatted : toLocaleDigits(formatted, locale);
}

/** Compact formatting for chart axis tick labels (trims redundant trailing zeros). */
export function formatTick(value: number, locale: Locale = "en"): string {
  if (!Number.isFinite(value)) return MISSING_MARK;
  const normalized = Math.abs(value) < 1e-12 ? 0 : value;
  const abs = Math.abs(normalized);
  const sign = normalized < 0 ? MINUS_SIGN : "";
  let body: string;
  if (abs === 0) {
    body = "0";
  } else if (abs >= 1e5 || abs < 1e-3) {
    body = abs
      .toExponential(2)
      .replace(/\.?0+e/, "e")
      .replace("e+", "e")
      .replace("e-", `e${MINUS_SIGN}`);
  } else {
    body = abs.toFixed(6).replace(/\.?0+$/, "");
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
  const fraction = rawStep / 10 ** exponent;
  let niceFraction: number;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 2.5) niceFraction = 2.5;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return niceFraction * 10 ** exponent;
}

/**
 * Computes deterministic, evenly spaced "nice" axis ticks covering [domainMin, domainMax].
 * Rejects non-finite bounds rather than inventing a zero domain.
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
    lo -= pad;
    hi += pad;
  }

  const rawStep = (hi - lo) / (count - 1);
  const step = niceStep(rawStep);
  const niceMin = Math.floor(lo / step + 1e-10) * step;
  const niceMax = Math.ceil(hi / step - 1e-10) * step;

  const ticks: number[] = [];
  const totalSteps = Math.min(50, Math.round((niceMax - niceMin) / step));
  for (let i = 0; i <= totalSteps; i++) {
    const raw = niceMin + i * step;
    const clean = Math.abs(raw) < step * 1e-9 ? 0 : Number(raw.toPrecision(12));
    ticks.push(clean);
  }
  const actualMax = ticks[ticks.length - 1] ?? niceMax;
  return {
    min: ticks[0] ?? niceMin,
    max: actualMax,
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

/**
 * Splits a series into contiguous finite segments so undefined/null/NaN/±Infinity values
 * create explicit visual gaps instead of ever being coerced or drawn as zero.
 */
export function splitFiniteSegments(points: readonly DataPoint[]): PlottablePoint[][] {
  const segments: PlottablePoint[][] = [];
  let current: PlottablePoint[] = [];

  for (let index = 0; index < points.length; index++) {
    const pt = points[index];
    if (
      pt !== undefined &&
      Number.isFinite(pt.x) &&
      typeof pt.y === "number" &&
      Number.isFinite(pt.y)
    ) {
      current.push({ index, x: pt.x, y: pt.y });
    } else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
}
