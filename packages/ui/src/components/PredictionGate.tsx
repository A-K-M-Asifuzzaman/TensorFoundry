import { useEffect, useId, useRef, useState } from "react";
import { type DataPoint, type Locale, toLocaleDigits } from "../format/numbers.ts";
import { describePrediction } from "../format/prediction.ts";
import { STRINGS } from "../i18n/strings.ts";

export type PredictionMode = "choose" | "draw" | "type";

export interface PredictionChoice {
  readonly id: string;
  readonly label: string;
}

export interface PredictionSubmission {
  readonly mode: PredictionMode;
  readonly choiceId?: string;
  /** Genuine learner-authored drawn coordinates only (step -> value). */
  readonly drawnSeries?: readonly DataPoint[];
  readonly typedValue?: string;
  readonly confidence: number;
  readonly unknown: boolean;
  readonly summary: string;
}

export interface PredictionGateProps {
  readonly locale?: Locale;
  readonly prompt: string;
  /** Says exactly what the words in the choices mean. */
  readonly choicesNote?: string;
  readonly allowedModes?: readonly PredictionMode[];
  readonly initialMode?: PredictionMode;
  readonly choices?: readonly PredictionChoice[];
  /** Default point values for draw mode; null means omitted/missing. */
  readonly initialDrawPoints?: readonly (number | null)[];
  readonly drawMaxY?: number;
  readonly drawSteps?: readonly number[];
  readonly typeLabel?: string;
  readonly typePlaceholder?: string;
  /** Controlled submitted prediction (arriving from parent state or import — F18). */
  readonly submitted?: PredictionSubmission | null;
  /** Optional hypothesis identifier; when it changes and submitted is null, clears stale draft. */
  readonly hypothesisKey?: string;
  readonly onSubmit: (submission: PredictionSubmission) => void;
  readonly onEdit?: () => void;
  readonly onEditingChange?: (editing: boolean) => void;
  /** When true (after observing computed steps), hides Edit to preserve original prediction integrity (A3). */
  readonly lockedAfterObservation?: boolean;
  readonly lockedAfterObservationNote?: string;
  /** Leads to where a new prediction starts, for example the settings. */
  readonly onStartNewAttempt?: () => void;
  readonly newAttemptLabel?: string;
  /** 2 if no other heading of the page stands above it. */
  readonly headingLevel?: 2 | 3;
}

const DEFAULT_DRAW_POINTS: readonly (number | null)[] = [null, null, null, null, null];
const DEFAULT_DRAW_STEPS: readonly number[] = [0, 5, 10, 15, 20];

// Pixel-true SVG geometry constants for exact plot-area pointer conversion (F15, C8)
export const DRAW_PAD_X = 42;
export const DRAW_PAD_R = 18;
export const DRAW_PAD_TOP = 18;
export const DRAW_PAD_BOT = 34;
const DRAW_DEFAULT_W = 320;
const DRAW_DEFAULT_H = 180;

/** Converts a pointer position relative to the SVG bounding box into (pointIndex, dataY) using the exact inner plot area (F15, C8). */
export function pointerToDrawPoint(
  clientX: number,
  clientY: number,
  rect: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
  pointCount: number,
  drawMaxY: number,
  viewBox: { readonly width: number; readonly height: number } = {
    width: rect.width > 0 ? rect.width : DRAW_DEFAULT_W,
    height: rect.height > 0 ? rect.height : DRAW_DEFAULT_H,
  },
): { readonly index: number; readonly value: number } {
  const vbW = viewBox.width > 0 ? viewBox.width : DRAW_DEFAULT_W;
  const vbH = viewBox.height > 0 ? viewBox.height : DRAW_DEFAULT_H;
  const plotW = Math.max(40, vbW - DRAW_PAD_X - DRAW_PAD_R);
  const plotH = Math.max(40, vbH - DRAW_PAD_TOP - DRAW_PAD_BOT);
  const vbX = rect.width > 0 ? ((clientX - rect.left) / rect.width) * vbW : DRAW_PAD_X;
  const vbY = rect.height > 0 ? ((clientY - rect.top) / rect.height) * vbH : DRAW_PAD_TOP;
  const relX = Math.max(0, Math.min(1, (vbX - DRAW_PAD_X) / plotW));
  const relY = Math.max(0, Math.min(1, (vbY - DRAW_PAD_TOP) / plotH));
  const index = pointCount <= 1 ? 0 : Math.min(pointCount - 1, Math.round(relX * (pointCount - 1)));
  const rawY = (1 - relY) * drawMaxY;
  const value = Math.max(0, Math.min(drawMaxY, Math.round(rawY * 2) / 2));
  return { index, value };
}

