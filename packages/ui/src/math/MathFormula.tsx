import { type ReactNode, useState } from "react";
import type { Locale } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface FormulaTermItem {
  readonly id: string;
  readonly symbol: string;
  readonly meaning: string;
}

export interface MathFormulaProps {
  /** Native MathML children (<mrow>, <msub>, <mfrac>, etc.). */
  readonly children: ReactNode;
  /** Plain-language spoken alternative for screen readers in the active language. */
  readonly spokenText: string;
  /** Exact LaTeX source copied when the learner clicks Copy LaTeX. */
  readonly latex: string;
  readonly locale?: Locale;
  readonly label?: string;
  /** Optional keyboard-accessible linked terms synchronized with code and chart. */
  readonly linkedTerms?: readonly FormulaTermItem[];
  readonly activeTermId?: string | null;
  readonly onTermSelect?: (termId: string | null) => void;
}

export interface LinkedMathTermProps {
  readonly termId: string;
  readonly activeTermId?: string | null;
  readonly children: ReactNode;
}

/** Visual MathML term highlight synchronized with keyboard term buttons, code tokens, and chart marks. */
export function LinkedMathTerm({ termId, activeTermId, children }: LinkedMathTermProps) {
  const highlighted = activeTermId === termId;
  return (
    <mrow
      className="tf-math-term"
      data-term-id={termId}
      data-highlighted={highlighted ? "true" : "false"}
    >
      {children}
    </mrow>
  );
}

/**
 * Renders prerenderable native MathML inside its own horizontal scroll container,
 * provides an explicit spoken text alternative, keyboard-focusable linked terms, and copies LaTeX.
 */
export function MathFormula({
  children,
  spokenText,
  latex,
  locale = "en",
  label,
  linkedTerms = [],
  activeTermId = null,
  onTermSelect,
}: MathFormulaProps) {
  const t = STRINGS[locale];
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(latex);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="tf-math" aria-label={label ?? spokenText}>
      <div className="tf-math__scroll">
        <div className="tf-math__expr" aria-hidden="true">
          <math display="block" xmlns="http://www.w3.org/1998/Math/MathML">
            {children}
          </math>
        </div>
        <span className="tf-sr-only">{spokenText}</span>
      </div>
      {linkedTerms.length > 0 && onTermSelect ? (
        <div className="tf-gate__modes">
          {linkedTerms.map((term) => {
            const highlighted = activeTermId === term.id;
            return (
              <button
                key={term.id}
                type="button"
                className="tf-term-link tf-mono"
                data-term-id={term.id}
                data-highlighted={highlighted ? "true" : "false"}
                aria-pressed={highlighted}
                onMouseEnter={() => onTermSelect(term.id)}
                onMouseLeave={() => onTermSelect(null)}
                onFocus={() => onTermSelect(term.id)}
                onBlur={() => onTermSelect(null)}
                onClick={() => onTermSelect(highlighted ? null : term.id)}
              >
                {term.symbol}: {term.meaning}
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="tf-math__footer">
        <span className="tf-muted tf-mono">{latex}</span>
        <button type="button" className="tf-btn" onClick={handleCopy}>
          {copied ? t.copied : t.copyLatex}
        </button>
      </div>
    </section>
  );
}
