import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface FormulaTermItem {
  readonly id: string;
  readonly symbol: string;
  readonly meaning: string;
}

export interface LinkedTermController {
  readonly activeTermId: string | null;
  readonly pinnedTermId: string | null;
  readonly onHover: (termId: string | null) => void;
  readonly onTogglePin: (termId: string) => void;
  readonly onClear: () => void;
}

/**
 * Coordinates hover/focus preview separately from deliberate click/Enter pinning (F14):
 * - Focus or hover previews a term without overriding a pinned highlight.
 * - Pressing Enter or clicking pins the term (never immediately turning off a focus preview).
 * - Clicking the pinned term again or pressing Escape clears the highlight.
 */
export function useLinkedTerm(): LinkedTermController {
  const [previewTermId, setPreviewTermId] = useState<string | null>(null);
  const [pinnedTermId, setPinnedTermId] = useState<string | null>(null);

  const onHover = useCallback((termId: string | null) => {
    setPreviewTermId(termId);
  }, []);

  const onTogglePin = useCallback((termId: string) => {
    setPinnedTermId((prev) => (prev === termId ? null : termId));
  }, []);

  const onClear = useCallback(() => {
    setPinnedTermId(null);
    setPreviewTermId(null);
  }, []);

  return {
    activeTermId: pinnedTermId ?? previewTermId,
    pinnedTermId,
    onHover,
    onTogglePin,
    onClear,
  };
}

export interface MathFormulaProps {
  /** Native MathML children (<mrow>, <msub>, <mfrac>, <mtable>, etc.). */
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
  readonly pinnedTermId?: string | null;
  readonly onTermHover?: (termId: string | null) => void;
  readonly onTermPin?: (termId: string) => void;
  readonly onTermClear?: () => void;
  /** When true, hides raw LaTeX source behind an explicit toggle while keeping Copy LaTeX 1-click accessible. */
  readonly collapseLatex?: boolean;
}

export interface LinkedMathTermProps {
  readonly termId: string;
  readonly activeTermId?: string | null;
  readonly onTermHover?: (termId: string | null) => void;
  readonly onTermPin?: (termId: string) => void;
  readonly children: ReactNode;
}

/** Visual MathML term synchronized with hover, click-pin, keyboard buttons, code tokens, and chart marks. */
export function LinkedMathTerm({
  termId,
  activeTermId,
  onTermHover,
  onTermPin,
  children,
}: LinkedMathTermProps) {
  const highlighted = activeTermId === termId;
  const rowRef = useRef<MathMLElement>(null);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const handleEnter = () => onTermHover?.(termId);
    const handleLeave = () => onTermHover?.(null);
    const handleClick = () => onTermPin?.(termId);
    el.addEventListener("mouseenter", handleEnter);
    el.addEventListener("mouseleave", handleLeave);
    el.addEventListener("click", handleClick);
    return () => {
      el.removeEventListener("mouseenter", handleEnter);
      el.removeEventListener("mouseleave", handleLeave);
      el.removeEventListener("click", handleClick);
    };
  }, [termId, onTermHover, onTermPin]);

  return (
    <mrow
      ref={rowRef}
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
  pinnedTermId = null,
  onTermHover,
  onTermPin,
  onTermClear,
  collapseLatex = false,
}: MathFormulaProps) {
  const t = STRINGS[locale];
  const [copied, setCopied] = useState(false);
  const [showRawLatex, setShowRawLatex] = useState(!collapseLatex);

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
      <div
        className="tf-math__scroll"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: horizontal scroll region must be keyboard focusable per WCAG 2.1.1 (C7)
        tabIndex={0}
      >
        <div className="tf-math__expr" aria-hidden="true">
          <math display="block" xmlns="http://www.w3.org/1998/Math/MathML">
            {children}
          </math>
        </div>
        <span className="tf-sr-only">{spokenText}</span>
      </div>
      {linkedTerms.length > 0 && onTermHover ? (
        <div className="tf-gate__modes">
          {linkedTerms.map((term) => {
            const highlighted = activeTermId === term.id;
            const pinned = pinnedTermId === term.id;
            return (
              <button
                key={term.id}
                type="button"
                className="tf-term-link tf-mono"
                data-term-id={term.id}
                data-highlighted={highlighted ? "true" : "false"}
                aria-pressed={pinned}
                onMouseEnter={() => onTermHover(term.id)}
                onMouseLeave={() => onTermHover(null)}
                onFocus={() => onTermHover(term.id)}
                onBlur={() => onTermHover(null)}
                onClick={() => (onTermPin ? onTermPin(term.id) : onTermHover(term.id))}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onTermClear?.();
                }}
              >
                {term.symbol}: {term.meaning}
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="tf-math__footer">
        {showRawLatex ? <span className="tf-muted tf-mono tf-math__latex">{latex}</span> : null}
        <div className="tf-math__footer-actions">
          {collapseLatex ? (
            <button
              type="button"
              className="tf-btn tf-btn--compact"
              aria-expanded={showRawLatex}
              onClick={() => setShowRawLatex((v) => !v)}
            >
              {showRawLatex
                ? locale === "bn"
                  ? "LaTeX লুকান"
                  : "Hide LaTeX"
                : locale === "bn"
                  ? "LaTeX দেখুন"
                  : "Show LaTeX"}
            </button>
          ) : null}
          <button type="button" className="tf-btn tf-btn--compact" onClick={handleCopy}>
            {copied ? t.copied : t.copyLatex}
          </button>
        </div>
      </div>
    </section>
  );
}
