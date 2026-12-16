# Writing a kernel

For contributors who add an algorithm to a laboratory. A kernel is one TypeScript file with no dependency on the page. The runtime runs it in a worker, steps it, replays it and stores its history.

Read [the laboratory engine](planning/07-LABORATORY-ENGINE.md) for the reasons, and the laboratory's entry in [document 09](planning/09-PILOT-LAB-SPECIFICATIONS.md) for the numbers it must reach. Two kernels to copy from:

- [gradient-descent.ts](../packages/kernels/src/gradient-descent.ts): PL-04, no randomness.
- [walk.ts](../packages/runtime/test/walk.ts): a small example for tests that uses all random streams and a cached normal value.

## Steps

1. Write the Python reference in `reference/tf_reference/`, by another route than the kernel: a closed form, exact fractions, or a library.
2. Add its cases to `reference/generate_fixtures.py`, with the expected outcome written by hand from theory. Run the script.
3. Write the kernel in `packages/kernels/src/` and export it from `index.ts`.
4. Compare it with the fixture in `packages/kernels/test/`, add the edge cases of document 09, and add it to `KERNELS` in `packages/runtime/test/experiment.test.ts`, which checks the contract below.
5. Register it in the laboratory's worker file.
6. Plant a fault for it in `scripts/self_test.py`, such as one changed coefficient.
7. Run `pnpm check && pnpm test && pnpm test:e2e`.

## The contract

```ts
export const estimate: Kernel<Config, State> = {
  id: "PL-99",
  version: "1.0.0",
  parseConfig(value) { … },                 // a checked copy, or a ConfigError
  init(config, streams) { … },              // state of step 0
  step(state, config, streams) { … },       // { state, events, done }
  metrics(state, config) { … },             // numbers to plot for this step
  summary(state, config, failed) { … },     // the result in a few values
};
```

| Rule | Why |
| --- | --- |
| Read only the arguments: no clock, page, network, module variable or `Math.random()` | `pnpm check` refuses most of these by name; a test catches the rest |
| Return a new state. Never change the one you were given | Snapshots and replay depend on it |
| Put everything that decides a later step into the state | A value held back in a variable is lost after a seek |
| Use plain data: numbers, text, booleans, `null`, arrays, objects, `Float64Array`, `Uint32Array` | It must cross to another thread and be compared bit for bit |
| Write `type Config = {…}`, not `interface` | TypeScript accepts only a `type` as plain data |
| Use `null` for "not defined", never NaN or infinity | A value that is not finite means that the step failed |
| Keep the names of the metrics the same in every step | They are the columns of a table |

`step` does not need to check for overflow. If the new state or a metric is not finite, the runtime drops that step, keeps the last good one and reports `not-finite`. `summary` is then called with `failed` set.

### Configuration

`parseConfig` runs on the page and again in the worker, and it also receives imported files. Use the helpers in [config.ts](../packages/kernels/src/config.ts): `fields` refuses unknown and missing names, and `numberIn`, `integerIn` and `oneOf` name the field in their error, so the page can mark the right control.

If `init` makes data, return its size from `dataPoints(config)`. More than 5,000 points are refused before `init` runs.

### Events

An event says what just happened: `term` names the part of the equation, `line` the line of the shown code, and `values` the numbers.

## Random numbers

`streams` holds three independent generators. Use `data` to make data, `init` for starting values and `shuffle` for the order of visits. Then a change in one does not disturb the others.

- A seed fills them with the first twelve outputs of splitmix32, four for each in that order. `data` is therefore the published sequence of document 09. Add a new stream only at the end, or every old result changes.
- The runtime stores and restores the generators. Do not keep one in the state.
- The Box-Muller method makes two normal values at a time. Keep the second in the state, as `spare` in `walk.ts`. A test shows that the replay breaks without it.
- The generator is **not for security**: no codes, tokens or session names.

## Numbers

- Use float64. Where you can choose, use only `+ - * /` and `Math.sqrt`: their results are fixed by the standard and equal in every browser. `Math.exp`, `log`, `sin`, `cos` and `hypot` may differ in the last digits, so a kernel that uses them is exact only on one browser build.
- State the tolerance and its reason next to the comparison. Near zero a relative error means nothing, so add a small absolute part in proportion to the starting values. PL-04 uses `1e-10 · |reference| + 1e-14 · size`.
- Check analytic gradients with central differences at 20 points or more.
- Do not claim more than was computed. PL-04 says "the gradient fell to a tenth", not "it converges", and looks at second derivatives before it says "minimum".

## Version

Change `version` when any output can change, even in the last digit. A snapshot of another version is thrown away and computed again. An exported record of another version can still be read, but not run.

## Worker and page

A laboratory has a worker file with one call:

```ts
import { serve } from "@tensorfoundry/runtime/host";
serve([estimate]);
```

The page owns the line `new Worker(new URL("./lab.worker.ts", import.meta.url), { type: "module" })`, because bundlers look for exactly that. It passes a function that makes the worker to `Session`:

```ts
const session = new Session(createWorker);
session.init(estimate, config, seed);   // then run, pause, step, seek, reset, cancel, dispose
session.subscribe(() => draw(session.view));
```

Every command returns `false` and does nothing if it is not possible now. `can(view.status, "run")` tells whether a button should be active.

## Limits

| Limit | Default | When it is reached |
| --- | --- | --- |
| Steps | 10,000 | The run ends as `limited` |
| Computing time | 10 s, without seeks | The run ends as `limited` |
| Trace | 32 MB, 1,000 snapshots | Fewer snapshots are kept, and a seek computes more steps again |
| One snapshot | The whole trace budget | The run ends with `over-limit` |
| Data points | 5,000 | The configuration is refused |

A laboratory may lower them: `serve(kernels, { ...LIMITS, steps: 500 })`. Raising one needs a measurement on the reference phone.

One step is never interrupted. If a step takes much longer than 20 ms, Pause waits for it, and Cancel replaces the worker after 500 ms. Split such a step into several.

## Frequent mistakes

| Symptom | Cause |
| --- | --- |
| `not-reproducible` after a seek | Something outside the state decides a step: a variable, a cached value, or the input was changed |
| `"name" cannot be resolved` from `pnpm check` | A value of type `any` or with unknown keys. Give it a type |
| `Index signature is missing` at `new Session().init` | `interface` instead of `type` |
| Fixture test fails after an edit | Run `reference/generate_fixtures.py`, and read the difference before you commit it |
| The worker is an empty file in a build | Its package says `"sideEffects": false`. List the worker file there |
