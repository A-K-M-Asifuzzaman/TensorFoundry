import { useState } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface HintLadderProps {
  readonly title: string;
  readonly hints: readonly string[];
  readonly fullSolution: string;
  readonly locale?: Locale;
  readonly initialRevealed?: number;
}

export function HintLadder({
  title,
  hints,
  fullSolution,
  locale = "en",
  initialRevealed = 0,
}: HintLadderProps) {
  const t = STRINGS[locale];
  const [revealed, setRevealed] = useState(Math.max(0, Math.min(hints.length, initialRevealed)));
  const [showSolution, setShowSolution] = useState(false);

  return (
    <section className="tf-hints" aria-label={title}>
      <div className="tf-hints__header">
        <h3 className="tf-subheading">{title}</h3>
        <span className="tf-muted tf-tabular">
          {toLocaleDigits(t.hintLevel(revealed, hints.length), locale)}
        </span>
      </div>

      {revealed > 0 || showSolution ? (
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
          {showSolution ? (
            <li className="tf-hints__item tf-hints__item--solution">
              <strong>{t.solutionLabel}: </strong>
              {fullSolution}
            </li>
          ) : null}
        </ol>
      ) : null}

      <div className="tf-hints__actions">
        <button
          type="button"
          className="tf-btn"
          disabled={revealed >= hints.length}
          onClick={() => setRevealed((r) => Math.min(hints.length, r + 1))}
        >
          {t.showNextHint}
        </button>
        <button
          type="button"
          className="tf-btn"
          disabled={showSolution}
          onClick={() => {
            setRevealed(hints.length);
            setShowSolution(true);
          }}
        >
          {t.showFullSolution}
        </button>
        {revealed > 0 || showSolution ? (
          <button
            type="button"
            className="tf-btn"
            onClick={() => {
              setRevealed(0);
              setShowSolution(false);
            }}
          >
            {t.hideHints}
          </button>
        ) : null}
      </div>
    </section>
  );
}
