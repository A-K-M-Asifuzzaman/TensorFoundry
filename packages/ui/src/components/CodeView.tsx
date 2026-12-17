import { type CodeLanguage, type TermLinkRule, tokenizeCode } from "../code/highlight.ts";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface CodeViewProps {
  readonly title: string;
  readonly code: string;
  readonly language: CodeLanguage;
  readonly activeLine?: number;
  readonly termLinks?: readonly TermLinkRule[];
  readonly activeTermId?: string | null;
  readonly pinnedTermId?: string | null;
  readonly onTermHover?: (termId: string | null) => void;
  readonly onTermPin?: (termId: string) => void;
  readonly onTermClear?: () => void;
  readonly locale?: Locale;
}

/**
 * Read-only CSP-safe highlighted code view (no inline style attributes; resolves M01-F02).
 * Focus or hover previews linked terms across equation, code, and chart; click/Enter pins.
 */
export function CodeView({
  title,
  code,
  language,
  activeLine,
  termLinks = [],
  activeTermId = null,
  pinnedTermId = null,
  onTermHover,
  onTermPin,
  onTermClear,
  locale = "en",
}: CodeViewProps) {
  const t = STRINGS[locale];
  const lines = tokenizeCode(code, language, termLinks);

  return (
    <section className="tf-code" aria-label={title}>
      <div className="tf-code__header">
        <strong>{title}</strong>
        <span className="tf-muted">{t.readOnlyCode}</span>
      </div>
      <div
        className="tf-code__scroll"
        role="group"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: horizontal scroll region must be keyboard focusable per WCAG 2.1.1 (C7)
        tabIndex={0}
        aria-label={title}
      >
        <pre className="tf-code__pre">
          <code>
            {lines.map((line) => {
              const isActive = activeLine === line.lineNumber;
              return (
                <div
                  key={line.lineNumber}
                  className="tf-code__line"
                  data-active={isActive ? "true" : "false"}
                >
                  <span className="tf-code__ln" aria-hidden="true">
                    {toLocaleDigits(String(line.lineNumber), locale)}
                  </span>
                  <span className="tf-code__content">
                    {line.tokens.map((tok) => {
                      const tokKey = `${line.lineNumber}:${tok.offset}`;
                      const cls = tok.kind === "plain" ? undefined : `tf-tok-${tok.kind}`;
                      if (tok.termId) {
                        const tid = tok.termId;
                        const highlighted = activeTermId === tid;
                        const pinned = pinnedTermId === tid;
                        return (
                          <button
                            key={tokKey}
                            type="button"
                            className={`tf-term-link ${cls ?? ""}`}
                            data-term-id={tid}
                            data-highlighted={highlighted ? "true" : "false"}
                            aria-pressed={pinned}
                            onMouseEnter={() => onTermHover?.(tid)}
                            onMouseLeave={() => onTermHover?.(null)}
                            onFocus={() => onTermHover?.(tid)}
                            onBlur={() => onTermHover?.(null)}
                            onClick={() => (onTermPin ? onTermPin(tid) : onTermHover?.(tid))}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") onTermClear?.();
                            }}
                          >
                            {tok.text}
                          </button>
                        );
                      }
                      return cls ? (
                        <span key={tokKey} className={cls}>
                          {tok.text}
                        </span>
                      ) : (
                        <span key={tokKey}>{tok.text}</span>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </section>
  );
}
