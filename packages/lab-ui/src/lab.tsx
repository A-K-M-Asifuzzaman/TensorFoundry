import {
  BEHAVIOURS,
  type Behaviour,
  ConfigError,
  type GradientDescentConfig,
  gradientDescent,
  type Kernel,
  RANGES,
  SURFACES,
} from "@tensorfoundry/kernels";
import {
  can,
  confirms,
  EMPTY_GATE,
  type ExperimentRecord,
  explore,
  finishRun,
  type Gate,
  hypothesis,
  type Imported,
  isBusy,
  MAX_RECORD_BYTES,
  modeOf,
  needsPrediction,
  predict,
  predictionFor,
  RecordError,
  readRecord,
  sameBits,
  writeRecord,
} from "@tensorfoundry/runtime";
import type { SessionView, WorkerLike } from "@tensorfoundry/runtime/client";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { LossChart, PathChart } from "./charts";
import { LossFormula, UpdateFormula } from "./formulas";
import { ENGLISH, type LabText } from "./text";
import { useSession } from "./use-session";

const KERNEL = gradientDescent as unknown as Kernel;

type Form = Record<keyof GradientDescentConfig | "seed", string>;
const NUMBERS = {
  x0: RANGES.start,
  y0: RANGES.start,
  lr: RANGES.lr,
  steps: RANGES.steps,
  seed: [0, 4294967295],
} as const;
type NumberField = keyof typeof NUMBERS;

export const DEFAULTS: Form = {
  surface: "quadratic",
  x0: "5",
  y0: "1",
  lr: "0.07",
  steps: "20",
  seed: "42",
};

/** The experiment that the form describes, or the names of the fields that are wrong. */
function read(form: Form): { config: GradientDescentConfig; seed: number } | NumberField[] {
  const values = Object.fromEntries(
    Object.keys(NUMBERS).map((k) => {
      const text = form[k as NumberField].trim();
      return [k, text === "" ? Number.NaN : Number(text)];
    }),
  ) as Record<NumberField, number>;
  const wrong = (Object.keys(NUMBERS) as NumberField[]).filter((k) => {
    const [min, max] = NUMBERS[k];
    const whole = k === "steps" || k === "seed";
    return !(values[k] >= min && values[k] <= max) || (whole && !Number.isInteger(values[k]));
  });
  if (wrong.length) return wrong;
  const { seed, ...numbers } = values;
  try {
    return { config: gradientDescent.parseConfig({ surface: form.surface, ...numbers }), seed };
  } catch (e) {
    if (e instanceof ConfigError) return [e.field as NumberField];
    throw e;
  }
}

/** Steps and seed do not belong to the hypothesis (document 07). */
const keyOf = ({ surface, x0, y0, lr }: GradientDescentConfig) =>
  hypothesis({ surface, x0, y0, lr });

