import {
  computeAxisTicks,
  finiteExtent,
  formatNumber,
  formatTick,
  type Locale,
  toLocaleDigits,
} from "@tensorfoundry/ui";
import { useEffect, useId, useRef, useState } from "react";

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
  readonly locale: Locale;
  readonly provenanceLabel: string;
  readonly provenanceNote: string;
  readonly points: readonly PathPoint[];
  readonly activeStep: number;
  readonly stationaryPoints: readonly StationaryMarker[];
  readonly summary: string;
}

const PAD_L = 52;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 40;
const DEFAULT_W = 420;
const DEFAULT_H = 260;

/**
 * 2D (x, y) trajectory plot synchronized with the live PL-04 LabSession state.
 * Uses pixel-true ResizeObserver SVG sizing (>= 13 CSS px labels), zero inline styles (CSP-safe),
 * explicit stationary-point markers, and an accessible coordinate table view.
 */
export function TrajectoryPathChart({
  title,
  locale,
  provenanceLabel,
  provenanceNote,
  points,
  activeStep,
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

  const pathD = finitePts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${mapX(p.x).toFixed(1)} ${mapY(p.y).toFixed(1)}`)
    .join(" ");

  const activePt = finitePts.find((p) => p.step === activeStep) ?? finitePts.at(-1);
  const startPt = finitePts[0];

  return (
    <section className="tf-chart-frame" aria-labelledby={titleId}>
      <header className="tf-chart-frame__header">
        <div className="tf-chart-frame__title-group">
          <h3 className="tf-subheading" id={titleId}>
            {title}
          </h3>
          <span
            className="tf-badge tf-badge--computed"
            data-provenance="computed"
            title={provenanceNote}
          >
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
            {locale === "bn" ? "চার্ট দৃশ্য" : "Chart view"}
          </button>
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${view === "table" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {locale === "bn" ? "সারণি দৃশ্য" : "Table view"}
          </button>
        </div>
      </header>

      <div className="tf-chart-frame__body">
        {view === "chart" ? (
          <div className="tf-chart-frame__plot" ref={plotRef}>
            <svg
              className="tf-chart-svg"
              width={svgWidth}
              height={DEFAULT_H}
              viewBox={`0 0 ${svgWidth} ${DEFAULT_H}`}
              role="img"
              aria-label={`${title}. ${summary}`}
            >
              {yScale.ticks.map((tick) => {
                const y = mapY(tick);
                return (
                  <g key={`y-${tick}`}>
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
                  <g key={`x-${tick}`}>
                    <line
                      className="tf-chart-axis"
                      x1={x}
                      x2={x}
                      y1={PAD_T + innerH}
                      y2={PAD_T + innerH + 5}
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
                className="tf-chart-axis-title"
                x={PAD_L + innerW / 2}
                y={DEFAULT_H - 4}
                textAnchor="middle"
              >
                x
              </text>
              <text
                className="tf-chart-axis-title"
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
                  <circle
                    key={`stat-${m.x}-${m.y}`}
                    className="tf-path-minimum"
                    cx={mx}
                    cy={my}
                    r={6}
                  />
                ) : (
                  <g key={`stat-${m.x}-${m.y}`} className="tf-path-saddle">
                    <line x1={mx - 5} y1={my - 5} x2={mx + 5} y2={my + 5} />
                    <line x1={mx - 5} y1={my + 5} x2={mx + 5} y2={my - 5} />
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

              {activePt ? (
                <circle
                  className="tf-mark-computed"
                  cx={mapX(activePt.x)}
                  cy={mapY(activePt.y)}
                  r={5.5}
                />
              ) : null}
            </svg>
          </div>
        ) : (
          <div className="tf-table-scroll">
            <table className="tf-data-table">
              <thead>
                <tr>
                  <th scope="col">{locale === "bn" ? "ধাপ" : "Step"}</th>
                  <th scope="col">x</th>
                  <th scope="col">y</th>
                </tr>
              </thead>
              <tbody>
                {finitePts.slice(0, 200).map((pt) => (
                  <tr key={pt.step} data-active={pt.step === activeStep ? "true" : "false"}>
                    <td className="tf-num">{toLocaleDigits(String(pt.step), locale)}</td>
                    <td className="tf-num">{formatNumber(pt.x, { digits: 6, locale })}</td>
                    <td className="tf-num">{formatNumber(pt.y, { digits: 6, locale })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="tf-chart-frame__summary">{summary}</p>
      </div>
    </section>
  );
}
