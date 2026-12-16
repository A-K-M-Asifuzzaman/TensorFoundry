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
  readonly onTermSelect?: (termId: string | null) => void;
  readonly locale?: Locale;
}

/**
 * Read-only CSP-safe highlighted code view (no inline style attributes; resolves M01-F02).
 * Focus or hover on a linked term highlights matching equation terms and chart marks.
 */
export function CodeView({
  title,
  code,
  language,
  activeLine,
  termLinks = [],
  activeTermId = null,
  onTermSelect,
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
      <div className="tf-code__scroll">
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
                        return (
                          <button
                            key={tokKey}
                            type="button"
                            className={`tf-term-link ${cls ?? ""}`}
                            data-term-id={tid}
                            data-highlighted={highlighted ? "true" : "false"}
                            aria-pressed={highlighted}
                            onMouseEnter={() => onTermSelect?.(tid)}
                            onMouseLeave={() => onTermSelect?.(null)}
                            onFocus={() => onTermSelect?.(tid)}
                            onBlur={() => onTermSelect?.(null)}
                            onClick={() => onTermSelect?.(highlighted ? null : tid)}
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