function engine(): ExperimentRecord["environment"]["userAgentFamily"] {
  const agent = navigator.userAgent;
  if (/Firefox\//.test(agent)) return "firefox";
  if (/Chrom(e|ium)\//.test(agent)) return "chromium";
  return /AppleWebKit\//.test(agent) ? "webkit" : "other";
}

export const format = (value: number | string | null | undefined, text: LabText): string => {
  if (typeof value === "string") return value;
  if (value === null || value === undefined || Number.isNaN(value)) return text.undefined;
  return value === 0 || (Math.abs(value) >= 1e-4 && Math.abs(value) < 1e7)
    ? String(Number(value.toFixed(6)))
    : value.toExponential(4);
};

/** A text by a name that may come from a file. Inherited names such as "constructor" have none. */
const own = (texts: Readonly<Record<string, string>>, name: string): string | undefined =>
  Object.hasOwn(texts, name) ? texts[name] : undefined;

export type LabProps = {
  createWorker: () => WorkerLike;
  text?: LabText;
  /** Settings to start with. Others come from DEFAULTS. */
  initial?: Partial<Form>;
  /** Predictions, if the page keeps them for several laboratories. */
  gate?: Gate;
  onGate?: (change: (gate: Gate) => Gate) => void;
};

export function GradientDescentLab({
  createWorker,
  text = ENGLISH,
  initial,
  gate: outerGate,
  onGate,
}: LabProps) {
  const id = useId();
  const [session, view] = useSession(createWorker);
  const [form, setForm] = useState<Form>({ ...DEFAULTS, ...initial });
  const [ownGate, setOwnGate] = useState<Gate>(EMPTY_GATE);
  const gate = outerGate ?? ownGate;
  const changeGate = onGate ?? setOwnGate;
  // `after` is the run that was on the screen then. Only a later one can verify the file.
  const [imported, setImported] = useState<{ found: Imported; after: number } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const parsed = useMemo(() => read(form), [form]);
  const wrong = Array.isArray(parsed) ? parsed : [];
  const wanted = Array.isArray(parsed) ? null : parsed;

  // A valid change of the settings starts a new experiment at step 0. Nothing runs by itself.
  useEffect(() => {
    if (session && wanted) session.init(KERNEL, wanted.config, wanted.seed);
  }, [session, wanted]);

  // The result on the screen belongs to the settings on the screen, or it is not shown as such.
  const current =
    wanted !== null &&
    view.config !== null &&
    view.seed === wanted.seed &&
    sameBits(view.config, wanted.config);
  const key = wanted ? keyOf(wanted.config) : null;
  const locked = key === null || needsPrediction(gate, key);
  const ended = ["completed", "limited", "failed"].includes(view.status);
  useEffect(() => {
    if (ended && current && key !== null) changeGate((g) => finishRun(g, key));
  }, [ended, current, key, changeGate]);

  const enabled = (command: Parameters<typeof can>[1]) => current && can(view.status, command);

  async function importFile(file: File) {
    setImported(null);
    setImportError(null);
    try {
      if (file.size > MAX_RECORD_BYTES) throw new RecordError("file", "is larger than 1 MB");
      const found = readRecord(await file.text(), [KERNEL]);
      setImported({ found, after: session?.view.run ?? 0 });
      if (!found.kernel) return;
      const { config, seed, prediction } = found.record;
      const next = { ...config, seed } as unknown as GradientDescentConfig & { seed: number };
      setForm({
        surface: next.surface,
        x0: String(next.x0),
        y0: String(next.y0),
        lr: String(next.lr),
        steps: String(next.steps),
        seed: String(seed),
      });
      if (prediction) changeGate((g) => predict(g, keyOf(next), prediction));
    } catch (e) {
      setImportError(e instanceof RecordError ? e.field : "file");
    }
  }

  function exportFile() {
    const { config, seed, status, furthest, summary } = view;
    if (!config || !summary || key === null) return;
    const end = status === "stopped" || status === "limited" || status === "failed";
    const record = writeRecord({
      schema: "tf-experiment/1",
      lab: KERNEL.id,
      kernelVersion: KERNEL.version,
      seed,
      config: config as ExperimentRecord["config"],
      dataset: { kind: "none", id: "none" },
      prediction: predictionFor(gate, key),
      mode: modeOf(gate, key),
      result: {
        label: "computed",
        end: end ? status : "completed",
        steps: furthest,
        summary,
      },
      environment: { userAgentFamily: engine() },
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([record], { type: "application/json" }));
    link.download = "tensorfoundry-experiment.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  const atEnd = (ended || view.status === "stopped") && view.step === view.furthest;
  const surface = wanted?.config.surface ?? "quadratic";
  return (
    <article aria-labelledby={`${id}title`}>
      <h2 id={`${id}title`}>{text.title}</h2>
      <section aria-labelledby={`${id}rule`}>
        <h3 id={`${id}rule`}>{text.rule}</h3>
        <UpdateFormula />
        <LossFormula surface={surface} />
      </section>

      <fieldset>
        <legend>{text.settings}</legend>
        <p>
          <label htmlFor={`${id}surface`}>{text.surface}</label>{" "}
          <select
            id={`${id}surface`}
            value={form.surface}
            onChange={(e) => setForm({ ...form, surface: e.target.value })}
          >
            {SURFACES.map((s) => (
              <option key={s} value={s}>
                {text.surfaces[s]}
              </option>
            ))}
          </select>
        </p>
        {(Object.keys(NUMBERS) as NumberField[]).map((name) => {
          const [min, max] = NUMBERS[name];
          const bad = wrong.includes(name);
          return (
            <p key={name}>
              <label htmlFor={`${id}${name}`}>{text[name]}</label>{" "}
              <input
                id={`${id}${name}`}
                type="number"
                min={min}
                max={max}
                step={name === "lr" ? 0.001 : name === "steps" || name === "seed" ? 1 : "any"}
                required
                value={form[name]}
                aria-invalid={bad}
                aria-describedby={`${id}${name}-hint`}
                onChange={(e) => setForm({ ...form, [name]: e.target.value })}
              />{" "}
              <span id={`${id}${name}-hint`}>
                {bad ? text.invalid(min, max) : text.range(min, max)}
              </span>
            </p>
          );
        })}
      </fieldset>

      <PredictionForm
        key={key ?? "invalid"}
        id={id}
        text={text}
        gate={gate}
        hypothesisKey={key}
        onPredict={(value, confidence) => {
          if (key === null) return;
          changeGate((g) => predict(g, key, { kind: "choice", value, confidence }));
        }}
        onExplore={(on) => changeGate((g) => explore(g, on))}
      />

      <fieldset>
        <legend>{text.controls}</legend>
        {locked && <p id={`${id}locked`}>{text.predictFirst}</p>}
        <p>
          <Button
            disabled={!enabled("run") || locked}
            describedBy={locked ? `${id}locked` : undefined}
            onClick={() => session?.run()}
          >
            {view.furthest > 0 && current ? text.resume : text.run}
          </Button>{" "}
          <Button disabled={!enabled("pause")} onClick={() => session?.pause()}>
            {text.pause}
          </Button>{" "}
          <Button
            disabled={!enabled("step") || locked}
            describedBy={locked ? `${id}locked` : undefined}
            onClick={() => session?.step()}
          >
            {text.step}
          </Button>{" "}
          <Button disabled={!enabled("cancel")} onClick={() => session?.cancel()}>
            {text.cancel}
          </Button>{" "}
          <Button disabled={!enabled("reset")} onClick={() => session?.reset()}>
            {text.reset}
          </Button>
        </p>
        <p>
          <label htmlFor={`${id}seek`}>{text.seek}</label>{" "}
          <input
            id={`${id}seek`}
            type="range"
            min={0}
            max={view.furthest}
            value={view.step}
            disabled={!enabled("seek") || view.furthest === 0}
            onChange={(e) => session?.seek(e.target.valueAsNumber)}
          />{" "}
          {text.atStep(view.step, view.furthest)}
        </p>
      </fieldset>

      {current && <Result view={view} text={text} id={id} gate={gate} hypothesisKey={key} />}

      <fieldset>
        <legend>{text.files}</legend>
        <p>
          <Button disabled={!current || !atEnd} onClick={exportFile}>
            {text.exportFile}
          </Button>
        </p>
        <p>
          <label htmlFor={`${id}import`}>{text.importFile}</label>{" "}
          <input
            id={`${id}import`}
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // so that the same file can be chosen again
              if (file) void importFile(file);
            }}
          />
        </p>
        {importError !== null && <p role="alert">{text.importFailed(importError)}</p>}
        {imported && (
          <ImportedResult
            {...imported}
            view={view}
            text={text}
            hide={imported.found.kernel !== null && locked}
          />
        )}
      </fieldset>
    </article>
  );
}

/** Disabled buttons stay reachable with the keyboard, so that their reason can be read. */
function Button(props: {
  disabled: boolean;
  describedBy?: string | undefined;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-disabled={props.disabled}
      aria-describedby={props.describedBy}
      style={{ opacity: props.disabled ? 0.5 : 1 }}
      onClick={() => {
        if (!props.disabled) props.onClick();
      }}
    >
      {props.children}
    </button>
  );
}

function PredictionForm(props: {
  id: string;
  text: LabText;
  gate: Gate;
  hypothesisKey: string | null;
  onPredict: (value: Behaviour, confidence: number) => void;
  onExplore: (on: boolean) => void;
}) {
  const { id, text, gate, hypothesisKey: key } = props;
  const [choice, setChoice] = useState<Behaviour | null>(null);
  const [confidence, setConfidence] = useState(3);
  const recorded = key === null ? null : predictionFor(gate, key);
  return (
    <fieldset>
      <legend>{text.prediction}</legend>
      {recorded ? (
        <p>
          {text.recorded(
            own(text.behaviours, recorded.value) ?? recorded.value,
            recorded.confidence,
          )}
        </p>
      ) : (
        <>
          <p id={`${id}ask`}>{text.ask}</p>
          <div role="radiogroup" aria-labelledby={`${id}ask`}>
            {BEHAVIOURS.map((b) => (
              <label key={b} style={{ display: "block" }}>
                <input
                  type="radio"
                  name={`${id}choice`}
                  checked={choice === b}
                  onChange={() => setChoice(b)}
                />{" "}
                {text.behaviours[b]}
              </label>
            ))}
          </div>
          <p>
            <label htmlFor={`${id}confidence`}>{text.confidence}</label>{" "}
            <select
              id={`${id}confidence`}
              value={confidence}
              onChange={(e) => setConfidence(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>{" "}
            <Button
              disabled={choice === null || key === null}
              onClick={() => choice && props.onPredict(choice, confidence)}
            >
              {text.record}
            </Button>
          </p>
        </>
      )}
      <p>
        <label>
          <input
            type="checkbox"
            checked={gate.exploring}
            disabled={!gate.cycleDone}
            onChange={(e) => props.onExplore(e.target.checked)}
          />{" "}
          {text.explore}
        </label>{" "}
        {!gate.cycleDone && text.exploreLocked}
      </p>
      {gate.exploring && <p>{text.exploring}</p>}
    </fieldset>
  );
}

function Result(props: {
  view: SessionView;
  text: LabText;
  id: string;
  gate: Gate;
  hypothesisKey: string | null;
}) {
  const { view, text, id, gate, hypothesisKey } = props;
  const { columns, rows, step, furthest, summary, status, error, kernel } = view;
  const busy = isBusy(status);
  const width = columns.length;
  const at = (s: number, name: string) => rows[s * width + columns.indexOf(name)] ?? Number.NaN;
  // Rows arrive with every message, so this is done again for each drawn frame and not more often.
  const steps = Array.from({ length: width ? furthest + 1 : 0 }, (_, s) => s);
  const path = steps.map((s) => ({ step: s, x: at(s, "x"), y: at(s, "y") }));
  const loss = steps.map((s) => ({ step: s, x: s, y: at(s, "loss") }));

  const behaviour = summary?.behaviour as Behaviour | undefined;
  const near = typeof summary?.near === "string" ? text.near[summary.near] : undefined;
  const hidden = summary?.hidden ? text.hidden : undefined;
  const finished =
    step === furthest && (status === "completed" || status === "failed") && behaviour;
  const guess = hypothesisKey === null ? null : predictionFor(gate, hypothesisKey);
  const sentence =
    busy || !summary || !behaviour
      ? ""
      : step === 0 // Nothing about the behaviour: it could give away the answer to the prediction.
        ? text.start(format(summary.loss, text), format(summary.gradient, text))
        : text.summary(
            step,
            format(summary.firstLoss, text),
            format(summary.loss, text),
            format(summary.gradient, text),
            text.behaviours[behaviour],
          );
  return (
    <section aria-labelledby={`${id}result`}>
      <h3 id={`${id}result`}>{text.result}</h3>
      <p>
        {text.status[status]}. {kernel && text.computed(kernel.id, kernel.version)}
      </p>
      {error && (
        <p role="alert">
          {text.errors[error.code] ?? text.otherError}
          {error.step !== undefined && ` (${text.step}: ${error.step})`}
        </p>
      )}
      {/* Only a run at rest is announced, so a screen reader is not flooded while it computes. */}
      <p aria-live="polite">
        {sentence} {finished && hidden} {finished && near}{" "}
        {finished && guess && !gate.exploring && text.compare(guess.value === behaviour)}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <figure>
          <figcaption>{text.path}</figcaption>
          <PathChart points={path} step={step} label={sentence || text.path} text={text} />
        </figure>
        <figure>
          <figcaption>{text.loss}</figcaption>
          <LossChart points={loss} step={step} label={sentence || text.loss} />
        </figure>
      </div>
      <dl>
        {columns.map((name) => (
          <div key={name}>
            <dt style={{ display: "inline" }}>{text.metrics[name] ?? name}: </dt>
            <dd style={{ display: "inline", margin: 0 }}>{format(at(step, name), text)}</dd>
          </div>
        ))}
      </dl>
      {!busy && (
        <details>
          <summary>{text.table}</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">{text.steps}</th>
                {columns.map((name) => (
                  <th key={name} scope="col">
                    {text.metrics[name] ?? name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {steps.map((s) => (
                <tr key={s} aria-current={s === step ? "step" : undefined}>
                  <th scope="row">{s}</th>
                  {columns.map((name) => (
                    <td key={name}>{format(at(s, name), text)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

function ImportedResult(props: {
  found: Imported;
  after: number;
  view: SessionView;
  text: LabText;
  /** The values would answer a prediction that the learner has not made yet. */
  hide: boolean;
}) {
  const { text, view } = props;
  const { record, reason } = props.found;
  const { summary, steps } = record.result;
  const same =
    reason === null &&
    view.run > props.after &&
    !isBusy(view.status) &&
    view.summary !== null &&
    view.config !== null &&
    view.step === steps &&
    view.furthest > 0 &&
    view.seed === record.seed &&
    sameBits(view.config, record.config);
  return (
    <>
      {reason !== null && <p role="alert">{text.readOnly(reason)}</p>}
      <p aria-live="polite">
        {same && view.summary
          ? confirms(summary, view.summary)
            ? text.confirmed
            : text.notConfirmed
          : text.imported}
      </p>
      {props.hide ? (
        <p>{text.importedHidden}</p>
      ) : (
        <ul>
          {Object.entries(summary).map(([name, value]) => (
            <li key={name}>
              {own(text.metrics, name) ?? name}: {format(value, text)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
