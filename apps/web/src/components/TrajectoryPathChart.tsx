import { createStreams, gradientDescent, type Surface } from "@tensorfoundry/kernels";
import {
  computeAxisTicks,
  finiteExtent,
  formatNumber,
  formatTick,
  type Locale,
  toLocaleDigits,
} from "@tensorfoundry/ui";
import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface PathPoint {
  readonly step: number;
  readonly x: number;
  readonly y: number;
}

export interface StationaryMarker {
  readonly x: number;
  readonly y: number;
  readonly kind: "minimum" | "saddle";
  readonly label: string;
}

export interface TrajectoryPathChartProps {
  readonly title: string;
  readonly surface: Surface;
  readonly locale: Locale;
  readonly provenanceLabel: string;
  readonly provenanceNote: string;
  readonly points: readonly PathPoint[];
  readonly activeStep: number;
  readonly activeGrad?: { readonly gx: number; readonly gy: number } | null;
  readonly stationaryPoints: readonly StationaryMarker[];
  readonly summary: string;
}

const PAD_L = 52;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 42;
const DEFAULT_W = 420;
const DEFAULT_H = 264;
const CONTOUR_GRID = 22;

interface Segment {
  readonly id: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/**
 * Computes iso-loss level-set contour segments for the active surface directly from the accepted
 * `@tensorfoundry/kernels` `gradientDescent.init` (zero formula duplication) using marching squares.
 */
function buildSurfaceContours(
  surface: Surface,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): readonly Segment[] {
  if (
    !Number.isFinite(xMin) ||
    !Number.isFinite(xMax) ||
    !Number.isFinite(yMin) ||
    !Number.isFinite(yMax) ||
    xMax <= xMin ||
    yMax <= yMin
  ) {
    return [];
  }
  const n = CONTOUR_GRID;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    xs.push(xMin + ((xMax - xMin) * i) / n);
    ys.push(yMin + ((yMax - yMin) * i) / n);
  }

  // Clamp evaluation points to PL-04's accepted start domain [-10, 10]
  const clampCoord = (v: number) => Math.max(-10, Math.min(10, v));
  const values: number[][] = [];
  const finiteVals: number[] = [];
  const streams = createStreams(0);

  for (let j = 0; j <= n; j++) {
    const row: number[] = [];
    const yv = ys[j] as number;
    for (let i = 0; i <= n; i++) {
      const xv = xs[i] as number;
      if (xv < -10 || xv > 10 || yv < -10 || yv > 10) {
        row.push(Number.NaN);
        continue;
      }
      const st = gradientDescent.init(
        { surface, x0: clampCoord(xv), y0: clampCoord(yv), lr: 0.01, steps: 1 },
        streams,
      );
      const loss = st.loss;
      row.push(loss);
      if (Number.isFinite(loss)) finiteVals.push(loss);
    }
    values.push(row);
  }

  if (finiteVals.length < 16) return [];
  finiteVals.sort((a, b) => a - b);
  const quantiles = [0.06, 0.14, 0.25, 0.38, 0.54, 0.72, 0.88];
  const levels = Array.from(
    new Set(
      quantiles.map((q) => {
        const idx = Math.min(finiteVals.length - 1, Math.floor(q * (finiteVals.length - 1)));
        return finiteVals[idx] as number;
      }),
    ),
  );

  const segments: Segment[] = [];
  const interp = (a: number, b: number, va: number, vb: number, lvl: number) => {
    const denom = vb - va;
    if (Math.abs(denom) < 1e-12) return (a + b) / 2;
    const t = Math.max(0, Math.min(1, (lvl - va) / denom));
    return a + t * (b - a);
  };

