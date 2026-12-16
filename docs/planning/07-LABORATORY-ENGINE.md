# 07. Laboratory engine

One engine runs all laboratories. A laboratory supplies an algorithm and a description of its controls and views; the engine supplies everything else.

## Parts

| Part | Responsibility |
| --- | --- |
| Kernel | Pure TypeScript algorithm with no access to the page, clock, network or global randomness |
| Worker host | Runs the kernel off the main thread; handles run, pause, step, cancel and limits |
| Trace store | Keeps the states needed for stepping, within a memory budget |
| Views | Draw state as SVG or Canvas, and as a table |
| Lesson shell | Prediction gate, controls, explanations, export and replay |

```mermaid
sequenceDiagram
  participant L as Learner
  participant S as Lesson shell
  participant W as Worker and kernel
  L->>S: Records prediction
  S->>W: init(config, seed)
  W-->>S: state 0
  L->>S: Run or step
  S->>W: step(n)
  W-->>S: states, metrics, events
  S-->>L: Prediction overlaid with computed result
  L->>S: Explanation
```

## Kernel contract

```ts
interface Kernel<Config, State> {
  id: string;                 // "PL-04"
  version: string;            // changes when any output can change
  parseConfig(value: unknown): Config;             // a checked copy, or an error that names the field
  dataPoints?(config: Config): number;             // for the limit below
  init(config: Config, streams: Streams): State;   // streams: data, init and shuffle
  step(state: State, config: Config, streams: Streams): { state: State; events: KernelEvent[]; done: boolean };
  metrics(state: State, config: Config): Record<string, number | null>;   // null: not defined
  summary(state: State, config: Config, failed: boolean): Record<string, number | string | null>;
}
```

State is plain serializable data. Configuration is validated before `init`, in the interface and again in the worker. An event names the equation term and code line that just ran, so the three views stay synchronized from one source. P02 built this contract; the [guide to writing a kernel](../kernel-development.md) explains it.

## Stepping backwards

The engine stores a snapshot every *k* steps and recomputes forward to the requested step. *k* grows so that the snapshots and the metrics together stay under 32 MB. If even one snapshot and the metrics do not fit, the run ends with `over-limit` before the memory is taken. Individual kernels need no undo logic.

Kernel state alone is not enough for an algorithm that uses random numbers: after a seek, the generator would continue from the wrong place and the run would change. Each snapshot therefore holds everything that decides the next step.

```ts
interface Snapshot<Config, State> {
  snapshotSchema: "tf-snapshot/1";
  kernel: { id: string; version: string };
  config: Config;
  seed: number;                                            // the seed the learner chose
  step: number;
  state: State;                                            // a deep copy, never a reference to live state
  rngStates: Record<"data" | "init" | "shuffle", [number, number, number, number]>;  // four u32 for each stream
  events: KernelEvent[];                                   // shown only; no influence on the next step
}
```

A kernel may keep no other state: no module variables, closures, cached normal values or clocks. If a normal value is held back from a Box-Muller pair, it belongs in `State`.

| Operation | Exact meaning |
| --- | --- |
| `seek(n)` | Restore the nearest snapshot at or before *n*, including every random stream, then step forward to *n*. Nothing is drawn twice and nothing is skipped |
| Continue after a seek | Gives the same states as the first run, bit for bit on the same build |
| `reset` | Build a new state from `config` and `seed`, as `init` does. The trace is cleared. The prediction stays |
| Replay of an export | `init` from the record, then run. A snapshot is never exported or imported |
| `pause` | Takes effect between two chunks; the last completed step is shown |
| Cancel | Ends the run, keeps the completed steps and marks the run "stopped". No partial step is shown |
| Version or schema mismatch | The snapshot is thrown away and the run is recomputed from `init` |
| An operation that fails | The last valid step stays as it was, with its state, events, streams and metrics |

**Required test for P02.** Run a stochastic kernel to step 100 and keep every state. Seek to 20, run to 100 again, and compare all states and stream states for bit equality. Repeat for 100 random seek targets, for a seek to 0, and for a seek that lands on a snapshot. The same test must fail when `rngStates` is left out. P02 runs it in Node.js and in three browser engines ([experiment.test.ts](../../packages/runtime/test/experiment.test.ts)). A small version of that check, without a worker, is in [scripts/test_reference.py](../../scripts/test_reference.py).

## Worker messages

Requests: `init`, `step`, `run`, `pause`, `seek`, `cancel`, and `ack` for a received update. A reset is an `init` with the same values, and to dispose of a laboratory its worker is terminated. Answers: `hello` when the worker has started, `state`, and `refused` for a message that cannot be read. A `state` message is progress while its status is a busy one, and the final answer otherwise; the status says whether the run is completed, stopped, limited or failed. Each request and state carries a run ID and a request ID. If a worker does not answer `init` or `cancel` within 500 ms, the shell terminates and replaces it.

