import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface HintLadderProps {
  readonly title: string;
  readonly hints: readonly string[];
  readonly fullSolution: string;
  readonly locale?: Locale;
  readonly initialRevealed?: number;
  /** Prevents answer leakage before the learner runs their first predicted experiment (F04). */
  readonly allowSolution?: boolean;
  readonly solutionLockedReason?: string;
}

export function HintLadder({
  title,
  hints,
  fullSolution,
  locale = "en",
  initialRevealed = 0,
  allowSolution = true,
  solutionLockedReason,
}: HintLadderProps) {
  const t = STRINGS[locale];
  const [revealed, setRevealed] = useState(Math.max(0, Math.min(hints.length, initialRevealed)));
  const [showSolution, setShowSolution] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const solutionBtnRef = useRef<HTMLButtonElement>(null);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const lastActionRef = useRef<"next" | "solution" | "hide" | null>(null);

  // C4: Keep keyboard focus synchronously on an enabled control when Show next hint /
  // Show full solution disables or when Hide hints unmounts itself.
  useIsomorphicLayoutEffect(() => {
    const action = lastActionRef.current;
    lastActionRef.current = null;
    if (action === null) return;

    const active = document.activeElement;
    const isLostToBody = active === null || active === document.body;
    const isDisabledInside =
      active instanceof HTMLButtonElement &&
      Boolean(sectionRef.current?.contains(active)) &&
      active.disabled;

    if (!isLostToBody && !isDisabledInside) return;

    const order: Array<HTMLButtonElement | null> =
      action === "hide" || (revealed === 0 && !showSolution)
        ? [nextBtnRef.current, allowSolution ? solutionBtnRef.current : null]
        : action === "solution" || showSolution
          ? [resetBtnRef.current, nextBtnRef.current]
          : [
              allowSolution ? solutionBtnRef.current : null,
              resetBtnRef.current,
              nextBtnRef.current,
            ];

    for (const btn of order) {
      if (btn && !btn.disabled) {
        btn.focus();
        break;
      }
    }
  }, [revealed, showSolution, allowSolution]);

  return (
    <section ref={sectionRef} className="tf-hints" aria-label={title}>
      <div className="tf-hints__header">
        <h3 className="tf-subheading">{title}</h3>
        <span className="tf-muted tf-tabular">
          {toLocaleDigits(t.hintLevel(revealed, hints.length), locale)}
        </span>
      </div>

      {revealed > 0 || (allowSolution && showSolution) ? (
        <ol className="tf-hints__list">
          {hints.slice(0, revealed).map((hint, idx) => (
            <li key={hint} className="tf-hints__item">
              <strong>
                {locale === "bn"
                  ? `স্তর ${toLocaleDigits(String(idx + 1), locale)}:`
                  : `Level ${idx + 1}:`}{" "}
              </strong>
              {hint}
            </li>
          ))}
          {allowSolution && showSolution ? (
            <li className="tf-hints__item tf-hints__item--solution">
              <strong>{t.solutionLabel}: </strong>
              {fullSolution}
            </li>
          ) : null}
        </ol>
      ) : null}

      <div className="tf-hints__actions">
        <button
          ref={nextBtnRef}
          type="button"
          className="tf-btn tf-btn--compact"
          disabled={revealed >= hints.length}
          onClick={() => {
            lastActionRef.current = "next";
            setRevealed((r) => Math.min(hints.length, r + 1));
          }}
        >
          {t.showNextHint}
        </button>
        {allowSolution ? (
          <button
            ref={solutionBtnRef}
            type="button"
            className="tf-btn tf-btn--compact"
            disabled={showSolution}
            onClick={() => {
              lastActionRef.current = "solution";
              setRevealed(hints.length);
              setShowSolution(true);
            }}
          >
            {t.showFullSolution}
          </button>
        ) : null}
        {revealed > 0 || showSolution ? (
          <button
            ref={resetBtnRef}
            type="button"
            className="tf-btn tf-btn--compact"
            onClick={() => {
              lastActionRef.current = "hide";
              setRevealed(0);
              setShowSolution(false);
            }}
          >
            {t.hideHints}
          </button>
        ) : null}
      </div>
      {!allowSolution && solutionLockedReason ? (
        <p className="tf-disabled-reason">{solutionLockedReason}</p>
      ) : null}
    </section>
  );
}
