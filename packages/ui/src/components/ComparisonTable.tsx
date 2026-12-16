import { useState } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface ComparisonRow {
  readonly id: string;
  readonly label: string;
  readonly runA: string;
  readonly runB: string;
}

export interface ComparisonTableProps {
  readonly title: string;
  readonly runALabel: string;
  readonly runBLabel: string;
  readonly rows: readonly ComparisonRow[];
  readonly locale?: Locale;
}

/** Shows differences first and collapses equal settings behind an accessible toggle. */
export function ComparisonTable({
  title,
  runALabel,
  runBLabel,
  rows,
  locale = "en",
}: ComparisonTableProps) {
  const t = STRINGS[locale];
  const [showEqual, setShowEqual] = useState(false);

  const different = rows.filter((r) => r.runA !== r.runB);
  const equal = rows.filter((r) => r.runA === r.runB);
  const visible = showEqual ? [...different, ...equal] : different;

  return (
    <section className="tf-compare" aria-label={title}>
      <h3 className="tf-subheading">{title}</h3>
      <div className="tf-table-scroll">
        <table className="tf-table">
          <thead>
            <tr>
              <th scope="col">{locale === "bn" ? "বৈশিষ্ট্য" : "Setting / result"}</th>
              <th scope="col">{runALabel}</th>
              <th scope="col">{runBLabel}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const isDiff = row.runA !== row.runB;
              return (
                <tr key={row.id} data-diff={isDiff ? "true" : "false"}>
                  <td>{row.label}</td>
                  <td className="tf-mono">{row.runA}</td>
                  <td className="tf-mono">{row.runB}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {equal.length > 0 ? (
        <button
          type="button"
          className="tf-btn tf-compare__toggle"
          aria-expanded={showEqual}
          onClick={() => setShowEqual((v) => !v)}
        >
          {toLocaleDigits(
            showEqual ? t.hideEqualRows(equal.length) : t.showEqualRows(equal.length),
            locale,
          )}
        </button>
      ) : null}
    </section>
  );
}
