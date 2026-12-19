import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  computeAxisTicks,
  type DataPoint,
  finiteExtent,
  formatNumber,
  formatTick,
  type Locale,
  splitFiniteSegments,
} from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export type ProvenanceKind = "computed" | "precomputed" | "illustrative";

export interface ChartTableRow {
  readonly step: number;
  readonly prediction: number | null | undefined;
  readonly result: number | null | undefined;
}

export interface ChartFrameProps {
  readonly title: string;
  readonly provenance: ProvenanceKind;
  readonly provenanceNote?: string;
  readonly summary: string;
  readonly locale?: Locale;
  readonly xLabel: string;
  readonly yLabel: string;
  readonly resultSeries: readonly DataPoint[];
  /** Genuine learner-authored numeric/drawn prediction points only (never invented from text/choices). */
  readonly predictionSeries?: readonly DataPoint[];
  /** Textual/choice prediction note displayed calmly beside the chart without inventing numbers. */
  readonly predictionTextNote?: string;
  /** Explicit planned X domain (e.g. [0, 20]) so step axes start at 0 before the first run. */
  readonly xDomain?: readonly [number, number];
  /** Optional Y domain floor/ceiling hint. */
  readonly yDomain?: readonly [number, number];
  /** Current step highlighted with a prominent marker. */
  readonly activeIndex?: number;
  /** Optional linked term highlighting (`loss`, `state`, `eta`, `grad`). */
  readonly activeTermId?: string | null;
  readonly onTermSelect?: (termId: string | null) => void;
  readonly greyscale?: boolean;
  readonly extraActions?: ReactNode;
  /** Fixed height of the plot. Without it the height follows the window. */
  readonly plotHeight?: number;
  /** One row of buttons: the CSV export moves into the table view. */
  readonly compact?: boolean;
}

/**
 * Joins resultSeries and predictionSeries strictly by exact step key (never by array index — F02).
 * Future predicted steps remain visible with `result: undefined`; unpredicted steps keep
 * `prediction: undefined`.
 */
export function joinSeriesByStep(
  resultSeries: readonly DataPoint[],
  predictionSeries: readonly DataPoint[],
): ChartTableRow[] {
  const resByStep = new Map<number, number | null | undefined>();
  const predByStep = new Map<number, number | null | undefined>();
  const steps = new Set<number>();

  for (let i = 0; i < resultSeries.length; i++) {
    const pt = resultSeries[i];
    if (pt !== undefined && Number.isFinite(pt.x)) {
      resByStep.set(pt.x, pt.y);
      steps.add(pt.x);
    }
  }
  for (let i = 0; i < predictionSeries.length; i++) {
    const pt = predictionSeries[i];
    if (pt !== undefined && Number.isFinite(pt.x)) {
      predByStep.set(pt.x, pt.y);
      steps.add(pt.x);
    }
  }

  return [...steps]
    .sort((a, b) => a - b)
    .map((step) => ({
      step,
      prediction: predByStep.get(step),
      result: resByStep.get(step),
    }));
}

