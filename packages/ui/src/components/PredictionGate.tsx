import { useId, useState } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export type PredictionMode = "choose" | "draw" | "type";

export interface PredictionChoice {
  readonly id: string;
  readonly label: string;
}

export interface PredictionSubmission {
  readonly mode: PredictionMode;
  readonly choiceId?: string;
  readonly drawnPoints?: readonly number[];
  readonly typedValue?: string;
  readonly confidence: number;
  readonly unknown: boolean;
  readonly summary: string;
}

export interface PredictionGateProps {
  readonly locale?: Locale;
  readonly prompt: string;
  readonly allowedModes?: readonly PredictionMode[];
  readonly initialMode?: PredictionMode;
  readonly choices?: readonly PredictionChoice[];
  /** Default 5-point curve values in [0, maxDrawY] for draw mode. */
  readonly initialDrawPoints?: readonly number[];
  readonly drawMaxY?: number;
  readonly drawStepLabels?: readonly string[];
  readonly typeLabel?: string;
  readonly typePlaceholder?: string;
  readonly submitted?: PredictionSubmission | null;
  readonly onSubmit: (submission: PredictionSubmission) => void;
  readonly onEdit?: () => void;
}

const DEFAULT_DRAW_POINTS = [10, 6, 3.5, 2, 1.2];
const DEFAULT_DRAW_LABELS = ["0", "5", "10", "15", "20"];

