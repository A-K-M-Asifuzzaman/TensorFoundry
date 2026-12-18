import { type GradientDescentConfig, gradientDescent } from "@tensorfoundry/kernels";
import {
  type ExperimentRecord,
  type Imported,
  MAX_RECORD_BYTES,
  RECORD_SCHEMA,
  RecordError,
  readRecord,
  writeRecord,
} from "@tensorfoundry/runtime";
import { Notice } from "@tensorfoundry/ui";
import { useId, useRef, useState } from "react";
import type { LessonCopy } from "../content/gradient-descent-lesson.ts";
import {
  buildExperimentRecordFromSnapshot,
  type CompletedRunSnapshot,
  configKeyOf,
  type ImportedClaim,
} from "../lib/attempt-machine.ts";
import { localizeRuntimeError } from "../lib/explanation-engine.ts";

function detectEngine(): ExperimentRecord["environment"]["userAgentFamily"] {
  const ua = navigator.userAgent;
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrom(e|ium)\//.test(ua)) return "chromium";
  return /AppleWebKit\//.test(ua) ? "webkit" : "other";
}

function download(finished: CompletedRunSnapshot): void {
  const record = buildExperimentRecordFromSnapshot(
    finished,
    gradientDescent.id,
    gradientDescent.version,
    RECORD_SCHEMA,
    detectEngine(),
  );
  const url = URL.createObjectURL(new Blob([writeRecord(record)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `tensorfoundry-pl-04-${finished.config.surface}-eta${finished.config.lr}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface RecordPanelProps {
  readonly copy: LessonCopy;
  /** The finished run on the screen, if there is one. */
  readonly finished: CompletedRunSnapshot | null;
  readonly describe: (config: GradientDescentConfig) => string;
  readonly onStart: (config: GradientDescentConfig, seed: number, claim: ImportedClaim) => void;
}

/**
 * Export and import. Reading a file only shows what it is: it changes nothing about the attempt and
 * shows neither the result nor the prediction in it. Its settings are used only if the learner asks
 * for that, and then in a new attempt that needs a prediction of its own.
 */
export function RecordPanel({ copy, finished, describe, onStart }: RecordPanelProps) {
  const t = copy.labels;
  const id = useId();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [read, setRead] = useState<Imported | null>(null);
  const [started, setStarted] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const open = (source: string) => {
    setStarted(false);
    setRead(null);
    setError(null);
    if (!source.trim()) return;
    try {
      setRead(readRecord(source, [gradientDescent]));
      setText(""); // the text shows the result, so it does not stay on the page
    } catch (e) {
      const message = e instanceof RecordError ? e.message : "cannot be read";
      setError(localizeRuntimeError(message, copy.locale));
    }
  };

  const start = ({ record }: Imported) => {
    const config = record.config as unknown as GradientDescentConfig;
    const { steps, end, summary } = record.result;
    const configKey = configKeyOf(config, record.seed);
    onStart(config, record.seed, { configKey, steps, end, summary, dataset: record.dataset.id });
    setRead(null);
    setStarted(true);
    heading.current?.focus();
  };

  return (
    <section className="tf-record-panel" aria-labelledby={`${id}-heading`}>
      <div className="tf-record-panel__head">
        <h2 className="tf-subheading" id={`${id}-heading`} ref={heading} tabIndex={-1}>
          {t.recordSectionTitle}
        </h2>
        <button
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={!finished}
          onClick={() => finished && download(finished)}
        >
          {t.exportJsonBtn}
        </button>
      </div>
      <div className="tf-record-panel__controls">
        <label className="tf-draw-point-field" htmlFor={`${id}-file`}>
          <span>{t.importJsonLabel}</span>
          <input
            id={`${id}-file`}
            type="file"
            accept="application/json,.json"
            className="tf-input"
            onChange={async (e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              if (!file) return;
              // Reading a huge file could take all memory, so its size is checked first.
              if (file.size > MAX_RECORD_BYTES) {
                setRead(null);
                setError(localizeRuntimeError("file: is larger than 1 MB", copy.locale));
              } else open(await file.text());
              input.value = ""; // the same file can be chosen again
            }}
          />
        </label>
        <label className="tf-draw-point-field" htmlFor={`${id}-text`}>
          <span>{t.importPasteLabel}</span>
          <textarea
            id={`${id}-text`}
            className="tf-input tf-input--mono"
            rows={2}
            placeholder={t.importPastePlaceholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="tf-btn tf-btn--touch"
          disabled={!text.trim()}
          onClick={() => open(text)}
        >
          {t.importApplyBtn}
        </button>
      </div>
      {error ? <Notice kind="error" title={t.importRejectedTitle} message={error} /> : null}
      {started ? <Notice kind="info" title={t.recordTitle} message={t.recordStarted} /> : null}
      {read ? (
        <Notice
          kind="info"
          title={`${t.recordTitle}: ${read.record.lab} v${read.record.kernelVersion}`}
          message={
            read.kernel
              ? `${describe(read.record.config as unknown as GradientDescentConfig)}. ${t.recordHidden}`
              : `${localizeRuntimeError(read.reason ?? "", copy.locale)} ${t.recordOtherVersion}`
          }
        >
          <div className="tf-action-row">
            {read.kernel ? (
              <button
                type="button"
                className="tf-btn tf-btn--touch tf-btn--primary"
                onClick={() => start(read)}
              >
                {t.recordStart}
              </button>
            ) : null}
            <button type="button" className="tf-btn tf-btn--touch" onClick={() => setRead(null)}>
              {t.recordClose}
            </button>
          </div>
        </Notice>
      ) : null}
    </section>
  );
}
