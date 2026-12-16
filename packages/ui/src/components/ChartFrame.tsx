import { type ReactNode, useState } from "react";
import {
  computeAxisTicks,
  type DataPoint,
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
  readonly extraLabel?: string;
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
  readonly predictionSeries?: readonly DataPoint[];
  /** Current step highlighted with a prominent marker. */
  readonly activeIndex?: number;
  /** Optional linked term highlighting (`loss`, `step`, etc.). */
  readonly activeTermId?: string | null;
  readonly onTermSelect?: (termId: string | null) => void;
  readonly greyscale?: boolean;
  readonly tableRows?: readonly ChartTableRow[];
  readonly extraActions?: ReactNode;
}

function buildCsv(rows: readonly ChartTableRow[]): string {
  const header = "step,prediction,result";
  const lines = rows.map(
    (r) =>
      `${r.step},${r.prediction === null || r.prediction === undefined || !Number.isFinite(r.prediction) ? "" : r.prediction},${r.result === null || r.result === undefined || !Number.isFinite(r.result) ? "" : r.result}`,
  );
  return [header, ...lines].join("\n");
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
  activeIndex,
  activeTermId,
  onTermSelect,
  greyscale = false,
  tableRows,
  extraActions,
}: ChartFrameProps) {
  const t = STRINGS[locale];
  const [view, setView] = useState<"chart" | "table">("chart");

  const provenanceText =
    provenance === "computed"
      ? t.provenanceComputed
      : provenance === "precomputed"
        ? t.provenancePrecomputed
        : t.provenanceIllustrative;

  const resultSegments = splitFiniteSegments(resultSeries);
  const predictionSegments = splitFiniteSegments(predictionSeries);

  const allFiniteX: number[] = [];
  const allFiniteY: number[] = [];
  for (const seg of [...resultSegments, ...predictionSegments]) {
    for (const p of seg) {
      allFiniteX.push(p.x);
      allFiniteY.push(p.y);
    }
  }

  const xScale =
    allFiniteX.length > 0
      ? computeAxisTicks(Math.min(...allFiniteX), Math.max(...allFiniteX), 5)
      : computeAxisTicks(0, 20, 5);
  const yScale =
    allFiniteY.length > 0
      ? computeAxisTicks(Math.min(0, ...allFiniteY), Math.max(...allFiniteY), 5)
      : computeAxisTicks(0, 10, 5);

  const width = 620;
  const height = 280;
  const padL = 56;
  const padR = 24;
  const padT = 18;
  const padB = 44;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xMin = xScale?.min ?? 0;
  const xMax = xScale?.max ?? 20;
  const yMin = yScale?.min ?? 0;
  const yMax = yScale?.max ?? 10;
  const xSpan = xMax - xMin || 1;
  const ySpan = yMax - yMin || 1;

  const mapX = (x: number) => padL + ((x - xMin) / xSpan) * innerW;
  const mapY = (y: number) => padT + (1 - (y - yMin) / ySpan) * innerH;

  // Largest difference bracket between prediction and result at matching x values
  let maxDiff: { x: number; predY: number; resY: number; delta: number } | null = null;
  if (predictionSeries.length > 0 && resultSeries.length > 0) {
    const resByX = new Map<number, number>();
    for (const seg of resultSegments) {
      for (const p of seg) resByX.set(p.x, p.y);
    }
    for (const seg of predictionSegments) {
      for (const p of seg) {
        const resY = resByX.get(p.x);
        if (resY !== undefined) {
          const delta = Math.abs(p.y - resY);
          if (maxDiff === null || delta > maxDiff.delta) {
            maxDiff = { x: p.x, predY: p.y, resY, delta };
          }
        }
      }
    }
  }

  const derivedRows: readonly ChartTableRow[] =
    tableRows ??
    resultSeries.map((pt, idx) => ({
      step: pt.x,
      prediction: predictionSeries.find((p) => p.x === pt.x)?.y ?? predictionSeries[idx]?.y,
      result: pt.y,
    }));

  const currentPoint =
    activeIndex !== undefined ? resultSeries[activeIndex] : resultSeries[resultSeries.length - 1];
  const currentFinite =
    currentPoint !== undefined &&
    typeof currentPoint.y === "number" &&
    Number.isFinite(currentPoint.y)
      ? { x: currentPoint.x, y: currentPoint.y }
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
            className={`tf-btn ${view === "chart" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
          >
            {t.viewChart}
          </button>
          <button
            type="button"
            className={`tf-btn ${view === "table" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {t.viewTable}
          </button>
          <button
            type="button"
            className="tf-btn"
            onClick={() => triggerDownload("trajectory.csv", buildCsv(derivedRows), "text/csv")}
          >
            {t.exportCsv}
          </button>
        </div>
      </div>

      <div className="tf-chart-frame__body">
        {view === "chart" ? (
          <>
            <svg
              className="tf-chart-svg"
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
                      {formatTick(tick, locale)}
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
                      y={height - padB + 20}
                      textAnchor="middle"
                    >
                      {formatTick(tick, locale)}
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

              {/* Axis labels */}
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={padL + innerW / 2}
                y={height - 6}
                textAnchor="middle"
              >
                {xLabel}
              </text>
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={14}
                y={padT + innerH / 2}
                textAnchor="middle"
                transform={`rotate(-90 14 ${padT + innerH / 2})`}
              >
                {yLabel}
              </text>

              {/* Prediction ink: ochre dashed line + hollow diamond/circle marks */}
              {predictionSegments.map((seg) => {
                const segKey = `pred-seg-${seg[0]?.index ?? 0}`;
                const d = seg
                  .map(
                    (p, i) =>
                      `${i === 0 ? "M" : "L"} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`,
                  )
                  .join(" ");
                return (
                  <g key={segKey}>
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

              {/* Computed / illustrative trajectory: blue solid line + filled circle marks */}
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

              {/* Thin bracket marking largest difference between prediction and result */}
              {maxDiff && maxDiff.delta > 0.05 ? (
                <g
                  aria-label={`${t.legendMaxDiff}: ${formatNumber(maxDiff.delta, { digits: 2, locale })}`}
                >
                  {(() => {
                    const bx = Math.min(width - padR - 8, mapX(maxDiff.x) + 10);
                    const y1 = mapY(maxDiff.predY);
                    const y2 = mapY(maxDiff.resY);
                    const midY = (y1 + y2) / 2;
                    return (
                      <>
                        <path
                          className="tf-diff-bracket"
                          d={`M ${bx - 5} ${y1.toFixed(1)} H ${bx} V ${y2.toFixed(1)} H ${bx - 5}`}
                        />
                        <text className="tf-diff-label" x={bx + 6} y={midY + 4}>
                          Δ {formatNumber(maxDiff.delta, { digits: 2, locale })}
                        </text>
                      </>
                    );
                  })()}
                </g>
              ) : null}
            </svg>

            <ul className="tf-chart-legend" aria-label="Chart legend">
              {predictionSegments.length > 0 ? (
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
              {maxDiff && maxDiff.delta > 0.05 ? (
                <li className="tf-legend-item">
                  <svg width="16" height="14" aria-hidden="true">
                    <path className="tf-diff-bracket" d="M 4 2 H 10 V 12 H 4" />
                  </svg>
                  <span>
                    {t.legendMaxDiff}: {formatNumber(maxDiff.delta, { digits: 2, locale })}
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
                  <th scope="col">{t.legendPrediction}</th>
                  <th scope="col">{yLabel}</th>
                </tr>
              </thead>
              <tbody>
                {derivedRows.map((row) => (
                  <tr key={row.step}>
                    <td>{formatTick(row.step, locale)}</td>
                    <td>{formatNumber(row.prediction, { digits: 4, locale })}</td>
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