/** Builds a truthful CSV export with provenance metadata and empty cells for missing values (F02/F03). */
export function buildChartCsv(
  rows: readonly ChartTableRow[],
  options: {
    readonly provenance: ProvenanceKind;
    readonly title: string;
    readonly includePrediction: boolean;
  },
): string {
  const safeTitle = options.title.replace(/[\r\n]+/g, " ");
  const meta = [`# provenance: ${options.provenance}`, `# title: ${safeTitle}`];
  const header = options.includePrediction ? "step,prediction,result" : "step,result";
  const fmtCell = (v: number | null | undefined) =>
    v === null || v === undefined || !Number.isFinite(v) ? "" : String(v);
  const lines = rows.map((r) =>
    options.includePrediction
      ? `${r.step},${fmtCell(r.prediction)},${fmtCell(r.result)}`
      : `${r.step},${fmtCell(r.result)}`,
  );
  return [...meta, header, ...lines].join("\n");
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ChartFrame({
  title,
  provenance,
  provenanceNote,
  summary,
  locale = "en",
  xLabel,
  yLabel,
  resultSeries,
  predictionSeries = [],
  predictionTextNote,
  xDomain,
  yDomain,
  activeIndex,
  activeTermId,
  onTermSelect,
  greyscale = false,
  extraActions,
  plotHeight,
  compact = false,
}: ChartFrameProps) {
  const t = STRINGS[locale];
  const [view, setView] = useState<"chart" | "table">("chart");
  const plotWrapRef = useRef<HTMLDivElement>(null);
  // Pixel-true SVG dimensions so tick labels ALWAYS render at exact 13 CSS px (F10),
  // with fixed non-landscape height (260 px) matching SSR so hydration causes zero vertical CLS (A7).
  const [dims, setDims] = useState<{ width: number; height: number }>({
    width: 560,
    height: plotHeight ?? 260,
  });

  useEffect(() => {
    if (view !== "chart") return;
    const el = plotWrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const isLandscapeShort = window.innerHeight <= 480 && window.innerWidth >= 640;
      const h =
        plotHeight ??
        (isLandscapeShort ? Math.max(280, Math.round(rect.height > 240 ? rect.height : 280)) : 260);
      setDims((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [view, plotHeight]);

  const provenanceText =
    provenance === "computed"
      ? t.provenanceComputed
      : provenance === "precomputed"
        ? t.provenancePrecomputed
        : t.provenanceIllustrative;

  const resultSegments = splitFiniteSegments(resultSeries);
  const predictionSegments = splitFiniteSegments(predictionSeries);
  const hasNumericPrediction = predictionSegments.length > 0;

  // Loop-based extent (never spreads potentially huge arrays — F20)
  const xs: number[] = [];
  const ys: number[] = [];
  if (xDomain) {
    xs.push(xDomain[0], xDomain[1]);
  }
  if (yDomain) {
    ys.push(yDomain[0], yDomain[1]);
  }
  for (const seg of resultSegments) {
    for (let i = 0; i < seg.length; i++) {
      const p = seg[i];
      if (p) {
        xs.push(p.x);
        ys.push(p.y);
      }
    }
  }
  for (const seg of predictionSegments) {
    for (let i = 0; i < seg.length; i++) {
      const p = seg[i];
      if (p) {
        xs.push(p.x);
        ys.push(p.y);
      }
    }
  }

  const xExt = finiteExtent(xs);
  const yExt = finiteExtent(ys);
  const targetXTicks = dims.width < 360 ? 4 : 5;
  const targetYTicks = dims.height < 240 ? 4 : 5;

  const xScale = xExt
    ? computeAxisTicks(xExt[0], xExt[1], targetXTicks)
    : computeAxisTicks(0, 20, targetXTicks);
  const yLo = yExt ? (yExt[0] > 0 && !yDomain ? 0 : yExt[0]) : 0;
  const yHi = yExt ? yExt[1] : 10;
  const yScale = computeAxisTicks(yLo, yHi, targetYTicks);

  const width = dims.width;
  const height = dims.height;
  // The axis title takes about 30 px, as Firefox gives Bangla text a box of 18 px above the baseline
  // on macOS and more on Linux; the longest number at the y axis must fit beside it (R04-07).
  const longest = Math.max(
    0,
    ...(yScale?.ticks ?? []).map((t) => formatTick(t, locale, yScale?.step).length),
  );
  const padL = Math.max(dims.width < 360 ? 52 : 62, 38 + 8 * longest);
  const padR = 20;
  const padT = 16;
  // Room below the ticks for the axis title and the descenders of Bangla glyphs (R04-07).
  const padB = 49;
  const innerW = Math.max(80, width - padL - padR);
  const innerH = Math.max(80, height - padT - padB);

  const xMin = xScale?.min ?? 0;
  const xMax = xScale?.max ?? 20;
  const yMin = yScale?.min ?? 0;
  const yMax = yScale?.max ?? 10;
  const safeRatio = (v: number, lo: number, hi: number): number => {
    const halfSpan = hi / 2 - lo / 2;
    if (!Number.isFinite(halfSpan) || halfSpan === 0) return 0.5;
    const r = (v / 2 - lo / 2) / halfSpan;
    return Number.isFinite(r) ? r : 0.5;
  };
  const yHalfSpan = Math.abs(yMax / 2 - yMin / 2) || 0.5;

  const mapX = (x: number) => padL + safeRatio(x, xMin, xMax) * innerW;
  const mapY = (y: number) => padT + (1 - safeRatio(y, yMin, yMax)) * innerH;

  // Largest difference at explicitly shared drawn steps only; threshold scales with ySpan (F21)
  let maxDiff: { x: number; predY: number; resY: number; delta: number } | null = null;
  if (hasNumericPrediction && resultSegments.length > 0) {
    const resByX = new Map<number, number>();
    for (const seg of resultSegments) {
      for (const p of seg) resByX.set(p.x, p.y);
    }
    for (const seg of predictionSegments) {
      for (const p of seg) {
        const resY = resByX.get(p.x);
        if (resY !== undefined) {
          const delta = Math.abs(p.y / 2 - resY / 2) * 2;
          if (Number.isFinite(delta) && (maxDiff === null || delta > maxDiff.delta)) {
            maxDiff = { x: p.x, predY: p.y, resY, delta };
          }
        }
      }
    }
  }
  const showMaxDiff = maxDiff !== null && maxDiff.delta / 2 > yHalfSpan * 0.005;

  const tableRows = joinSeriesByStep(resultSeries, predictionSeries);

  const currentPoint =
    activeIndex !== undefined ? resultSeries[activeIndex] : resultSeries[resultSeries.length - 1];
  const prevPoint =
    activeIndex !== undefined && activeIndex > 0 ? resultSeries[activeIndex - 1] : undefined;

  const currentFinite =
    currentPoint !== undefined &&
    typeof currentPoint.y === "number" &&
    Number.isFinite(currentPoint.y)
      ? { x: currentPoint.x, y: currentPoint.y }
      : null;

  const prevFinite =
    prevPoint !== undefined && typeof prevPoint.y === "number" && Number.isFinite(prevPoint.y)
      ? { x: prevPoint.x, y: prevPoint.y }
      : null;

  return (
    <section className={`tf-chart-frame ${greyscale ? "tf-greyscale" : ""}`} aria-label={title}>
      <div className="tf-chart-frame__header">
        <div className="tf-chart-frame__title-group">
          <h2 className="tf-subheading">{title}</h2>
          <span
            className={`tf-badge tf-badge--${provenance}`}
            title={provenanceNote}
            data-provenance={provenance}
          >
            {provenanceText}
          </span>
        </div>
        <div className="tf-chart-frame__actions">
          {extraActions}
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${view === "chart" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
          >
            {t.viewChart}
          </button>
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${view === "table" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {t.viewTable}
          </button>
          {compact && view === "chart" ? null : (
            <button
              type="button"
              className="tf-btn tf-btn--compact"
              onClick={() =>
                triggerDownload(
                  "trajectory.csv",
                  buildChartCsv(tableRows, {
                    provenance,
                    title,
                    includePrediction: hasNumericPrediction,
                  }),
                  "text/csv",
                )
              }
            >
              {t.exportCsv}
            </button>
          )}
        </div>
      </div>

      {predictionTextNote ? (
        <p className="tf-chart-frame__prediction-note" data-prediction-note="true">
          <strong className="tf-prediction-ink">{t.predictionRecordedPrefix}</strong>{" "}
          {predictionTextNote}
        </p>
      ) : null}

      <div className="tf-chart-frame__body">
        {view === "chart" ? (
          <>
            <div className="tf-chart-frame__plot" ref={plotWrapRef}>
              <svg
                className="tf-chart-svg"
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={`${title}. ${summary}`}
              >
                {/* Horizontal grid & Y ticks */}
                {yScale?.ticks.map((tick) => {
                  const y = mapY(tick);
                  return (
                    <g key={`y-${tick}`}>
                      <line className="tf-chart-grid" x1={padL} x2={width - padR} y1={y} y2={y} />
                      <text className="tf-chart-label" x={padL - 8} y={y + 4} textAnchor="end">
                        {formatTick(tick, locale, yScale.step)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical ticks & X axis */}
                {xScale?.ticks.map((tick) => {
                  const x = mapX(tick);
                  return (
                    <g key={`x-${tick}`}>
                      <line
                        className="tf-chart-axis"
                        x1={x}
                        x2={x}
                        y1={height - padB}
                        y2={height - padB + 5}
                      />
                      <text
                        className="tf-chart-label"
                        x={x}
                        y={height - padB + 19}
                        textAnchor="middle"
                      >
                        {formatTick(tick, locale, xScale.step)}
                      </text>
                    </g>
                  );
                })}

                {/* Primary Axes */}
                <line className="tf-chart-axis" x1={padL} x2={padL} y1={padT} y2={height - padB} />
                <line
                  className="tf-chart-axis"
                  x1={padL}
                  x2={width - padR}
                  y1={height - padB}
                  y2={height - padB}
                />

                {/* Axis labels (always >= 13 CSS px) */}
                <text
                  className="tf-chart-label tf-chart-label--ink"
                  x={padL + innerW / 2}
                  y={height - 13}
                  textAnchor="middle"
                >
                  {xLabel}
                </text>
                <text
                  className="tf-chart-label tf-chart-label--ink"
                  x={22}
                  y={padT + innerH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 22 ${padT + innerH / 2})`}
                >
                  {yLabel}
                </text>

                {/* Genuine drawn prediction ink ONLY: ochre dashed line + hollow diamond marks */}
                {predictionSegments.map((seg) => {
                  const segKey = `pred-seg-${seg[0]?.index ?? 0}`;
                  const d = seg
                    .map(
                      (p, i) =>
                        `${i === 0 ? "M" : "L"} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`,
                    )
                    .join(" ");
                  return (
                    <g key={segKey} data-prediction-ink="true">
                      <path className="tf-line-prediction" d={d} />
                      {seg.map((p) => (
                        <rect
                          key={`pred-pt-${p.index}`}
                          className="tf-mark-prediction"
                          x={mapX(p.x) - 4}
                          y={mapY(p.y) - 4}
                          width={8}
                          height={8}
                          transform={`rotate(45 ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)})`}
                        />
                      ))}
                    </g>
                  );
                })}

                {/* Trajectory: blue solid line + filled circle marks */}
                {resultSegments.map((seg) => {
                  const segKey = `res-seg-${seg[0]?.index ?? 0}`;
                  const d = seg
                    .map(
                      (p, i) =>
                        `${i === 0 ? "M" : "L"} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`,
                    )
                    .join(" ");
                  return (
                    <g
                      key={segKey}
                      className="tf-chart-linked"
                      data-term-id="loss"
                      data-highlighted={activeTermId === "loss" ? "true" : "false"}
                    >
                      <path className="tf-line-computed" d={d} />
                      {seg.map((p) => (
                        <circle
                          key={`res-pt-${p.index}`}
                          className="tf-mark-computed"
                          cx={mapX(p.x)}
                          cy={mapY(p.y)}
                          r={3.5}
                        />
                      ))}
                    </g>
                  );
                })}

                {/* Step transition marks linked to η (step size) and ∇f (local change) (F14) */}
                {prevFinite && currentFinite ? (
                  <>
                    <line
                      className="tf-step-link-eta tf-chart-linked"
                      data-term-id="eta"
                      data-highlighted={activeTermId === "eta" ? "true" : "false"}
                      x1={mapX(prevFinite.x)}
                      y1={mapY(prevFinite.y)}
                      x2={mapX(currentFinite.x)}
                      y2={mapY(prevFinite.y)}
                    />
                    <line
                      className="tf-step-link-grad tf-chart-linked"
                      data-term-id="grad"
                      data-highlighted={activeTermId === "grad" ? "true" : "false"}
                      x1={mapX(currentFinite.x)}
                      y1={mapY(prevFinite.y)}
                      x2={mapX(currentFinite.x)}
                      y2={mapY(currentFinite.y)}
                    />
                  </>
                ) : null}

                {/* Current step focus marker (linked to x_t term) */}
                {currentFinite ? (
                  <circle
                    className="tf-mark-computed--current tf-chart-linked"
                    data-term-id="state"
                    data-highlighted={activeTermId === "state" ? "true" : "false"}
                    cx={mapX(currentFinite.x)}
                    cy={mapY(currentFinite.y)}
                    r={6}
                  />
                ) : null}

                {/* Thin bracket marking largest difference at explicitly drawn steps (F21) */}
                {showMaxDiff && maxDiff ? (
                  <g
                    data-diff-bracket="true"
                    aria-label={`${t.legendMaxDiffAtDrawn}: ${formatNumber(maxDiff.delta, { digits: 2, locale })}`}
                  >
                    {(() => {
                      const rawBx = mapX(maxDiff.x) + 10;
                      const flipLeft = rawBx + 68 > width - padR;
                      const bx = flipLeft ? mapX(maxDiff.x) - 10 : rawBx;
                      const tickDir = flipLeft ? 5 : -5;
                      const y1 = mapY(maxDiff.predY);
                      const y2 = mapY(maxDiff.resY);
                      const midY = (y1 + y2) / 2;
                      return (
                        <>
                          <path
                            className="tf-diff-bracket"
                            d={`M ${bx + tickDir} ${y1.toFixed(1)} H ${bx} V ${y2.toFixed(1)} H ${bx + tickDir}`}
                          />
                          <text
                            className="tf-diff-label"
                            x={flipLeft ? bx - 6 : bx + 6}
                            y={midY + 4}
                            textAnchor={flipLeft ? "end" : "start"}
                          >
                            Δ {formatNumber(maxDiff.delta, { digits: 2, locale })}
                          </text>
                        </>
                      );
                    })()}
                  </g>
                ) : null}
              </svg>
            </div>

            <ul className="tf-chart-legend" aria-label={t.chartLegend}>
              {hasNumericPrediction ? (
                <li className="tf-legend-item">
                  <svg width="28" height="12" aria-hidden="true">
                    <line className="tf-line-prediction" x1="2" x2="26" y1="6" y2="6" />
                    <rect
                      className="tf-mark-prediction"
                      x="11"
                      y="3"
                      width="6"
                      height="6"
                      transform="rotate(45 14 6)"
                    />
                  </svg>
                  <span>{t.legendPrediction}</span>
                </li>
              ) : null}
              <li className="tf-legend-item">
                {onTermSelect ? (
                  <button
                    type="button"
                    className="tf-term-link"
                    data-term-id="loss"
                    data-highlighted={activeTermId === "loss" ? "true" : "false"}
                    aria-pressed={activeTermId === "loss"}
                    onMouseEnter={() => onTermSelect("loss")}
                    onMouseLeave={() => onTermSelect(null)}
                    onFocus={() => onTermSelect("loss")}
                    onBlur={() => onTermSelect(null)}
                    onClick={() => onTermSelect(activeTermId === "loss" ? null : "loss")}
                  >
                    <svg width="28" height="12" aria-hidden="true">
                      <line className="tf-line-computed" x1="2" x2="26" y1="6" y2="6" />
                      <circle className="tf-mark-computed" cx="14" cy="6" r="3.5" />
                    </svg>{" "}
                    <span>{t.legendResult}</span>
                  </button>
                ) : (
                  <>
                    <svg width="28" height="12" aria-hidden="true">
                      <line className="tf-line-computed" x1="2" x2="26" y1="6" y2="6" />
                      <circle className="tf-mark-computed" cx="14" cy="6" r="3.5" />
                    </svg>
                    <span>{t.legendResult}</span>
                  </>
                )}
              </li>
              {showMaxDiff && maxDiff ? (
                <li className="tf-legend-item">
                  <svg width="16" height="14" aria-hidden="true">
                    <path className="tf-diff-bracket" d="M 4 2 H 10 V 12 H 4" />
                  </svg>
                  <span>
                    {t.legendMaxDiffAtDrawn}: {formatNumber(maxDiff.delta, { digits: 2, locale })}
                  </span>
                </li>
              ) : null}
            </ul>
          </>
        ) : (
          <div className="tf-table-scroll">
            <table className="tf-table">
              <thead>
                <tr>
                  <th scope="col">{xLabel}</th>
                  {hasNumericPrediction ? <th scope="col">{t.legendPrediction}</th> : null}
                  <th scope="col">{yLabel}</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => (
                  <tr key={row.step}>
                    <td>{formatTick(row.step, locale)}</td>
                    {hasNumericPrediction ? (
                      <td>{formatNumber(row.prediction, { digits: 4, locale })}</td>
                    ) : null}
                    <td>{formatNumber(row.result, { digits: 4, locale })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="tf-chart-frame__summary">{summary}</p>
    </section>
  );
}
