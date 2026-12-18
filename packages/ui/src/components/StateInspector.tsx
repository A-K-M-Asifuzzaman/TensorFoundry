import { useState } from "react";
import { formatNumber, type Locale } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export interface StateEntry {
  readonly key: string;
  readonly label: string;
  readonly value: number | string | null | undefined;
  readonly previous?: number | string | null | undefined;
  readonly unit?: string;
}

export interface StateInspectorProps {
  readonly title: string;
  readonly entries: readonly StateEntry[];
  readonly locale?: Locale;
}

function formatEntryValue(v: number | string | null | undefined, locale: Locale): string {
  if (typeof v === "number" || v === null || v === undefined) {
    return formatNumber(v, { digits: 4, locale });
  }
  return v;
}

export function StateInspector({ title, entries, locale = "en" }: StateInspectorProps) {
  const t = STRINGS[locale];
  const [mode, setMode] = useState<"table" | "tree">("table");
  const [copied, setCopied] = useState(false);
  const hasPrevious = entries.some((e) => e.previous !== undefined);

  const handleCopy = async () => {
    const obj = Object.fromEntries(entries.map((e) => [e.key, e.value ?? null]));
    try {
      await navigator.clipboard.writeText(JSON.stringify(obj, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="tf-inspector" aria-label={title}>
      <div className="tf-inspector__header">
        <h3 className="tf-subheading">{title}</h3>
        <div className="tf-chart-frame__actions">
          <button
            type="button"
            className={`tf-btn ${mode === "table" ? "tf-btn--selected" : ""}`}
            aria-pressed={mode === "table"}
            onClick={() => setMode("table")}
          >
            {t.stateTable}
          </button>
          <button
            type="button"
            className={`tf-btn ${mode === "tree" ? "tf-btn--selected" : ""}`}
            aria-pressed={mode === "tree"}
            onClick={() => setMode("tree")}
          >
            {t.stateTree}
          </button>
          <button type="button" className="tf-btn" onClick={handleCopy}>
            {copied ? t.copied : t.copyJson}
          </button>
        </div>
      </div>

      {mode === "table" ? (
        <div className="tf-table-scroll">
          <table className="tf-table">
            <thead>
              <tr>
                <th scope="col">{locale === "bn" ? "চলক" : "Quantity"}</th>
                <th scope="col">{locale === "bn" ? "বর্তমান মান" : "Current"}</th>
                {hasPrevious ? <th scope="col">{locale === "bn" ? "অবস্থা" : "Status"}</th> : null}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const changed =
                  entry.previous !== undefined && !Object.is(entry.value, entry.previous);
                return (
                  <tr key={entry.key} data-changed={changed ? "true" : "false"}>
                    <td>{entry.label}</td>
                    <td className={typeof entry.value === "string" ? "" : "tf-mono"}>
                      {formatEntryValue(entry.value, locale)}
                      {entry.unit ? ` ${entry.unit}` : ""}
                    </td>
                    {hasPrevious ? (
                      <td>
                        {changed ? (
                          <span className="tf-changed-tag">{t.changed}</span>
                        ) : (
                          <span className="tf-muted">—</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="tf-inspector__tree">
          {entries.map((entry) => {
            const changed = entry.previous !== undefined && !Object.is(entry.value, entry.previous);
            return (
              <li
                key={entry.key}
                className="tf-inspector__tree-item"
                data-changed={changed ? "true" : "false"}
              >
                <span>
                  {entry.key} <span className="tf-muted">({entry.label})</span>
                </span>
                <span>
                  {formatEntryValue(entry.value, locale)}
                  {entry.unit ? ` ${entry.unit}` : ""}
                  {changed ? <span className="tf-changed-tag"> · {t.changed}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