| Concern | Rule |
| --- | --- |
| Chunks | A run is split into chunks of about 20 ms of work, measured with the clock by the worker host, not the kernel. After each chunk the host handles waiting messages. P02 measured chunks of 20 to 21 ms |
| Drawing | The shell draws at most once per animation frame and uses only the newest state. Skipped frames are never queued. Every step stays available in the trace |
| Progress messages | At most 30 a second, and only one until the page acknowledges it, however fast the kernel runs |
| Large arrays | Sent as transferred `Float64Array` buffers. The sender loses access after a transfer, so the host copies a buffer before sending it if the kernel or a snapshot still needs it |
| Stale results | A message from an old run ID or a replaced worker is ignored, and its buffers are released. An answer to an older request of the same run may add steps that are missing, but it never ends or moves what a newer request decides |
| Checks | The page checks every message completely before it uses any part: protocol version, known fields and no others, finite numbers, plain data, at most 64 metrics and 1,000 events, and steps that continue exactly where the last ones ended |
| Damaged messages | Nothing of it is shown. If the worker owes no answer, nothing changes. If it does, it cannot be trusted to give one: it is replaced, the last valid step and the charted values stay, and the learner can reset and run again |

P02 passes when a 5,000-step run causes no main-thread task over 50 ms and pause takes effect within 100 ms on the reference laptop. [Both were measured](../phases/P02-ACCEPTANCE.md#performance). Phones are measured in P04.

## Prediction without fatigue

The prediction gate opens once for each *hypothesis*, not for each run. Changing a control that the question is about asks for a new prediction. Repeating a run, changing the seed or stepping does not. The learner may also switch to free exploration after one full cycle; those runs are marked as exploration and are not counted as predictions.

## Determinism

- The generator is xoshiro128** seeded by splitmix32. It uses 32-bit integer operations, so JavaScript and Python give identical integers. Test vectors are in [09](09-PILOT-LAB-SPECIFICATIONS.md), and both languages reproduced them during P00.
- Separate random streams are used for data, initialization and shuffling, so that changing one does not disturb the others.
- JavaScript does not fix the exact results of `Math.exp`, `Math.log` or `Math.sin`; they are [implementation-approximated](https://tc39.es/ecma262/#sec-function-properties-of-the-math-object). Replay is therefore **exact on the same browser build and within a stated tolerance across browsers**. Long chaotic training runs compare summary metrics, not each weight. See [ADR-0004](../adr/0004-deterministic-experiments.md).

## Experiment record

```json
{
  "schema": "tf-experiment/1",
  "lab": "PL-04",
  "kernelVersion": "1.1.0",
  "seed": 42,
  "config": { "surface": "quadratic", "x0": 5, "y0": 1, "lr": 0.07, "steps": 20 },
  "dataset": { "kind": "none", "id": "none" },
  "prediction": { "kind": "choice", "value": "oscillates-shrinks", "confidence": 3 },
  "mode": "prediction",
  "result": {
    "label": "computed",
    "end": "completed",
    "steps": 20,
    "summary": { "step": 20, "x": 1.1711943683129584, "y": 0.0031712119389340054, "firstLoss": 25, "loss": 0.6859738314985153, "gradient": 1.1738746160020723, "behaviour": "oscillates-shrinks", "hidden": null, "near": null }
  },
  "environment": { "userAgentFamily": "chromium" }
}
```

Importing a record validates its schema, size (1 MB or less) and ranges. Before `JSON.parse` sees the text, a file is refused if a name appears twice in one object, also if one of the two is written with escapes, because `JSON.parse` would silently keep the last value. Names that JavaScript gives a meaning to, such as `constructor`, `prototype`, `__proto__` and `toString`, are refused everywhere; the list is in [record.ts](../../packages/runtime/src/core/record.ts). An unknown kernel version opens read-only with an explanation. An imported summary is hidden until the learner has made a prediction, and then shown as not verified until the run has been computed again. A record contains no name, account ID, date or free text; the browser is stored only as one of `chromium`, `firefox`, `webkit` and `other`.

## Honest display

| Label | Meaning |
| --- | --- |
| Computed | Produced by the kernel in this session |
| Precomputed | Loaded from a file with its script, seed and date |
| Illustrative | Drawn to explain an idea; not a model result |

The label is part of the chart frame and of every export.

A description of a run says what was observed, not what would come later. "The loss fell", "the steps get smaller", "it keeps swinging by the same amount" and "this is not clear from these steps" are observations; "it converges" is a claim about steps that never ran. If small steps hide a part that this learning rate enlarges, the laboratory says so after the prediction.

## Rendering

SVG is the default, because it is accessible and easy to inspect. Canvas is used above about 2,000 moving marks or for heat maps. WebGL needs a measured reason. D3 modules provide scales and shapes; React owns the page. See [ADR-0003](../adr/0003-rendering.md).

## Accessibility

- Every draggable object also has numeric inputs and arrow-key movement.
- Every chart has a one-sentence live summary, a data table and a description of the trend.
- Steps are announced at most once per second, and the learner can turn announcements off.
- Colour is never the only signal: predictions are dashed, results are solid, classes differ in shape.
- With reduced motion set, state changes are instant. Nothing plays automatically for anyone.

## Failure states

| Situation | Response |
| --- | --- |
| Value becomes infinite or NaN | Stop, keep the last finite state, name the step and offer the explanation |
| Step or time limit reached | Show the partial result marked "stopped at limit" |
| Worker cannot start | Explain, show a precomputed example marked as such |
| Import fails | Say which field is invalid; keep the current work |
| Connection lost | Continue locally and show that progress is not saved |

## Default limits

10,000 steps, 10 seconds of computation per run, 32 MB of trace in at most 1,000 snapshots, and 5,000 data points. The 32 MB count the stored values; browsers add memory of their own that a page cannot measure. A laboratory may lower these. Raising them needs a measurement on the reference phone.
