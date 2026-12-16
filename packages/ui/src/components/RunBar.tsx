import { useEffect, useId, useRef } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export type RunStatus =
  "idle" | "running" | "computing-slow" | "limit-reached" | "display-limit" | "diverged";

export interface RunBarProps {
  readonly locale?: Locale;
  readonly regionLabel?: string;
  readonly step: number;
  readonly totalSteps: number;
  readonly seed?: number;
  readonly status: RunStatus;
  readonly runLabel?: string;
  readonly locked?: boolean;
  readonly lockedReason?: string;
  readonly statusSummary?: string;
  readonly onRun: () => void;
  readonly onPause: () => void;
  readonly onStep: () => void;
  readonly onBack: () => void;
  readonly onReset: () => void;
  readonly onSeedChange?: (seed: number) => void;
}

export function RunBar({
  locale = "en",
  regionLabel,
  step,
  totalSteps,
  seed,
  status,
  runLabel,
  locked = false,
  lockedReason,
  statusSummary,
  onRun,
  onPause,
  onStep,
  onBack,
  onReset,
  onSeedChange,
}: RunBarProps) {
  const t = STRINGS[locale];
  const seedId = useId();
  const lockId = useId();
  const isBusy = status === "running" || status === "computing-slow";
  const atEnd =
    step >= totalSteps ||
    status === "limit-reached" ||
    status === "display-limit" ||
    status === "diverged";

  const pauseBtnRef = useRef<HTMLButtonElement>(null);
  const runBtnRef = useRef<HTMLButtonElement>(null);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const wasBusyRef = useRef<boolean>(isBusy);

  // Preserve keyboard focus when Pause/Stop unmounts after a run finishes or stops (F08)
  useEffect(() => {
    const wasBusy = wasBusyRef.current;
    wasBusyRef.current = isBusy;
    if (wasBusy && !isBusy) {
      const active = document.activeElement;
      if (active === null || active === document.body) {
        if (atEnd) resetBtnRef.current?.focus();
        else runBtnRef.current?.focus();
      }
    }
  }, [isBusy, atEnd]);

  const stepText = toLocaleDigits(t.stepOf(step, totalSteps), locale);

  return (
    <section className="tf-runbar" aria-label={regionLabel ?? t.runControlsLabel}>
      <div className="tf-runbar__controls">
        {isBusy ? (
          <button
            ref={pauseBtnRef}
            type="button"
            className="tf-btn tf-btn--touch tf-btn--primary"
            onClick={onPause}
          >
            {status === "computing-slow" ? t.stop : t.pause}
          </button>
        ) : (
          <button
            ref={runBtnRef}
            type="button"
            className="tf-btn tf-btn--touch tf-btn--primary"
            disabled={locked || atEnd}
            aria-describedby={locked && lockedReason ? lockId : undefined}
            onClick={onRun}
          >
            {runLabel ?? t.run}
          </button>
        )}
        <button
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={locked || isBusy || atEnd}
          aria-describedby={locked && lockedReason ? lockId : undefined}
          onClick={onStep}
        >
          {t.step}
        </button>
        <button
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={isBusy || step <= 0}
          onClick={onBack}
        >
          {t.back}
        </button>
        <button
          ref={resetBtnRef}
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={isBusy || (step === 0 && status === "idle")}
          onClick={onReset}
        >
          {t.resetExperiment}
        </button>
      </div>

      <div className="tf-runbar__meta">
        {onSeedChange && seed !== undefined ? (
          <label className="tf-runbar__seed" htmlFor={seedId}>
            <span>{t.seed}</span>
            <input
              id={seedId}
              type="number"
              className="tf-input tf-input--mono tf-runbar__seed-input"
              min={0}
              max={4294967295}
              step={1}
              value={seed}
              disabled={isBusy}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                if (Number.isInteger(n) && n >= 0 && n <= 4294967295) onSeedChange(n);
              }}
            />
          </label>
        ) : null}
        <span className="tf-runbar__step" aria-live="polite">
          {stepText}
        </span>
      </div>

      {locked && lockedReason ? (
        <p className="tf-disabled-reason" id={lockId}>
          {lockedReason}
        </p>
      ) : null}

      {status === "computing-slow" ? (
        <div className="tf-runbar__status tf-runbar__status--computing" role="status">
          <span>
            {t.computingNotice} ({stepText})
          </span>
          <button type="button" className="tf-btn" onClick={onPause}>
            {t.stop}
          </button>
        </div>
      ) : null}

      {status === "limit-reached" ? (
        <div className="tf-runbar__status tf-runbar__status--limit" role="status">
          <span>{statusSummary ?? t.limitReachedNotice}</span>
        </div>
      ) : null}

      {status === "display-limit" ? (
        <div className="tf-runbar__status tf-runbar__status--limit" role="status">
          <span>
            {statusSummary ??
              (locale === "bn"
                ? `ধাপ ${toLocaleDigits(String(step), locale)}-এর পরে প্রদর্শন সীমা অতিক্রান্ত হয়েছে। ধাপ ${toLocaleDigits(String(step), locale)}-এর সসীম অবস্থা দেখানো হচ্ছে।`
                : `Stopped at the visualization display limit after step ${step}. Showing the finite state at step ${step}.`)}
          </span>
        </div>
      ) : null}

      {status === "diverged" ? (
        <div className="tf-runbar__status tf-runbar__status--diverged" role="alert">
          <span>
            {statusSummary ??
              (locale === "bn"
                ? `ধাপ ${toLocaleDigits(String(step), locale)}-এর পরে অসীম বা অবৈধ মান এসেছে; ধাপ ${toLocaleDigits(String(step), locale)}-এর শেষ সসীম অবস্থা দেখানো হচ্ছে।`
                : `Non-finite value reached after step ${step}. Showing the last finite state at step ${step}.`)}
          </span>
        </div>
      ) : null}
    </section>
  );
}