export function PredictionGate({
  locale = "en",
  prompt,
  choicesNote,
  allowedModes = ["choose", "draw", "type"],
  initialMode,
  choices = [],
  initialDrawPoints = DEFAULT_DRAW_POINTS,
  drawMaxY = 14,
  drawSteps = DEFAULT_DRAW_STEPS,
  typeLabel,
  typePlaceholder,
  submitted = null,
  hypothesisKey,
  onSubmit,
  onEdit,
  onEditingChange,
  lockedAfterObservation = false,
  lockedAfterObservationNote,
  onStartNewAttempt,
  newAttemptLabel,
  headingLevel = 3,
}: PredictionGateProps) {
  const Heading = `h${headingLevel}` as const;
  const t = STRINGS[locale];
  const baseId = useId();
  const defaultMode: PredictionMode = initialMode ?? allowedModes[0] ?? "choose";
  const [mode, setMode] = useState<PredictionMode>(submitted ? submitted.mode : defaultMode);
  const [choiceId, setChoiceId] = useState<string>(submitted?.choiceId ?? "");
  const [drawnPoints, setDrawnPoints] = useState<Array<number | null>>(() => {
    if (submitted?.drawnSeries) {
      const byStep = new Map(submitted.drawnSeries.map((p) => [p.x, p.y]));
      return drawSteps.map((s) => {
        const val = byStep.get(s);
        return typeof val === "number" && Number.isFinite(val) ? val : null;
      });
    }
    return [...initialDrawPoints];
  });
  const [drawTouched, setDrawTouched] = useState<boolean>(
    Boolean(
      submitted && !submitted.unknown && submitted.mode === "draw" && submitted.drawnSeries?.length,
    ),
  );
  const [typedValue, setTypedValue] = useState<string>(submitted?.typedValue ?? "");
  const [confidence, setConfidence] = useState<number>(submitted?.confidence ?? 3);
  const [unknown, setUnknown] = useState<boolean>(submitted?.unknown ?? false);
  const [editing, setEditing] = useState<boolean>(submitted === null);
  const [error, setError] = useState<string | null>(null);
  const [drawWidth, setDrawWidth] = useState<number>(DRAW_DEFAULT_W);

  const editBtnRef = useRef<HTMLButtonElement>(null);
  const formHeadingRef = useRef<HTMLHeadingElement>(null);
  const drawPadRef = useRef<HTMLDivElement>(null);
  const prevEditingRef = useRef<boolean>(editing);
  const [prevSubmitted, setPrevSubmitted] = useState<PredictionSubmission | null>(submitted);
  const [prevHypothesis, setPrevHypothesis] = useState<string | undefined>(hypothesisKey);

  // Hydrate all draft inputs strictly from the target hypothesis's saved prediction (or empty defaults if unsaved — R2).
  const hydrateFromSubmission = (sub: PredictionSubmission | null) => {
    if (sub === null) {
      setChoiceId("");
      setDrawnPoints([...initialDrawPoints]);
      setDrawTouched(false);
      setTypedValue("");
      setConfidence(3);
      setUnknown(false);
      setError(null);
      return;
    }
    setMode(sub.mode);
    setChoiceId(sub.choiceId ?? "");
    if (sub.drawnSeries) {
      const byStep = new Map(sub.drawnSeries.map((p) => [p.x, p.y]));
      setDrawnPoints(
        drawSteps.map((s) => {
          const val = byStep.get(s);
          return typeof val === "number" && Number.isFinite(val) ? val : null;
        }),
      );
      setDrawTouched(!sub.unknown && sub.mode === "draw" && sub.drawnSeries.length > 0);
    } else {
      setDrawnPoints([...initialDrawPoints]);
      setDrawTouched(false);
    }
    setTypedValue(sub.typedValue ?? "");
    setConfidence(sub.confidence);
    setUnknown(sub.unknown);
    setError(null);
  };

  // R2: On EVERY hypothesis change (whether the target hypothesis is saved or unsaved), discard all
  // unsaved drafts from the previous hypothesis, hydrate strictly from the target's saved prediction,
  // and close the editing form when the target already has a saved prediction.
  if (hypothesisKey !== prevHypothesis) {
    setPrevHypothesis(hypothesisKey);
    setPrevSubmitted(submitted);
    hydrateFromSubmission(submitted);
    setEditing(submitted === null);
  } else if (submitted !== prevSubmitted) {
    // Sync controlled `submitted` prop synchronously within the same hypothesis (F18)
    setPrevSubmitted(submitted);
    hydrateFromSubmission(submitted);
    setEditing(submitted === null);
  }

  // Notify parent when editing state changes so Run locks while editing a saved prediction (P03-R02 §5)
  useEffect(() => {
    onEditingChange?.(editing);
  }, [editing, onEditingChange]);

  // Preserve keyboard focus across Save <-> Edit state transitions (F08)
  useEffect(() => {
    const wasEditing = prevEditingRef.current;
    prevEditingRef.current = editing;
    if (wasEditing && !editing && submitted !== null) {
      editBtnRef.current?.focus();
    } else if (!wasEditing && editing) {
      formHeadingRef.current?.focus();
    }
  }, [editing, submitted]);

  const isLockedSubmitted = submitted !== null && !editing;

  // Pixel-true ResizeObserver sizing on the draw pad so tick labels always render at >= 13 CSS px (C8)
  useEffect(() => {
    if (mode !== "draw" || isLockedSubmitted) return;
    const el = drawPadRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        const clamped = Math.max(220, Math.min(480, w));
        setDrawWidth((prev) => (prev === clamped ? prev : clamped));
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
  }, [mode, isLockedSubmitted]);

  const drawVbW = drawWidth;
  const drawVbH = DRAW_DEFAULT_H;
  const drawPlotW = Math.max(40, drawVbW - DRAW_PAD_X - DRAW_PAD_R);
  const drawPlotH = Math.max(40, drawVbH - DRAW_PAD_TOP - DRAW_PAD_BOT);

  const updatePoint = (idx: number, next: number | null) => {
    const cleaned =
      next === null ? null : Math.max(0, Math.min(drawMaxY, Math.round(next * 10) / 10));
    setDrawnPoints((prev) => prev.map((v, i) => (i === idx ? cleaned : v)));
    setDrawTouched(true);
    setUnknown(false);
    setError(null);
  };

  // A finger that moves up or down scrolls the page. The browser then cancels the pointer, and the
  // point that the finger touched first gets its old value back.
  const beforeStroke = useRef<{ points: Array<number | null>; touched: boolean } | null>(null);
  const handleStrokeCancel = () => {
    if (!beforeStroke.current) return;
    setDrawnPoints(beforeStroke.current.points);
    setDrawTouched(beforeStroke.current.touched);
    beforeStroke.current = null;
  };

  const handleSvgPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!e.isPrimary || (e.buttons !== 1 && e.type !== "pointerdown")) return;
    if (e.type === "pointerdown") {
      beforeStroke.current = { points: drawnPoints, touched: drawTouched };
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const { index, value } = pointerToDrawPoint(
      e.clientX,
      e.clientY,
      rect,
      drawnPoints.length,
      drawMaxY,
      { width: drawVbW, height: drawVbH },
    );
    updatePoint(index, value);
  };

  const definedDrawPoints: Array<{ readonly x: number; readonly y: number }> = drawnPoints
    .map((v, i) => ({ x: drawSteps[i] ?? i * 5, y: v }))
    .filter((p): p is { x: number; y: number } => typeof p.y === "number" && Number.isFinite(p.y));

  // C2: Require at least one learner-authored prediction point beyond any pre-filled known start value
  const hasLearnerDrawPoint =
    drawTouched &&
    drawnPoints.some((v, i) => {
      if (v === null || !Number.isFinite(v)) return false;
      const init = initialDrawPoints[i];
      return init === null || init === undefined || v !== init;
    });

  const canSubmit =
    unknown ||
    (mode === "choose" && choiceId !== "") ||
    (mode === "draw" && hasLearnerDrawPoint && definedDrawPoints.length > 0) ||
    (mode === "type" && typedValue.trim().length > 0);

  const handleSubmit = () => {
    if (!canSubmit) {
      setError(
        locale === "bn"
          ? "চালানোর আগে একটি অনুমান দিন অথবা 'এখনো নিশ্চিত নই' নির্বাচন করুন।"
          : "Choose, draw at least one point, or type a prediction — or select 'I don't know yet'.",
      );
      return;
    }
    setError(null);
    const payload: Omit<PredictionSubmission, "summary"> = {
      mode,
      confidence,
      unknown,
      ...(mode === "choose" && !unknown ? { choiceId } : {}),
      ...(mode === "draw" && !unknown ? { drawnSeries: definedDrawPoints } : {}),
      ...(mode === "type" && !unknown ? { typedValue: typedValue.trim() } : {}),
    };

    setEditing(false);
    onSubmit({ ...payload, summary: describePrediction(payload, choices, locale) });
  };

  const toSvgX = (i: number) =>
    DRAW_PAD_X + (drawnPoints.length <= 1 ? 0 : (i / (drawnPoints.length - 1)) * drawPlotW);
  const toSvgY = (v: number) =>
    DRAW_PAD_TOP + (1 - Math.max(0, Math.min(drawMaxY, v)) / drawMaxY) * drawPlotH;

  // Build path skipping null (omitted) drawn points cleanly
  const drawnSegments: Array<Array<{ i: number; v: number }>> = [];
  let curSeg: Array<{ i: number; v: number }> = [];
  drawnPoints.forEach((v, i) => {
    if (v !== null && Number.isFinite(v)) {
      curSeg.push({ i, v });
    } else if (curSeg.length > 0) {
      drawnSegments.push(curSeg);
      curSeg = [];
    }
  });
  if (curSeg.length > 0) drawnSegments.push(curSeg);

  return (
    <section className="tf-gate" aria-labelledby={`${baseId}-heading`}>
      <div className="tf-gate__header">
        <div>
          <span className="tf-gate__eyebrow">{t.predictionEyebrow}</span>
          <Heading
            className="tf-subheading"
            id={`${baseId}-heading`}
            ref={formHeadingRef}
            tabIndex={-1}
          >
            {prompt}
          </Heading>
        </div>
        {allowedModes.length > 1 && !isLockedSubmitted ? (
          <fieldset className="tf-gate__modes tf-fieldset-reset">
            <legend className="tf-sr-only">{t.predictionInputMode}</legend>
            {allowedModes.map((m) => (
              <button
                key={m}
                type="button"
                className={`tf-btn tf-btn--compact ${mode === m ? "tf-btn--selected" : ""}`}
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
              >
                {m === "choose"
                  ? t.predictionChoose
                  : m === "draw"
                    ? t.predictionDraw
                    : t.predictionType}
              </button>
            ))}
          </fieldset>
        ) : null}
      </div>

      {isLockedSubmitted && submitted ? (
        <div className="tf-gate__recorded" role="status">
          <div>
            <strong>{t.predictionRecordedPrefix}</strong> {submitted.summary}{" "}
            <span className="tf-muted">
              ({t.predictionConfidence.split("(")[0]?.trim()}:{" "}
              {toLocaleDigits(String(submitted.confidence), locale)}/{toLocaleDigits("5", locale)})
            </span>
            {lockedAfterObservation && lockedAfterObservationNote ? (
              <p className="tf-muted tf-gate__lock-note">{lockedAfterObservationNote}</p>
            ) : null}
          </div>
          {lockedAfterObservation ? (
            onStartNewAttempt && newAttemptLabel ? (
              <button
                ref={editBtnRef}
                type="button"
                className="tf-btn tf-btn--compact"
                onClick={onStartNewAttempt}
              >
                {newAttemptLabel}
              </button>
            ) : null
          ) : (
            <button
              ref={editBtnRef}
              type="button"
              className="tf-btn"
              onClick={() => {
                hydrateFromSubmission(submitted);
                setEditing(true);
                onEdit?.();
              }}
            >
              {t.predictionEdit}
            </button>
          )}
        </div>
      ) : (
        <>
          {mode === "choose" ? (
            <fieldset className="tf-radio-list">
              <legend className="tf-sr-only">{prompt}</legend>
              {choices.map((c) => {
                const selected = !unknown && choiceId === c.id;
                return (
                  <label
                    key={c.id}
                    className="tf-radio-item"
                    data-selected={selected ? "true" : "false"}
                  >
                    <input
                      type="radio"
                      name={`${baseId}-choice`}
                      value={c.id}
                      checked={selected}
                      onChange={() => {
                        setChoiceId(c.id);
                        setUnknown(false);
                        setError(null);
                      }}
                    />
                    <span>{c.label}</span>
                  </label>
                );
              })}
              {choicesNote ? <p className="tf-muted tf-gate__note">{choicesNote}</p> : null}
            </fieldset>
          ) : null}

          {mode === "draw" ? (
            <div className="tf-draw-pad" ref={drawPadRef}>
              <p className="tf-muted">{t.predictionDrawHelp}</p>
              <svg
                className="tf-draw-svg"
                width={drawVbW}
                height={drawVbH}
                viewBox={`0 0 ${drawVbW} ${drawVbH}`}
                role="img"
                aria-label={t.predictionDrawHelp}
                onPointerDown={handleSvgPointer}
                onPointerMove={handleSvgPointer}
                onPointerCancel={handleStrokeCancel}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = DRAW_PAD_TOP + frac * drawPlotH;
                  const val = Math.round((1 - frac) * drawMaxY);
                  return (
                    <g key={frac}>
                      <line
                        className="tf-chart-grid"
                        x1={DRAW_PAD_X}
                        x2={DRAW_PAD_X + drawPlotW}
                        y1={y}
                        y2={y}
                      />
                      <text
                        className="tf-chart-label"
                        x={DRAW_PAD_X - 6}
                        y={y + 4}
                        textAnchor="end"
                      >
                        {toLocaleDigits(String(val), locale)}
                      </text>
                    </g>
                  );
                })}
                <line
                  className="tf-chart-axis"
                  x1={DRAW_PAD_X}
                  x2={DRAW_PAD_X}
                  y1={DRAW_PAD_TOP}
                  y2={DRAW_PAD_TOP + drawPlotH}
                />
                <line
                  className="tf-chart-axis"
                  x1={DRAW_PAD_X}
                  x2={DRAW_PAD_X + drawPlotW}
                  y1={DRAW_PAD_TOP + drawPlotH}
                  y2={DRAW_PAD_TOP + drawPlotH}
                />
                {drawnSegments.map((seg) => {
                  const d = seg
                    .map(
                      (pt, idx) =>
                        `${idx === 0 ? "M" : "L"} ${toSvgX(pt.i).toFixed(1)} ${toSvgY(pt.v).toFixed(1)}`,
                    )
                    .join(" ");
                  return (
                    <path key={`draw-seg-${seg[0]?.i ?? 0}`} className="tf-line-prediction" d={d} />
                  );
                })}
                {drawnPoints.map((v, i) => {
                  const stepNum = drawSteps[i] ?? i * 5;
                  return (
                    <g key={`step-${stepNum}`}>
                      {v !== null ? (
                        <rect
                          className="tf-mark-prediction"
                          x={toSvgX(i) - 4}
                          y={toSvgY(v) - 4}
                          width={8}
                          height={8}
                          transform={`rotate(45 ${toSvgX(i).toFixed(1)} ${toSvgY(v).toFixed(1)})`}
                        />
                      ) : null}
                      <text
                        className="tf-chart-label"
                        x={toSvgX(i)}
                        y={drawVbH - 10}
                        textAnchor="middle"
                      >
                        {toLocaleDigits(String(stepNum), locale)}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="tf-draw-controls">
                {drawnPoints.map((v, i) => {
                  const stepNum = drawSteps[i] ?? i * 5;
                  const ptId = `${baseId}-pt-${stepNum}`;
                  return (
                    <label key={ptId} className="tf-draw-point-field" htmlFor={ptId}>
                      <span>
                        {locale === "bn"
                          ? `ধাপ ${toLocaleDigits(String(stepNum), locale)}`
                          : `Step ${stepNum}`}
                      </span>
                      <input
                        id={ptId}
                        type="number"
                        className="tf-input tf-input--mono"
                        min={0}
                        max={drawMaxY}
                        step={0.5}
                        placeholder="—"
                        value={v === null ? "" : String(v)}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (raw === "") {
                            updatePoint(i, null);
                            return;
                          }
                          const parsed = Number(raw);
                          if (Number.isFinite(parsed)) updatePoint(i, parsed);
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {mode === "type" ? (
            <div className="tf-draw-point-field">
              <label htmlFor={`${baseId}-type`} className="tf-param__label">
                {typeLabel ??
                  (locale === "bn" ? "আপনার অনুমিত ফলাফল বা ব্যাখ্যা লিখুন" : "Type your predicted outcome")}
              </label>
              <input
                id={`${baseId}-type`}
                type="text"
                className="tf-input"
                value={typedValue}
                placeholder={
                  typePlaceholder ??
                  (locale === "bn"
                    ? "যেমন: ক্ষতি দ্রুত বাড়বে অথবা স্থিরভাবে কমবে"
                    : "e.g. Loss drops steadily or grows above 1000")
                }
                onChange={(e) => {
                  setTypedValue(e.target.value);
                  setUnknown(false);
                  setError(null);
                }}
              />
            </div>
          ) : null}

          <label className="tf-radio-item" data-selected={unknown ? "true" : "false"}>
            <input
              type="checkbox"
              checked={unknown}
              onChange={(e) => {
                setUnknown(e.target.checked);
                setError(null);
              }}
            />
            <span>{t.predictionDontKnow}</span>
          </label>

          {error ? (
            <p className="tf-field-error" role="alert">
              <span aria-hidden="true">[×]</span> {error}
            </p>
          ) : null}

          <div className="tf-gate__footer">
            <div className="tf-gate__confidence">
              <label htmlFor={`${baseId}-conf`} className="tf-param__range-hint">
                {t.predictionConfidence}
              </label>
              <select
                id={`${baseId}-conf`}
                className="tf-select"
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {toLocaleDigits(String(n), locale)}
                  </option>
                ))}
              </select>
            </div>
            <div className="tf-gate__actions">
              <button
                type="button"
                className="tf-btn tf-btn--touch tf-btn--primary"
                onClick={handleSubmit}
              >
                {t.predictionSubmit}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
