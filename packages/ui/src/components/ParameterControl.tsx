import { useEffect, useId, useRef, useState } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface ParameterControlProps {
  readonly label: string;
  readonly value: number;
  readonly defaultValue: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit?: string;
  readonly locale?: Locale;
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  /** External invalid override (e.g., for design-system specimen state display). */
  readonly forcedInvalidMessage?: string;
  readonly onChange: (next: number) => void;
}

export function ParameterControl({
  label,
  value,
  defaultValue,
  min,
  max,
  step,
  unit,
  locale = "en",
  disabled = false,
  disabledReason,
  forcedInvalidMessage,
  onChange,
}: ParameterControlProps) {
  const t = STRINGS[locale];
  const baseId = useId();
  const sliderId = `${baseId}-slider`;
  const numberId = `${baseId}-number`;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;
  const disabledId = `${baseId}-disabled`;

  const [draft, setDraft] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const prevValueRef = useRef<number>(value);
  const numberInputRef = useRef<HTMLInputElement>(null);

  // Clear stale draft and validation error whenever the controlled value changes externally (F18).
  useEffect(() => {
    if (!Object.is(prevValueRef.current, value)) {
      prevValueRef.current = value;
      setDraft(null);
      setLocalError(null);
    }
  }, [value]);

  const errorMessage = forcedInvalidMessage ?? localError;
  const isInvalid = Boolean(errorMessage);
  const displayValue = draft ?? String(value);

  const rangeText = `${toLocaleDigits(String(min).replace("-", "−"), locale)} – ${toLocaleDigits(String(max), locale)}${unit ? ` ${unit}` : ""}`;

  const handleNumberChange = (raw: string) => {
    setDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(parsed)) {
      setLocalError(locale === "bn" ? "একটি বৈধ সংখ্যা লিখুন।" : "Enter a finite number.");
      return;
    }
    if (parsed < min || parsed > max) {
      setLocalError(
        locale === "bn"
          ? `মান অবশ্যই ${toLocaleDigits(String(min), locale)} থেকে ${toLocaleDigits(String(max), locale)}-এর মধ্যে হতে হবে।`
          : `Value must be between ${min} and ${max}.`,
      );
      return;
    }
    setLocalError(null);
    prevValueRef.current = parsed;
    onChange(parsed);
  };

  const handleSliderChange = (raw: string) => {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      setDraft(null);
      setLocalError(null);
      prevValueRef.current = parsed;
      onChange(parsed);
    }
  };

  const handleReset = () => {
    setDraft(null);
    setLocalError(null);
    prevValueRef.current = defaultValue;
    onChange(defaultValue);
    // C4: Reset parameter disables itself once value returns to default; move focus to numeric input.
    numberInputRef.current?.focus();
  };

  const describedBy = [
    hintId,
    isInvalid ? errorId : null,
    disabled && disabledReason ? disabledId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className="tf-param"
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={disabled ? "true" : "false"}
    >
      <div className="tf-param__top">
        <label className="tf-param__label" htmlFor={numberId}>
          {label}
        </label>
        <span className="tf-param__range-hint" id={hintId}>
          {rangeText}
        </span>
      </div>
      <div className="tf-param__row">
        <input
          id={sliderId}
          type="range"
          className="tf-param__slider"
          aria-label={`${label} ${t.sliderSuffix}`}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-describedby={describedBy}
          onChange={(e) => handleSliderChange(e.target.value)}
        />
        <span className="tf-param__number-wrap">
          <input
            ref={numberInputRef}
            id={numberId}
            type="number"
            className="tf-input tf-input--mono tf-param__number"
            min={min}
            max={max}
            step={step}
            value={displayValue}
            disabled={disabled}
            aria-invalid={isInvalid}
            aria-describedby={describedBy}
            onChange={(e) => handleNumberChange(e.target.value)}
            onBlur={() => {
              if (!localError) setDraft(null);
            }}
          />
          {unit ? <span className="tf-param__unit">{unit}</span> : null}
        </span>
        <button
          type="button"
          className="tf-btn"
          aria-label={`${t.resetParameter}: ${label}`}
          disabled={disabled || (value === defaultValue && !isInvalid)}
          onClick={handleReset}
        >
          {t.resetParameter}
        </button>
      </div>
      {isInvalid && errorMessage ? (
        <p className="tf-field-error" id={errorId} role="alert">
          <span aria-hidden="true">[×]</span> {errorMessage}
        </p>
      ) : null}
      {disabled && disabledReason ? (
        <p className="tf-disabled-reason" id={disabledId}>
          {disabledReason}
        </p>
      ) : null}
    </div>
  );
}
