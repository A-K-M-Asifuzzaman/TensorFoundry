import type { Surface } from "@tensorfoundry/kernels";
import { formatNumber, type Locale, toLocaleDigits } from "@tensorfoundry/ui";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  computeContours,
  computeDescentArrow,
  computeSurfaceBounds,
  mapDataToSvg,
  mapSvgToData,
  type Point2D,
  SURFACE_MARKERS,
} from "../lib/contour-geometry.ts";

export type PathPoint = Point2D;

export interface TrajectoryPathChartProps {
  readonly surface: Surface;
  readonly surfaceTitle: string;
  readonly points: readonly PathPoint[];
  readonly activeStep: number;
  readonly activeGrad?: { readonly gx: number; readonly gy: number } | null;
  readonly locale: Locale;
  readonly provenanceLabel: string;
  readonly provenanceTooltip: string;
  /** Optional direct-manipulation callback: clicking or dragging on the surface moves (x₀, y₀) (Workstream G). */
  readonly onPickStart?: (x0: number, y0: number) => void;
  readonly interactiveDisabled?: boolean;
}

const DEFAULT_W = 540;
const DEFAULT_H = 240;
const PAD_L = 52;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 42;

function formatCompactTick(val: number, locale: Locale): string {
  const clean = Math.abs(val) < 1e-12 ? 0 : val;
  const rounded = Number(clean.toFixed(2));
  const raw = Object.is(rounded, -0) ? "0" : String(rounded).replace("-", "−");
  return toLocaleDigits(raw, locale);
}

/**
 * Interactive 2D (x, y) surface trajectory plot synchronized with the live PL-04 LabSession state.
 * - Full-surface symmetric context bounds with 10–12% edge padding (R1, M3).
 * - High-resolution 56x56 marching-squares level-set contours with nice inline labels & honest spacing indicator (R1).
 * - Exact screen-space Jacobian −∇f arrow shortened along its own ray without independent axis clamping (M3).
 * - Direct pointer click/drag to set starting position (x₀, y₀) on the contour canvas (Workstream G).
 * - Accessible table alternative always retaining step 0, activeStep, and final step (C1).
 */