  for (const lvl of levels) {
    for (let j = 0; j < n; j++) {
      const y0 = ys[j] as number;
      const y1 = ys[j + 1] as number;
      const r0 = values[j] as number[];
      const r1 = values[j + 1] as number[];
      for (let i = 0; i < n; i++) {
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
          segments.push({ id: `${lvl}-${i}-${j}-0`, x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
        } else if (crossings.length === 4) {
          const a = crossings[0] as [number, number];
          const b = crossings[1] as [number, number];
          const c = crossings[2] as [number, number];
          const d = crossings[3] as [number, number];
          segments.push({ id: `${lvl}-${i}-${j}-0`, x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
          segments.push({ id: `${lvl}-${i}-${j}-1`, x1: c[0], y1: c[1], x2: d[0], y2: d[1] });
        }
      }
    }
  }
  return segments;
}

/**
 * 2D (x, y) trajectory plot synchronized with the live PL-04 LabSession state.
 * Includes kernel-derived surface contours, descent direction vector (-grad), named stationary
 * markers, WCAG AA dark/light axis titles (A8), pixel-true ResizeObserver SVG sizing, zero inline
 * styles (CSP-safe), and an accessible coordinate table that always includes the active & final step (C1).
 */
export function TrajectoryPathChart({
  title,
  surface,
  locale,
  provenanceLabel,
  provenanceNote,
  points,
  activeStep,
  activeGrad = null,
  stationaryPoints,
  summary,
}: TrajectoryPathChartProps) {
  const titleId = useId();
  const plotRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [svgWidth, setSvgWidth] = useState<number>(DEFAULT_W);

  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        const clamped = Math.max(260, Math.min(720, w));
        setSvgWidth((prev) => (prev === clamped ? prev : clamped));
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const finitePts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const xs = [...finitePts.map((p) => p.x), ...stationaryPoints.map((m) => m.x)];
  const ys = [...finitePts.map((p) => p.y), ...stationaryPoints.map((m) => m.y)];
  const xExt = finiteExtent(xs) ?? [-1, 1];
  const yExt = finiteExtent(ys) ?? [-1, 1];
  const xScale = computeAxisTicks(xExt[0], xExt[1], svgWidth < 360 ? 4 : 5) ?? {
    min: -1,
    max: 1,
    step: 1,
    ticks: [-1, 0, 1],
  };
  const yScale = computeAxisTicks(yExt[0], yExt[1], 5) ?? {
    min: -1,
    max: 1,
    step: 1,
    ticks: [-1, 0, 1],
  };

  const innerW = Math.max(60, svgWidth - PAD_L - PAD_R);
  const innerH = Math.max(60, DEFAULT_H - PAD_T - PAD_B);
  const safeRatio = (v: number, lo: number, hi: number): number => {
    const halfSpan = hi / 2 - lo / 2;
    if (!Number.isFinite(halfSpan) || halfSpan === 0) return 0.5;
    const r = (v / 2 - lo / 2) / halfSpan;
    return Number.isFinite(r) ? Math.max(-0.05, Math.min(1.05, r)) : 0.5;
  };
  const mapX = (x: number) => PAD_L + safeRatio(x, xScale.min, xScale.max) * innerW;
  const mapY = (y: number) => PAD_T + (1 - safeRatio(y, yScale.min, yScale.max)) * innerH;

  const contourSegments = useMemo(
    () => buildSurfaceContours(surface, xScale.min, xScale.max, yScale.min, yScale.max),
    [surface, xScale.min, xScale.max, yScale.min, yScale.max],
  );

  const pathD =
    finitePts.length > 1
      ? finitePts
          .map(
            (p, idx) => `${idx === 0 ? "M" : "L"}${mapX(p.x).toFixed(2)},${mapY(p.y).toFixed(2)}`,
          )
          .join(" ")
      : "";

  const startPt = finitePts[0];
  const activePt =
    finitePts.find((p) => p.step === activeStep) ?? finitePts[finitePts.length - 1] ?? null;

  // Compute descent direction arrow (-grad) scaled cleanly to 24 px length in screen space
  let arrow: { x1: number; y1: number; x2: number; y2: number; head: string } | null = null;
  if (
    activePt &&
    activeGrad &&
    Number.isFinite(activeGrad.gx) &&
    Number.isFinite(activeGrad.gy) &&
    (activeGrad.gx !== 0 || activeGrad.gy !== 0)
  ) {
    const x1 = mapX(activePt.x);
    const y1 = mapY(activePt.y);
    const dxData = -activeGrad.gx;
    const dyData = -activeGrad.gy;
    const xSpan = Math.max(1e-9, xScale.max - xScale.min);
    const ySpan = Math.max(1e-9, yScale.max - yScale.min);
    const vx = (dxData / xSpan) * innerW;
    const vy = -(dyData / ySpan) * innerH;
    const mag = Math.hypot(vx, vy);
    if (mag > 1e-6) {
      const len = 26;
      const ux = vx / mag;
      const uy = vy / mag;
      const x2 = Math.max(PAD_L + 4, Math.min(PAD_L + innerW - 4, x1 + ux * len));
      const y2 = Math.max(PAD_T + 4, Math.min(PAD_T + innerH - 4, y1 + uy * len));
      const px = -uy;
      const py = ux;
      const h1x = x2 - ux * 6 + px * 4;
      const h1y = y2 - uy * 6 + py * 4;
      const h2x = x2 - ux * 6 - px * 4;
      const h2y = y2 - uy * 6 - py * 4;
      arrow = {
        x1,
        y1,
        x2,
        y2,
        head: `M${h1x.toFixed(1)},${h1y.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} L${h2x.toFixed(1)},${h2y.toFixed(1)}`,
      };
    }
  }

  // C1: Always include step 0, activeStep, and final step in the accessible table (even for 500-step runs)
  const tablePoints = useMemo(() => {
    if (finitePts.length <= 200) return finitePts;
    const keepIdx = new Set<number>([0, finitePts.length - 1]);
    const activeIdx = finitePts.findIndex((p) => p.step === activeStep);
    if (activeIdx >= 0) keepIdx.add(activeIdx);
    const stride = Math.ceil(finitePts.length / 196);
    for (let i = 0; i < finitePts.length; i += stride) keepIdx.add(i);
    return Array.from(keepIdx)
      .sort((a, b) => a - b)
      .map((i) => finitePts[i] as PathPoint);
  }, [finitePts, activeStep]);

  const hasMin = stationaryPoints.some((m) => m.kind === "minimum");
  const hasSaddle = stationaryPoints.some((m) => m.kind === "saddle");

  const chartBtnLabel = locale === "bn" ? "চার্ট দৃশ্য" : "Chart view";
  const tableBtnLabel = locale === "bn" ? "সারণি দৃশ্য" : "Table view";
  const stepHeading = locale === "bn" ? "ধাপ" : "Step";

  return (
    <section className="tf-chart-frame tf-path-chart" aria-labelledby={titleId}>
      <div className="tf-chart-frame__header">
        <div className="tf-chart-frame__title-group">
          <h2 className="tf-subheading" id={titleId}>
            {title}
          </h2>
          <span className="tf-badge tf-badge--computed" title={provenanceNote}>
            {provenanceLabel}
          </span>
        </div>
        <div className="tf-chart-frame__actions">
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${view === "chart" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
          >
            {chartBtnLabel}
          </button>
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${view === "table" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {tableBtnLabel}
          </button>
        </div>
      </div>

      <div className="tf-chart-frame__body" ref={plotRef}>
        {view === "chart" ? (
          <>
            <svg
              className="tf-chart-svg tf-path-svg"
              width={svgWidth}
              height={DEFAULT_H}
              viewBox={`0 0 ${svgWidth} ${DEFAULT_H}`}
              role="img"
              aria-label={`${title}. ${summary}`}
            >
              <title>{title}</title>
              <desc>{summary}</desc>

              {contourSegments.length > 0 ? (
                <g className="tf-path-contours">
                  {contourSegments.map((seg) => (
                    <line
                      key={seg.id}
                      className="tf-path-contour"
                      x1={mapX(seg.x1)}
                      y1={mapY(seg.y1)}
                      x2={mapX(seg.x2)}
                      y2={mapY(seg.y2)}
                    />
                  ))}
                </g>
              ) : null}

              {yScale.ticks.map((tick) => {
                const y = mapY(tick);
                return (
                  <g key={`py-${tick}`}>
                    <line className="tf-chart-grid" x1={PAD_L} x2={PAD_L + innerW} y1={y} y2={y} />
                    <text className="tf-chart-label" x={PAD_L - 8} y={y + 4} textAnchor="end">
                      {formatTick(tick, locale, yScale.step)}
                    </text>
                  </g>
                );
              })}

              {xScale.ticks.map((tick) => {
                const x = mapX(tick);
                return (
                  <g key={`px-${tick}`}>
                    <line
                      className="tf-chart-axis"
                      x1={x}
                      x2={x}
                      y1={PAD_T + innerH}
                      y2={PAD_T + innerH + 4}
                    />
                    <text
                      className="tf-chart-label"
                      x={x}
                      y={PAD_T + innerH + 18}
                      textAnchor="middle"
                    >
                      {formatTick(tick, locale, xScale.step)}
                    </text>
                  </g>
                );
              })}

              <line
                className="tf-chart-axis"
                x1={PAD_L}
                x2={PAD_L}
                y1={PAD_T}
                y2={PAD_T + innerH}
              />
              <line
                className="tf-chart-axis"
                x1={PAD_L}
                x2={PAD_L + innerW}
                y1={PAD_T + innerH}
                y2={PAD_T + innerH}
              />

              <text
                className="tf-chart-label tf-chart-label--ink"
                x={PAD_L + innerW / 2}
                y={DEFAULT_H - 6}
                textAnchor="middle"
              >
                x
              </text>
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={14}
                y={PAD_T + innerH / 2}
                textAnchor="middle"
                transform={`rotate(-90 14 ${PAD_T + innerH / 2})`}
              >
                y
              </text>

              {stationaryPoints.map((m) => {
                const mx = mapX(m.x);
                const my = mapY(m.y);
                return m.kind === "minimum" ? (
                  <g key={`stat-${m.x}-${m.y}`}>
                    <circle className="tf-path-minimum" cx={mx} cy={my} r={6} />
                    <title>{m.label}</title>
                  </g>
                ) : (
                  <g key={`stat-${m.x}-${m.y}`} className="tf-path-saddle">
                    <line x1={mx - 5} y1={my - 5} x2={mx + 5} y2={my + 5} />
                    <line x1={mx - 5} y1={my + 5} x2={mx + 5} y2={my - 5} />
                    <title>{m.label}</title>
                  </g>
                );
              })}

              {finitePts.length > 1 ? <path className="tf-line-computed" d={pathD} /> : null}

              {startPt ? (
                <rect
                  className="tf-path-start"
                  x={mapX(startPt.x) - 4}
                  y={mapY(startPt.y) - 4}
                  width={8}
                  height={8}
                />
              ) : null}

              {arrow ? (
                <g className="tf-path-grad-arrow">
                  <line x1={arrow.x1} y1={arrow.y1} x2={arrow.x2} y2={arrow.y2} />
                  <path d={arrow.head} />
                </g>
              ) : null}

              {activePt ? (
                <circle
                  className="tf-point-computed"
                  cx={mapX(activePt.x)}
                  cy={mapY(activePt.y)}
                  r={5}
                />
              ) : null}
            </svg>

            <ul
              className="tf-chart-legend"
              aria-label={locale === "bn" ? "দ্বিমাত্রিক গতিপথের পরিচিতি" : "2D path legend"}
            >
              <li className="tf-chart-legend__item">
                <span className="tf-swatch-dot tf-swatch-dot--start" aria-hidden="true" />
                <span>{locale === "bn" ? "শুরু" : "Start"}</span>
              </li>
              <li className="tf-chart-legend__item">
                <span className="tf-swatch-dot tf-swatch-dot--active" aria-hidden="true" />
                <span>{locale === "bn" ? "বর্তমান ধাপ" : "Active step"}</span>
              </li>
              {hasMin ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--min" aria-hidden="true" />
                  <span>{locale === "bn" ? "ন্যূনতম" : "Minimum"}</span>
                </li>
              ) : null}
              {hasSaddle ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--saddle" aria-hidden="true">
                    ×
                  </span>
                  <span>{locale === "bn" ? "স্যাডল" : "Saddle"}</span>
                </li>
              ) : null}
              {contourSegments.length > 0 ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--contour" aria-hidden="true" />
                  <span>{locale === "bn" ? "সমোন্নতি রেখা" : "Level contours"}</span>
                </li>
              ) : null}
              {arrow ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--grad" aria-hidden="true">
                    →
                  </span>
                  <span>{locale === "bn" ? "−∇f দিক" : "−∇f direction"}</span>
                </li>
              ) : null}
            </ul>
          </>
        ) : (
          <div className="tf-table-scroll">
            <table className="tf-data-table">
              <thead>
                <tr>
                  <th scope="col">{stepHeading}</th>
                  <th scope="col">x</th>
                  <th scope="col">y</th>
                </tr>
              </thead>
              <tbody>
                {tablePoints.map((pt) => (
                  <tr
                    key={`pt-${pt.step}`}
                    data-active={pt.step === activeStep ? "true" : undefined}
                  >
                    <td className="tf-num">{toLocaleDigits(String(pt.step), locale)}</td>
                    <td className="tf-num">{formatNumber(pt.x, { digits: 4, locale })}</td>
                    <td className="tf-num">{formatNumber(pt.y, { digits: 4, locale })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {finitePts.length > tablePoints.length ? (
              <p className="tf-muted tf-table-note">
                {locale === "bn"
                  ? `${toLocaleDigits(String(finitePts.length), locale)}টির মধ্যে ${toLocaleDigits(String(tablePoints.length), locale)}টি নমুনা ধাপ দেখানো হচ্ছে (ধাপ ০, বর্তমান ধাপ ${toLocaleDigits(String(activeStep), locale)} ও শেষ ধাপ সহ)।`
                  : `Showing ${tablePoints.length} sampled rows of ${finitePts.length} (always including step 0, active step ${activeStep}, and the final step).`}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <p className="tf-chart-frame__summary">{summary}</p>
    </section>
  );
}
