import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type RunStatus =
  | "idle"
  | "running"
  | "computing-slow"
  | "limit-reached"
  | "display-limit"
  | "diverged"
  | "interrupted";

export interface RunBarProps {
  readonly locale?: Locale;
  readonly regionLabel?: string;
  readonly step: number;
  readonly totalSteps: number;
  readonly seed?: number;
  readonly status: RunStatus;
  readonly runLabel?: string;
  /** The run button starts something new, so it also works after the last step. */
  readonly runAtEnd?: boolean;
  readonly resetLabel?: string;
  readonly locked?: boolean;
  readonly lockedReason?: string;
  /** Id of a text outside the bar that gives the reason. Then the bar does not show it itself. */
  readonly lockedReasonId?: string;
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
  runAtEnd = false,
  resetLabel,
  locked = false,
  lockedReason,
  lockedReasonId,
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
  const ownLockId = useId();
  const lockId = lockedReasonId ?? ownLockId;
  const isBusy = status === "running" || status === "computing-slow";
  const atEnd =
    step >= totalSteps ||
    status === "limit-reached" ||
    status === "display-limit" ||
    status === "diverged";

  const runbarRef = useRef<HTMLElement>(null);
  const pauseBtnRef = useRef<HTMLButtonElement>(null);
  const runBtnRef = useRef<HTMLButtonElement>(null);
  const stepBtnRef = useRef<HTMLButtonElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const wasBusyRef = useRef<boolean>(isBusy);
  const pendingFocusActionRef = useRef<"run" | "pause" | "step" | "back" | "reset" | null>(null);

  // C4: Preserve keyboard focus synchronously after DOM commit across every RunBar transition
  // (run start/end, display limit, Reset experiment, Back to step 0, last Next step) — treating
  // BOTH document.body AND a newly disabled focused button inside RunBar as lost focus across
  // Chromium, Firefox, and WebKit with zero async post-paint race.
  useIsomorphicLayoutEffect(() => {
    const wasBusy = wasBusyRef.current;
    wasBusyRef.current = isBusy;
    const action = pendingFocusActionRef.current;
    pendingFocusActionRef.current = null;

    const active = document.activeElement;
    const isLostToBody = active === null || active === document.body;
    const isDisabledInRunBar =
      active instanceof HTMLButtonElement &&
      Boolean(runbarRef.current?.contains(active)) &&
      active.disabled;
    const shouldRestore =
      isDisabledInRunBar || (isLostToBody && (wasBusy !== isBusy || action !== null));

    if (!shouldRestore) return;

    const candidates: Array<HTMLButtonElement | null> = isBusy
      ? [pauseBtnRef.current]
      : atEnd || (status !== "idle" && step > 0)
        ? [resetBtnRef.current, backBtnRef.current, runBtnRef.current, stepBtnRef.current]
        : locked
          ? [backBtnRef.current, resetBtnRef.current]
          : [runBtnRef.current, stepBtnRef.current, backBtnRef.current, resetBtnRef.current];

    for (const btn of candidates) {
      if (btn && !btn.disabled) {
        btn.focus();
        break;
      }
    }
  }, [isBusy, atEnd, step, status, locked]);

  const stepText = toLocaleDigits(t.stepOf(step, totalSteps), locale);

  return (
    <section ref={runbarRef} className="tf-runbar" aria-label={regionLabel ?? t.runControlsLabel}>
      <div className="tf-runbar__controls">
        {isBusy ? (
          <button
            ref={pauseBtnRef}
            type="button"
            className="tf-btn tf-btn--touch tf-btn--primary"
            onClick={() => {
              pendingFocusActionRef.current = "pause";
              onPause();
            }}
          >
            {status === "computing-slow" ? t.stop : t.pause}
          </button>
        ) : (
          <button
            ref={runBtnRef}
            type="button"
            className={`tf-btn tf-btn--touch ${runAtEnd ? "" : "tf-btn--primary"}`}
            disabled={locked || (atEnd && !runAtEnd) || status === "interrupted"}
            aria-describedby={locked && (lockedReason || lockedReasonId) ? lockId : undefined}
            onClick={() => {
              pendingFocusActionRef.current = "run";
              onRun();
            }}
          >
            {runLabel ?? t.run}
          </button>
        )}
        <button
          ref={stepBtnRef}
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={locked || isBusy || atEnd || status === "interrupted"}
          aria-describedby={locked && (lockedReason || lockedReasonId) ? lockId : undefined}
          onClick={() => {
            pendingFocusActionRef.current = "step";
            onStep();
          }}
        >
          {t.step}
        </button>
        <button
          ref={backBtnRef}
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={isBusy || step <= 0}
          onClick={() => {
            pendingFocusActionRef.current = "back";
            onBack();
          }}
        >
          {t.back}
        </button>
        <button
          ref={resetBtnRef}
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={isBusy || (step === 0 && status === "idle")}
          onClick={() => {
            pendingFocusActionRef.current = "reset";
            onReset();
          }}
        >
          {resetLabel ?? t.resetExperiment}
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
