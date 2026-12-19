import type { Surface } from "@tensorfoundry/kernels";
import { formatNumber, formatTick, type Locale, toLocaleDigits } from "@tensorfoundry/ui";
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { LESSON_COPY } from "../content/gradient-descent-lesson.ts";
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
  /** Every computed position, from step 0. */
  readonly points: readonly PathPoint[];
  readonly activeStep: number;
  readonly activeGrad?: { readonly gx: number; readonly gy: number } | null;
  readonly locale: Locale;
  readonly provenanceLabel: string;
  readonly provenanceTooltip: string;
  /** Called with a new start when the learner confirms one. */
  readonly onMoveStart: (x0: number, y0: number) => void;
  /** A finished run is on the screen, so a new start begins a new attempt. */
  readonly finished: boolean;
  readonly disabled?: boolean;
}

const DEFAULT_W = 540;
export const PLOT_HEIGHT = 280;
/** The least room left of the plot; more when the numbers at the y axis are long (R04-07). */
const PAD_L_MIN = 56;
/** A generous width of one character of a tick label at 13 px, in either script. */
const CHAR_PX = 8;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 46;
/** Distance of the axis titles from the edge: Bangla fonts need more height than Latin ones (R04-07). */
const TITLE_Y_X = 18;
const TITLE_X_B = 10;

/** Starts are chosen on a grid of 0.05, like the steps of the number fields. */
const GRID = 0.05;
const onGrid = (v: number) => Number((Math.round(v / GRID) * GRID).toFixed(2));

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** A tick of an axis, exact and distinct from its neighbours; scientific far from 0 (R04-07). */
const tickLabel = (v: number, ticks: readonly number[], locale: Locale) =>
  formatTick(v, locale, ticks.length > 1 ? Math.abs((ticks[1] ?? 0) - (ticks[0] ?? 0)) : undefined);