export function PredictionGate({
  locale = "en",
  prompt,
  allowedModes = ["choose", "draw", "type"],
  initialMode,
  choices = [],
  initialDrawPoints = DEFAULT_DRAW_POINTS,
  drawMaxY = 14,
  drawStepLabels = DEFAULT_DRAW_LABELS,
  typeLabel,
  typePlaceholder,
  submitted = null,
  onSubmit,
  onEdit,
}: PredictionGateProps) {
  const t = STRINGS[locale];
  const baseId = useId();
  const [mode, setMode] = useState<PredictionMode>(initialMode ?? allowedModes[0] ?? "choose");
  const [choiceId, setChoiceId] = useState<string>("");
  const [drawnPoints, setDrawnPoints] = useState<number[]>([...initialDrawPoints]);
  const [typedValue, setTypedValue] = useState<string>("");
  const [confidence, setConfidence] = useState<number>(3);
  const [unknown, setUnknown] = useState<boolean>(false);
  const [editing, setEditing] = useState<boolean>(submitted === null);
  const [error, setError] = useState<string | null>(null);

  const isLockedSubmitted = submitted !== null && !editing;

  const updatePoint = (idx: number, rawY: number) => {
    const clamped = Math.max(0, Math.min(drawMaxY, Math.round(rawY * 10) / 10));
    setDrawnPoints((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
    setUnknown(false);
    setError(null);
  };

  const handleSvgPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.buttons !== 1 && e.type !== "pointerdown") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const idx = Math.min(drawnPoints.length - 1, Math.round(relX * (drawnPoints.length - 1)));
    const valY = (1 - relY) * drawMaxY;
    updatePoint(idx, valY);
  };

  const canSubmit =
    unknown ||
    (mode === "choose" && choiceId !== "") ||
    (mode === "draw" && drawnPoints.length > 0) ||
    (mode === "type" && typedValue.trim().length > 0);

  const handleSubmit = () => {
    if (!canSubmit) {
      setError(
        locale === "bn"
          ? "চালানোর আগে একটি অনুমান দিন অথবা 'এখনো নিশ্চিত নই' নির্বাচন করুন।"
          : "Choose, draw, or type a prediction — or select 'I don't know yet'.",
      );
      return;
    }
    setError(null);
    let summary: string;
    if (unknown) {
      summary = t.predictionDontKnow;
    } else if (mode === "choose") {
      summary = choices.find((c) => c.id === choiceId)?.label ?? choiceId;
    } else if (mode === "draw") {
      summary = drawnPoints.map((v) => toLocaleDigits(v.toFixed(1), locale)).join(" → ");
    } else {
      summary = typedValue.trim();
    }

    const basePayload: PredictionSubmission = {
      mode,
      confidence,
      unknown,
      summary,
      ...(mode === "choose" && !unknown ? { choiceId } : {}),
      ...(mode === "draw" && !unknown ? { drawnPoints: [...drawnPoints] } : {}),
      ...(mode === "type" && !unknown ? { typedValue: typedValue.trim() } : {}),
    };

    setEditing(false);
    onSubmit(basePayload);
  };

  // SVG geometry for draw canvas (400 x 160)
  const padX = 28;
  const padY = 16;
  const plotW = 344;
  const plotH = 120;
  const toSvgX = (i: number) =>
    padX + (drawnPoints.length <= 1 ? 0 : (i / (drawnPoints.length - 1)) * plotW);
  const toSvgY = (v: number) => padY + (1 - Math.max(0, Math.min(drawMaxY, v)) / drawMaxY) * plotH;
  const pathD = drawnPoints
    .map((v, i) => `${i === 0 ? "M" : "L"} ${toSvgX(i).toFixed(1)} ${toSvgY(v).toFixed(1)}`)
    .join(" ");

  return (
    <section className="tf-gate" aria-labelledby={`${baseId}-heading`}>
      <div className="tf-gate__header">
        <div>
          <span className="tf-gate__eyebrow">{t.predictionEyebrow}</span>
          <h3 className="tf-subheading" id={`${baseId}-heading`}>
            {prompt}
          </h3>
        </div>
        {allowedModes.length > 1 && !isLockedSubmitted ? (
          <fieldset className="tf-gate__modes tf-fieldset-reset">
            <legend className="tf-sr-only">Prediction input mode</legend>
            {allowedModes.map((m) => (
              <button
                key={m}
                type="button"
                className={`tf-btn ${mode === m ? "tf-btn--selected" : ""}`}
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
          </div>
          <button
            type="button"
            className="tf-btn"
            onClick={() => {
              setEditing(true);
              onEdit?.();
            }}
          >
            {t.predictionEdit}
          </button>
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
            </fieldset>
          ) : null}

          {mode === "draw" ? (
            <div className="tf-draw-pad">
              <p className="tf-muted">{t.predictionDrawHelp}</p>
              <svg
                className="tf-draw-svg"
                viewBox="0 0 400 160"
                role="img"
                aria-label={t.predictionDrawHelp}
                onPointerDown={handleSvgPointer}
                onPointerMove={handleSvgPointer}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padY + frac * plotH;
                  return (
                    <line
                      key={frac}
                      className="tf-chart-grid"
                      x1={padX}
                      x2={padX + plotW}
                      y1={y}
                      y2={y}
                    />
                  );
                })}
                <line className="tf-chart-axis" x1={padX} x2={padX} y1={padY} y2={padY + plotH} />
                <line
                  className="tf-chart-axis"
                  x1={padX}
                  x2={padX + plotW}
                  y1={padY + plotH}
                  y2={padY + plotH}
                />
                <path className="tf-line-prediction" d={pathD} />
                {drawnPoints.map((v, i) => (
                  <g key={drawStepLabels[i] ?? i}>
                    <circle className="tf-mark-prediction" cx={toSvgX(i)} cy={toSvgY(v)} r={5} />
                    <text className="tf-chart-label" x={toSvgX(i)} y={152} textAnchor="middle">
                      {toLocaleDigits(drawStepLabels[i] ?? String(i), locale)}
                    </text>
                  </g>
                ))}
              </svg>
              <div className="tf-draw-controls">
                {drawnPoints.map((v, i) => {
                  const ptId = `${baseId}-pt-${i}`;
                  const stepLbl = drawStepLabels[i] ?? String(i);
                  return (
                    <label key={ptId} className="tf-draw-point-field" htmlFor={ptId}>
                      <span>
                        {locale === "bn"
                          ? `ধাপ ${toLocaleDigits(stepLbl, locale)}`
                          : `Step ${stepLbl}`}
                      </span>
                      <input
                        id={ptId}
                        type="number"
                        className="tf-input tf-input--mono"
                        min={0}
                        max={drawMaxY}
                        step={0.5}
                        value={v}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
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
                  (locale === "bn"
                    ? "আপনার অনুমিত মান বা ব্যাখ্যা লিখুন"
                    : "Type your predicted value or outcome")}
              </label>
              <input
                id={`${baseId}-type`}
                type="text"
                className="tf-input"
                value={typedValue}
                placeholder={
                  typePlaceholder ??
                  (locale === "bn"
                    ? "যেমন: ধাপ ২০-এ ক্ষতি ১-এর নিচে নামবে"
                    : "e.g. Loss drops below 1.0 by step 20")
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