export function TrajectoryPathChart({
  surface,
  surfaceTitle,
  points,
  activeStep,
  activeGrad = null,
  locale,
  provenanceLabel,
  provenanceTooltip,
  onPickStart,
  interactiveDisabled = false,
}: TrajectoryPathChartProps) {
  const titleId = useId();
  const descId = useId();
  const plotWrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [svgWidth, setSvgWidth] = useState<number>(DEFAULT_W);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (view !== "chart") return;
    const el = plotWrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const w = Math.max(260, Math.round(el.getBoundingClientRect().width));
      setSvgWidth((prev) => (Math.abs(prev - w) <= 1 ? prev : w));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [view]);

  const finitePts = useMemo(
    () => points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    [points],
  );

  const bounds = useMemo(() => computeSurfaceBounds(surface, finitePts), [surface, finitePts]);
  const markers = SURFACE_MARKERS[surface];
  const innerW = Math.max(60, svgWidth - PAD_L - PAD_R);
  const innerH = Math.max(60, DEFAULT_H - PAD_T - PAD_B);

  const mapX = (x: number) => mapDataToSvg(x, 0, bounds, innerW, innerH, PAD_L, PAD_T).sx;
  const mapY = (y: number) => mapDataToSvg(0, y, bounds, innerW, innerH, PAD_L, PAD_T).sy;

  const contourField = useMemo(
    () => computeContours(surface, bounds, innerW, innerH, PAD_L, PAD_T, 56),
    [surface, bounds, innerW, innerH],
  );

  const pathD = useMemo(
    () =>
      finitePts.length > 1
        ? finitePts
            .map((p, idx) => {
              const pt = mapDataToSvg(p.x, p.y, bounds, innerW, innerH, PAD_L, PAD_T);
              return `${idx === 0 ? "M" : "L"}${pt.sx.toFixed(2)},${pt.sy.toFixed(2)}`;
            })
            .join(" ")
        : "",
    [finitePts, bounds, innerW, innerH],
  );

  const startPt = finitePts[0];
  const activePt =
    finitePts.find((p) => p.step === activeStep) ?? finitePts[finitePts.length - 1] ?? null;

  const arrow = useMemo(
    () => computeDescentArrow(activePt, activeGrad, bounds, innerW, innerH, PAD_L, PAD_T, 30),
    [activePt, activeGrad, bounds, innerW, innerH],
  );

  const canDragStart = Boolean(onPickStart) && !interactiveDisabled;

  const pickFromClientPoint = (clientX: number, clientY: number) => {
    if (!canDragStart || !onPickStart || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const sx = ((clientX - rect.left) / rect.width) * svgWidth;
    const sy = ((clientY - rect.top) / rect.height) * DEFAULT_H;
    // Ignore clicks well outside the inner plot frame
    if (sx < PAD_L - 8 || sx > PAD_L + innerW + 8 || sy < PAD_T - 8 || sy > PAD_T + innerH + 8) {
      return;
    }
    const { x, y } = mapSvgToData(sx, sy, bounds, innerW, innerH, PAD_L, PAD_T);
    // Round cleanly to 0.05 grid and clamp to valid PL-04 start range [-10, 10]
    const rx = Math.max(-10, Math.min(10, Math.round(x * 20) / 20));
    const ry = Math.max(-10, Math.min(10, Math.round(y * 20) / 20));
    onPickStart(rx, ry);
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!canDragStart || e.button !== 0) return;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pickFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragging || !canDragStart) return;
    pickFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    if (dragging) setDragging(false);
  };

  // C1: Always include step 0, activeStep, and final step in accessible table (even for 500-step runs)
  const tableRows = useMemo(() => {
    if (finitePts.length <= 200) return finitePts;
    const stepStride = Math.ceil((finitePts.length - 1) / 196);
    const chosen = new Map<number, PathPoint>();
    for (let i = 0; i < finitePts.length; i++) {
      const pt = finitePts[i] as PathPoint;
      if (i === 0 || i === finitePts.length - 1 || i % stepStride === 0 || pt.step === activeStep) {
        chosen.set(pt.step, pt);
      }
    }
    return Array.from(chosen.values()).sort((a, b) => a.step - b.step);
  }, [finitePts, activeStep]);

  const bn = locale === "bn";
  const heading = bn
    ? `দ্বিমাত্রিক গতিপথ (x, y) · ${surfaceTitle}`
    : `2D path (x, y) · ${surfaceTitle}`;
  const summaryText = activePt
    ? bn
      ? `হিসাবকৃত দ্বিমাত্রিক গতিপথ: ধাপ ${toLocaleDigits(String(activePt.step), "bn")}-এ অবস্থান (${formatNumber(activePt.x, { digits: 4, locale: "bn" })}, ${formatNumber(activePt.y, { digits: 4, locale: "bn" })})।`
      : `Computed 2D path: at step ${activePt.step}, position is (${formatNumber(activePt.x, { digits: 4, locale })}, ${formatNumber(activePt.y, { digits: 4, locale })}).`
    : bn
      ? "কোনো সসীম অবস্থান এখনো গণনা করা হয়নি।"
      : "No finite positions computed yet.";

  const hasMin = markers.some((m) => m.kind === "min");
  const hasSaddle = markers.some((m) => m.kind === "saddle");
  const contourLegendLabel =
    contourField.spacing === "log"
      ? bn
        ? "লগ-ব্যবধানের সমোন্নতি রেখা"
        : "Log-spaced contours"
      : bn
        ? "সমব্যবধানের সমোন্নতি রেখা"
        : "Evenly spaced contours";

  return (
    <section className="tf-chart-frame tf-path-chart" aria-labelledby={titleId}>
      <div className="tf-chart-frame__header">
        <div className="tf-chart-frame__title-group">
          <h2 className="tf-subheading" id={titleId}>
            {heading}
          </h2>
          <span
            className="tf-badge tf-badge--computed"
            data-provenance="computed"
            title={provenanceTooltip}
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
            {bn ? "চার্ট দৃশ্য" : "Chart view"}
          </button>
          <button
            type="button"
            className={`tf-btn tf-btn--compact ${view === "table" ? "tf-btn--selected" : ""}`}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {bn ? "সারণি দৃশ্য" : "Table view"}
          </button>
        </div>
      </div>

      <div className="tf-chart-frame__body">
        {view === "chart" ? (
          <div ref={plotWrapRef} className="tf-chart-frame__plot">
            <svg
              ref={svgRef}
              className={`tf-chart-svg tf-path-svg ${canDragStart ? "tf-path-svg--interactive" : ""}`}
              width={svgWidth}
              height={DEFAULT_H}
              viewBox={`0 0 ${svgWidth} ${DEFAULT_H}`}
              role="img"
              aria-labelledby={`${titleId} ${descId}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              <title id={descId}>{`${heading}. ${summaryText}`}</title>

              {/* Subtle plot surface frame */}
              <rect
                className="tf-path-surface-bg"
                x={PAD_L}
                y={PAD_T}
                width={innerW}
                height={innerH}
              />

              {/* Horizontal & vertical gridlines */}
              {bounds.yTicks.map((yt) => {
                const cy = mapY(yt);
                return (
                  <g key={`y-${yt}`}>
                    <line
                      className="tf-chart-grid"
                      x1={PAD_L}
                      x2={PAD_L + innerW}
                      y1={cy}
                      y2={cy}
                    />
                    <text className="tf-chart-label" x={PAD_L - 8} y={cy + 4} textAnchor="end">
                      {formatCompactTick(yt, locale)}
                    </text>
                  </g>
                );
              })}

              {bounds.xTicks.map((xt) => {
                const cx = mapX(xt);
                return (
                  <g key={`x-${xt}`}>
                    <line
                      className="tf-chart-tick"
                      x1={cx}
                      x2={cx}
                      y1={PAD_T + innerH}
                      y2={PAD_T + innerH + 5}
                    />
                    <text
                      className="tf-chart-label"
                      x={cx}
                      y={PAD_T + innerH + 19}
                      textAnchor="middle"
                    >
                      {formatCompactTick(xt, locale)}
                    </text>
                  </g>
                );
              })}

              {/* 56x56 surface level-set contours with inline numeric labels (R1) */}
              <g className="tf-path-contours">
                {contourField.levels.map((lvl) => (
                  <g key={`lvl-${lvl.level}`}>
                    <path
                      className={`tf-path-contour ${lvl.isPrimary ? "tf-path-contour--primary" : ""}`}
                      data-level={lvl.level}
                      d={lvl.pathD}
                    />
                    {lvl.isPrimary && lvl.labelX !== null && lvl.labelY !== null ? (
                      <text
                        className="tf-path-contour-label"
                        x={lvl.labelX}
                        y={lvl.labelY}
                        textAnchor="middle"
                      >
                        {formatCompactTick(lvl.level, locale)}
                      </text>
                    ) : null}
                  </g>
                ))}
              </g>

              {/* Axes */}
              <line
                className="tf-chart-axis"
                x1={PAD_L}
                x2={PAD_L + innerW}
                y1={PAD_T + innerH}
                y2={PAD_T + innerH}
              />
              <line
                className="tf-chart-axis"
                x1={PAD_L}
                x2={PAD_L}
                y1={PAD_T}
                y2={PAD_T + innerH}
              />

              {/* Axis titles with WCAG AA ink contrast in both light & dark modes (A8) */}
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={PAD_L + innerW / 2}
                y={DEFAULT_H - 6}
                textAnchor="middle"
                fontWeight="600"
              >
                x
              </text>
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={14}
                y={PAD_T + innerH / 2}
                textAnchor="middle"
                fontWeight="600"
                transform={`rotate(-90 14 ${PAD_T + innerH / 2})`}
              >
                y
              </text>

              {/* Stationary markers (minima & saddles) */}
              {markers.map((m) => {
                const { sx: mx, sy: my } = mapDataToSvg(
                  m.x,
                  m.y,
                  bounds,
                  innerW,
                  innerH,
                  PAD_L,
                  PAD_T,
                );
                const label = bn ? m.labelBn : m.labelEn;
                return m.kind === "min" ? (
                  <g key={`m-${m.x}-${m.y}`}>
                    <circle className="tf-path-minimum" cx={mx} cy={my} r={5.5} />
                    <title>{label}</title>
                  </g>
                ) : (
                  <g key={`m-${m.x}-${m.y}`} className="tf-path-saddle">
                    <line x1={mx - 4.5} y1={my - 4.5} x2={mx + 4.5} y2={my + 4.5} />
                    <line x1={mx - 4.5} y1={my + 4.5} x2={mx + 4.5} y2={my - 4.5} />
                    <title>{label}</title>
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
                <g
                  className="tf-path-grad-arrow"
                  data-ux={arrow.ux.toFixed(6)}
                  data-uy={arrow.uy.toFixed(6)}
                >
                  <line x1={arrow.x1} y1={arrow.y1} x2={arrow.x2} y2={arrow.y2} />
                  <path d={arrow.headPath} />
                </g>
              ) : null}

              {activePt ? (
                <circle
                  className="tf-point-computed"
                  cx={mapX(activePt.x)}
                  cy={mapY(activePt.y)}
                  r={5.5}
                />
              ) : null}
            </svg>

            <ul
              className="tf-chart-legend"
              aria-label={bn ? "দ্বিমাত্রিক গতিপথের পরিচিতি" : "2D path legend"}
            >
              <li className="tf-chart-legend__item">
                <span className="tf-swatch-dot tf-swatch-dot--start" aria-hidden="true" />
                <span>{bn ? "শুরু" : "Start"}</span>
              </li>
              <li className="tf-chart-legend__item">
                <span className="tf-swatch-dot tf-swatch-dot--active" aria-hidden="true" />
                <span>{bn ? "বর্তমান ধাপ" : "Active step"}</span>
              </li>
              {hasMin ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--min" aria-hidden="true" />
                  <span>{bn ? "ন্যূনতম" : "Minimum"}</span>
                </li>
              ) : null}
              {hasSaddle ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--saddle" aria-hidden="true">
                    ×
                  </span>
                  <span>{bn ? "স্যাডল" : "Saddle"}</span>
                </li>
              ) : null}
              {contourField.levels.length > 0 ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-dot tf-swatch-dot--contour" aria-hidden="true" />
                  <span>{contourLegendLabel}</span>
                </li>
              ) : null}
              {arrow ? (
                <li className="tf-chart-legend__item">
                  <span className="tf-swatch-arrow" aria-hidden="true">
                    →
                  </span>
                  <span>{bn ? "−∇f দিক" : "−∇f direction"}</span>
                </li>
              ) : null}
            </ul>
            {canDragStart ? (
              <p className="tf-path-drag-hint">
                {bn
                  ? "টিপস: শুরুর অবস্থান (x₀, y₀) বদলাতে সমোন্নতি পৃষ্ঠের যেকোনো জায়গায় ক্লিক বা টেনে নিন।"
                  : "Tip: click or drag anywhere on the contour surface to move the start point (x₀, y₀)."}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="tf-table-scroll">
            <table className="tf-table">
              <thead>
                <tr>
                  <th scope="col">{bn ? "ধাপ" : "Step"}</th>
                  <th scope="col">x</th>
                  <th scope="col">y</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((p) => (
                  <tr key={p.step} data-active={p.step === activeStep ? "true" : "false"}>
                    <td className="tf-tabular">{toLocaleDigits(String(p.step), locale)}</td>
                    <td className="tf-tabular">{formatNumber(p.x, { digits: 4, locale })}</td>
                    <td className="tf-tabular">{formatNumber(p.y, { digits: 4, locale })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="tf-chart-frame__summary">{summaryText}</p>
    </section>
  );
}
