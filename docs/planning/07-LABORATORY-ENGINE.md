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
  init(config: Config, rng: Rng): State;
  step(state: State, rng: Rng): { state: State; events: KernelEvent[]; done: boolean };
  metrics(state: State): Record<string, number>;
}
```

State is plain serializable data. Configuration is validated against a schema before `init`, in the interface and again in the worker. An event names the equation term and code line that just ran, so the three views stay synchronized from one source.

## Stepping backwards

The engine stores a snapshot every *k* steps and recomputes forward to the requested step. *k* grows so that a trace stays under 32 MB. This works for every deterministic kernel, so individual kernels need no undo logic.

## Worker messages

Requests: `init`, `step`, `run`, `pause`, `seek`, `dispose`. Responses: `state`, `progress`, `done`, `error`. Each message carries a run ID, and the shell ignores messages from old runs. Runs yield at least every 50 ms so that pause works. If a worker fails to respond to cancel within 500 ms, the shell terminates and restarts it.

## Determinism

- The generator is xoshiro128** seeded by splitmix32. It uses 32-bit integer operations, so JavaScript and Python give identical integers. Test vectors are in [09](09-PILOT-LAB-SPECIFICATIONS.md), and both languages reproduced them during P00.
- Separate random streams are used for data, initialization and shuffling, so that changing one does not disturb the others.
- JavaScript does not fix the exact results of `Math.exp`, `Math.log` or `Math.sin`; they are [implementation-approximated](https://tc39.es/ecma262/#sec-function-properties-of-the-math-object). Replay is therefore **exact on the same browser build and within a stated tolerance across browsers**. Long chaotic training runs compare summary metrics, not each weight. See [ADR-0004](../adr/0004-deterministic-experiments.md).

## Experiment record

```json
{
  "schema": "tf-experiment/1",
  "lab": "PL-04",
  "kernelVersion": "1.0.0",
  "seed": 42,
  "config": { "surface": "quadratic", "curvature": 25, "lr": 0.07, "steps": 20 },
  "dataset": { "kind": "generated", "id": "none" },
  "prediction": { "kind": "choice", "value": "oscillates-converges", "confidence": 3 },
  "summary": { "finalLoss": 0.685974 },
  "environment": { "userAgentFamily": "recorded on export" }
}
```

Importing a record validates its schema, size (1 MB or less) and ranges. An unknown kernel version opens read-only with an explanation. A record contains no name or account ID.

## Honest display

| Label | Meaning |
| --- | --- |
| Computed | Produced by the kernel in this session |
| Precomputed | Loaded from a file with its script, seed and date |
| Illustrative | Drawn to explain an idea; not a model result |

The label is part of the chart frame and of every export.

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

10,000 steps, 10 seconds of computation per run, 32 MB of trace and 5,000 data points. A laboratory may lower these. Raising them needs a measurement on the reference phone.