/**
 * The path of the point over the contour lines of the surface.
 *
 * The chart itself only shows. Touching, clicking or scrolling over it changes nothing. The start
 * is moved in a mode of its own, which the learner opens with a button: the place is chosen with a
 * tap, by dragging the ring or with the arrow keys, and is used only after "Use this start". Only
 * the ring stops the page from scrolling.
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
  onMoveStart,
  finished,
  disabled = false,
}: TrajectoryPathChartProps) {
  const t = LESSON_COPY[locale].labels;
  const plotWrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const handleRef = useRef<SVGGElement>(null);
  const moveButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [svgWidth, setSvgWidth] = useState<number>(DEFAULT_W);
  /** The start that is being chosen, or null outside of the mode. */
  const [draft, setDraft] = useState<{ readonly x: number; readonly y: number } | null>(null);
  /** The finger or mouse that holds the ring, and where the ring was before. */
  const grab = useRef<{ id: number; from: { readonly x: number; readonly y: number } } | null>(
    null,
  );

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
  const padL = Math.max(
    PAD_L_MIN,
    TITLE_Y_X +
      CHAR_PX * Math.max(...bounds.yTicks.map((t) => tickLabel(t, bounds.yTicks, locale).length)),
  );
  const markers = SURFACE_MARKERS[surface];
  const innerW = Math.max(60, svgWidth - padL - PAD_R);
  const innerH = Math.max(60, PLOT_HEIGHT - PAD_T - PAD_B);

  const mapX = (x: number) => mapDataToSvg(x, 0, bounds, innerW, innerH, padL, PAD_T).sx;
  const mapY = (y: number) => mapDataToSvg(0, y, bounds, innerW, innerH, padL, PAD_T).sy;

  const contourField = useMemo(
    () => computeContours(surface, bounds, innerW, innerH, padL, PAD_T),
    [surface, bounds, innerW, innerH, padL],
  );

  const lineTo = (last: number) =>
    finitePts
      .filter((p) => p.step <= last)
      .map((p, i) => {
        const { sx, sy } = mapDataToSvg(p.x, p.y, bounds, innerW, innerH, padL, PAD_T);
        return `${i === 0 ? "M" : "L"}${sx.toFixed(2)},${sy.toFixed(2)}`;
      })
      .join(" ");

  // A contour label that the path runs through is left out; its line stays.
  const pathPx = useMemo(
    () => finitePts.map((p) => mapDataToSvg(p.x, p.y, bounds, innerW, innerH, padL, PAD_T)),
    [finitePts, bounds, innerW, innerH, padL],
  );
  const onPath = (x: number, y: number) =>
    pathPx.some((q, i) => {
      const r = pathPx[i - 1] ?? q;
      const dx = q.sx - r.sx;
      const dy = q.sy - r.sy;
      const t = Math.max(
        0,
        Math.min(1, ((x - r.sx) * dx + (y - r.sy) * dy) / (dx * dx + dy * dy || 1)),
      );
      return Math.hypot(x - r.sx - t * dx, y - r.sy - t * dy) < 12;
    });

  const activePt =
    finitePts.find((p) => p.step === activeStep) ?? finitePts[finitePts.length - 1] ?? null;

  const arrow = useMemo(
    () => computeDescentArrow(activePt, activeGrad, bounds, innerW, innerH, padL, PAD_T, 30),
    [activePt, activeGrad, bounds, innerW, innerH, padL],
  );

  const start = finitePts[0] ?? { x: 0, y: 0 };
  const startKey = `${surface}|${start.x}|${start.y}`;
  const [draftFor, setDraftFor] = useState(startKey);
  if (draft && (disabled || draftFor !== startKey)) setDraft(null);

  /** Keeps a chosen start on the grid, inside the visible part of the surface and the range. */
  const allowed = (x: number, y: number) => {
    const within = (v: number, lo: number, hi: number) =>
      onGrid(Math.max(Math.ceil(lo / GRID) * GRID, Math.min(Math.floor(hi / GRID) * GRID, v)));
    return {
      x: within(x, Math.max(-10, bounds.xMin), Math.min(10, bounds.xMax)),
      y: within(y, Math.max(-10, bounds.yMin), Math.min(10, bounds.yMax)),
    };
  };
  const choose = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const sx = ((clientX - rect.left) / rect.width) * svgWidth;
    const sy = ((clientY - rect.top) / rect.height) * PLOT_HEIGHT;
    const { x, y } = mapSvgToData(sx, sy, bounds, innerW, innerH, padL, PAD_T);
    setDraft(allowed(x, y));
  };
  const leave = () => {
    grab.current = null;
    setDraft(null);
    returnFocus.current = true;
  };
  const apply = () => {
    if (!draft) return;
    const changed = draft.x !== start.x || draft.y !== start.y;
    leave();
    if (changed) onMoveStart(draft.x, draft.y);
  };
  /** The browser took the pointer away, or a second finger came: the ring goes back. */
  const letGo = () => {
    if (grab.current) setDraft(grab.current.from);
    grab.current = null;
  };
  const hold = {
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      if (!draft || !e.isPrimary || e.button !== 0) return;
      grab.current = { id: e.pointerId, from: draft };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      if (grab.current?.id === e.pointerId) choose(e.clientX, e.clientY);
    },
    onPointerUp: () => {
      grab.current = null;
    },
    onPointerCancel: letGo,
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      const by = ARROWS[e.key];
      if (by && draft) {
        const size = e.shiftKey ? 10 * GRID : GRID;
        const to = allowed(draft.x + by[0] * size, draft.y + by[1] * size);
        // Only one coordinate moves. The other keeps its exact value, such as 0.001.
        setDraft({ x: by[0] ? to.x : draft.x, y: by[1] ? to.y : draft.y });
      } else if (e.key === "Enter") apply();
      else if (e.key === "Escape") leave();
      else return;
      e.preventDefault();
    },
  };

  const moving = draft !== null;
  useEffect(() => {
    const ring = handleRef.current;
    if (!moving && returnFocus.current) moveButton.current?.focus();
    returnFocus.current = false;
    if (!moving || !ring) return;
    ring.focus({ preventScroll: true });
    // WebKit does not apply `touch-action` to shapes inside an SVG.
    const stay = (e: TouchEvent) => e.preventDefault();
    ring.addEventListener("touchmove", stay, { passive: false });
    return () => ring.removeEventListener("touchmove", stay);
  }, [moving]);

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
  const heading = `${t.pathChartTitle} · ${surfaceTitle}`;
  const summaryText = activePt
    ? bn
      ? `ধাপ ${toLocaleDigits(String(activePt.step), "bn")}-এ অবস্থান (${formatNumber(activePt.x, { digits: 4, locale: "bn" })}, ${formatNumber(activePt.y, { digits: 4, locale: "bn" })})।`
      : `Position at step ${activePt.step}: (${formatNumber(activePt.x, { digits: 4, locale })}, ${formatNumber(activePt.y, { digits: 4, locale })}).`
    : bn
      ? "এখনো কোনো অবস্থান হিসাব করা হয়নি।"
      : "No position computed yet.";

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
    <section className="tf-chart-frame tf-path-chart" aria-label={heading}>
      <div className="tf-chart-frame__header">
        <div className="tf-chart-frame__title-group">
          <h2 className="tf-subheading">{t.pathChartTitle}</h2>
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
              className={`tf-chart-svg tf-path-svg ${moving ? "tf-path-svg--moving" : ""}`}
              width={svgWidth}
              height={PLOT_HEIGHT}
              viewBox={`0 0 ${svgWidth} ${PLOT_HEIGHT}`}
              role={moving ? "group" : "img"}
              aria-label={`${heading}. ${summaryText}`}
              {...(moving
                ? {
                    // A click is also what a tap gives. A finger that scrolls gives none.
                    onClick: (e: React.MouseEvent) => choose(e.clientX, e.clientY),
                    onPointerDown: (e: PointerEvent) => {
                      if (!e.isPrimary) letGo();
                    },
                  }
                : {})}
            >
              {/* Subtle plot surface frame */}
              <rect
                className="tf-path-surface-bg"
                x={padL}
                y={PAD_T}
                width={innerW}
                height={innerH}
              />

              {/* Horizontal & vertical gridlines */}
              {bounds.yTicks.map((yt) => {
                const cy = mapY(yt);
                return (
                  <g key={`y-${yt}`}>
                    <line className="tf-chart-grid" x1={padL} x2={padL + innerW} y1={cy} y2={cy} />
                    <text
                      className="tf-chart-label"
                      data-axis="y"
                      x={padL - 8}
                      y={cy + 4}
                      textAnchor="end"
                    >
                      {tickLabel(yt, bounds.yTicks, locale)}
                    </text>
                  </g>
                );
              })}

              {bounds.xTicks.map((xt, i, all) => {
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
                    {/* The numbers at the ends point inwards, away from the y axis and the edge. */}
                    <text
                      className="tf-chart-label"
                      data-axis="x"
                      x={cx}
                      y={PAD_T + innerH + 19}
                      textAnchor={i === 0 ? "start" : i === all.length - 1 ? "end" : "middle"}
                    >
                      {tickLabel(xt, bounds.xTicks, locale)}
                    </text>
                  </g>
                );
              })}

              {/* Contour lines with their loss */}
              <g className="tf-path-contours">
                {contourField.levels.map((lvl) => (
                  <g key={`lvl-${lvl.level}`}>
                    <path className="tf-path-contour" data-level={lvl.level} d={lvl.pathD} />
                    {lvl.labelX !== null &&
                    lvl.labelY !== null &&
                    !onPath(lvl.labelX, lvl.labelY) ? (
                      <text
                        className="tf-path-contour-label"
                        x={lvl.labelX}
                        y={lvl.labelY}
                        textAnchor="middle"
                      >
                        {formatTick(lvl.level, locale)}
                      </text>
                    ) : null}
                  </g>
                ))}
              </g>

              {/* Axes */}
              <line
                className="tf-chart-axis"
                x1={padL}
                x2={padL + innerW}
                y1={PAD_T + innerH}
                y2={PAD_T + innerH}
              />
              <line className="tf-chart-axis" x1={padL} x2={padL} y1={PAD_T} y2={PAD_T + innerH} />

              {/* Axis titles with WCAG AA ink contrast in both light & dark modes (A8) */}
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={padL + innerW / 2}
                y={PLOT_HEIGHT - TITLE_X_B}
                textAnchor="middle"
                fontWeight="600"
              >
                x
              </text>
              <text
                className="tf-chart-label tf-chart-label--ink"
                x={TITLE_Y_X}
                y={PAD_T + innerH / 2}
                textAnchor="middle"
                fontWeight="600"
                transform={`rotate(-90 ${TITLE_Y_X} ${PAD_T + innerH / 2})`}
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
                  padL,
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

              {finitePts.length > 1 ? (
                <>
                  <path className="tf-line-computed tf-path-rest" d={lineTo(Infinity)} />
                  <path className="tf-line-computed" d={lineTo(activeStep)} />
                </>
              ) : null}

              <rect
                className="tf-path-start"
                x={mapX(start.x) - 4.5}
                y={mapY(start.y) - 4.5}
                width={9}
                height={9}
              />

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

              {draft ? (
                // biome-ignore lint/a11y/useSemanticElements: an HTML button cannot be a part of an SVG
                <g
                  ref={handleRef}
                  className="tf-start-ring"
                  role="button"
                  tabIndex={0}
                  aria-label={`${t.moveHandle} (${formatTick(draft.x, locale)}, ${formatTick(draft.y, locale)})`}
                  {...hold}
                >
                  <circle
                    className="tf-start-ring__area"
                    cx={mapX(draft.x)}
                    cy={mapY(draft.y)}
                    r={22}
                  />
                  <circle
                    className="tf-start-ring__line"
                    cx={mapX(draft.x)}
                    cy={mapY(draft.y)}
                    r={11}
                  />
                  <circle
                    className="tf-start-ring__dot"
                    cx={mapX(draft.x)}
                    cy={mapY(draft.y)}
                    r={2.5}
                  />
                </g>
              ) : null}
            </svg>

            <ul className="tf-chart-legend" aria-label={bn ? "চার্টের চিহ্ন" : "Chart legend"}>
              <li className="tf-chart-legend__item">
                <span className="tf-swatch-dot tf-swatch-dot--start" aria-hidden="true" />
                <span>{bn ? "শুরু" : "Start"}</span>
              </li>
              <li className="tf-chart-legend__item">
                <span className="tf-swatch-dot tf-swatch-dot--active" aria-hidden="true" />
                <span>{toLocaleDigits(`${bn ? "ধাপ" : "Step"} ${activeStep}`, locale)}</span>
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
            <div className="tf-move-start">
              {draft ? (
                <>
                  <p className="tf-muted">
                    {t.moveHelp} {finished ? t.moveKeeps : ""}
                  </p>
                  <output className="tf-tabular">
                    x₀ = {formatTick(draft.x, locale)}, y₀ = {formatTick(draft.y, locale)}
                  </output>
                  <button
                    type="button"
                    className="tf-btn tf-btn--touch tf-btn--primary"
                    onClick={apply}
                  >
                    {t.moveApply}
                  </button>
                  <button type="button" className="tf-btn tf-btn--touch" onClick={leave}>
                    {t.moveCancel}
                  </button>
                </>
              ) : (
                <button
                  ref={moveButton}
                  type="button"
                  className="tf-btn tf-btn--touch"
                  disabled={disabled}
                  onClick={() => {
                    setDraftFor(startKey);
                    setDraft({ x: start.x, y: start.y });
                  }}
                >
                  {t.moveStart}
                </button>
              )}
            </div>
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
