import { Notice } from "@tensorfoundry/ui";
import { useState } from "react";
import type { LessonCopy, TransferQuestion } from "../content/gradient-descent-lesson.ts";

function Exercise({ q, copy }: { readonly q: TransferQuestion; readonly copy: LessonCopy }) {
  const [picked, setPicked] = useState("");
  const [checked, setChecked] = useState(false);
  const right = picked === q.correctId;
  const table = q.contextTable;
  return (
    <div className="tf-transfer-card">
      <fieldset className="tf-fieldset-reset">
        <legend className="tf-transfer-card__prompt">{q.prompt}</legend>
        {table ? (
          <div className="tf-transfer-table-wrap">
            <div className="tf-transfer-table-meta">
              <span className="tf-badge tf-badge--precomputed" data-provenance={table.provenance}>
                {table.provenanceLabel}
              </span>
              <span className="tf-muted">{table.provenanceSource}</span>
            </div>
            <div className="tf-table-scroll">
              <table className="tf-data-table tf-log-table">
                <thead>
                  <tr>
                    {table.headers.map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row.join("|")}>
                      {row.map((cell, i) => (
                        <td key={table.headers[i]} className="tf-num">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
        <div className="tf-radio-list">
          {q.options.map((o) => (
            <label key={o.id} className="tf-radio-item" data-selected={picked === o.id}>
              <input
                type="radio"
                name={`transfer-${q.id}`}
                value={o.id}
                checked={picked === o.id}
                onChange={() => {
                  setPicked(o.id);
                  setChecked(false);
                }}
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
        <div className="tf-action-row">
          <button
            type="button"
            className="tf-btn tf-btn--touch"
            disabled={!picked}
            onClick={() => setChecked(true)}
          >
            {copy.labels.transferCheckBtn}
          </button>
        </div>
        {checked ? (
          <Notice
            kind={right ? "success" : "warning"}
            title={right ? copy.labels.transferCorrect : copy.labels.transferIncorrect}
            message={right ? q.explanation : q.tryAgain}
          />
        ) : null}
      </fieldset>
    </div>
  );
}

export function TransferExercises({
  copy,
  unlocked,
}: {
  readonly copy: LessonCopy;
  readonly unlocked: boolean;
}) {
  return (
    <section
      className="tf-transfer-panel"
      id="stage-transfer"
      tabIndex={-1}
      aria-labelledby="l05-transfer-heading"
    >
      <h2 className="tf-subheading" id="l05-transfer-heading">
        {copy.transferHeading}
      </h2>
      <p className="tf-muted">
        {unlocked
          ? `${copy.transferIntro} ${copy.labels.exercisesNotSaved}`
          : copy.transferLockedNote}
      </p>
      {unlocked ? (
        <div className="tf-transfer-grid">
          {copy.transferQuestions.map((q) => (
            <Exercise key={q.id} q={q} copy={copy} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
