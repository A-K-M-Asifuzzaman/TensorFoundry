# Writing a kernel

For contributors who add an algorithm to a laboratory. A kernel is one TypeScript file with no dependency on the page. The runtime runs it in a worker, steps it, replays it and stores its history.

Read [the laboratory engine](planning/07-LABORATORY-ENGINE.md) for the reasons, and the laboratory's entry in [document 09](planning/09-PILOT-LAB-SPECIFICATIONS.md) for the numbers it must reach. Two kernels to copy from:

- [gradient-descent.ts](../packages/kernels/src/gradient-descent.ts): PL-04, no randomness.
- [walk.ts](../packages/runtime/test/walk.ts): a small example for tests that uses all random streams and a cached normal value.

[A complete small example](#a-complete-example) is at the end of this page. Tests run it, so it works as printed.

## Steps

1. Write the Python reference in `reference/tf_reference/`, by another route than the kernel: a closed form, exact fractions, or a library. [Python reference](#python-reference) lists what is there to use.
2. Add its cases to `reference/generate_fixtures.py`, with the expected outcome written by hand from theory. Run the script.
3. Write the kernel in `packages/kernels/src/` and export it from `index.ts`.
4. Compare it with the fixture in `packages/kernels/test/` and add the edge cases of document 09.
5. Add it to [the two shared tests](#shared-tests), which check the contract below for every kernel.
6. Register it in the laboratory's worker file, and in the one for tests. Run it once in a real worker.
7. Plant a fault for it in `scripts/self_test.py`, such as one changed coefficient.
8. Run `pnpm check && pnpm test && pnpm test:e2e`.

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
| Keep the names of the metrics the same in every step, at most 64 | They are the columns of a table |
| Return at most 1,000 events for a step, and no NaN or infinity in their values or in the summary | The page refuses a message that breaks this |

`step` does not need to check for overflow. If the new state or a metric is not finite, the runtime drops that step, keeps the last good one and reports `not-finite`. `summary` is then called with `failed` set.

### Configuration

`parseConfig` runs on the page and again in the worker, and it also receives imported files. Use the helpers in [config.ts](../packages/kernels/src/config.ts). Each throws a `ConfigError` that names the field, so the page can mark the right control.

| Call | Returns |
| --- | --- |
| `fields(value, ["lr", "steps"])` | An object with exactly these fields, each still `unknown`. Refuses unknown and missing names |
| `numberIn(c.lr, "lr", 0.001, 0.1)` | A number from 0.001 to 0.1, ends included. Refuses NaN |
| `integerIn(c.steps, "steps", 1, 500)` | A whole number from 1 to 500, ends included |
| `oneOf(c.surface, "surface", SURFACES)` | One of the listed texts |

If `init` makes data, return its size from `dataPoints(config)`. More than 5,000 points are refused before `init` runs.

### Events

An event says what just happened: `term` names the part of the equation, `line` the line of the shown code, and `values` the numbers. It has exactly these three fields.

## Random numbers

`streams` holds three independent generators. Use `data` to make data, `init` for starting values and `shuffle` for the order of visits. Then a change in one does not disturb the others.

| TypeScript | Python | Result |
| --- | --- | --- |
| `createStreams(seed).data` | `streams(seed)["data"]` | The stream `data`. The runtime makes the streams for a kernel; tests call this themselves |
| `rng.uniform()` | `rng.uniform()` | The next number, at least 0 and below 1 |
| `rng.u32()` | `rng.u32()` | The next whole number, from 0 to 4294967295 |
| `rng.state()` | `rng.state` | The four numbers that decide everything that follows |
| `Rng.fromState(state)` | `Rng.from_state(state)` | A generator that continues from there |

Both languages give the same numbers for the same seed, bit for bit. There is no function for normal values or for shuffling yet.

- A seed fills them with the first twelve outputs of splitmix32, four for each in that order. `data` is therefore the published sequence of document 09. Add a new stream only at the end, or every old result changes.
- The runtime stores and restores the generators. Do not keep one in the state.
- The Box-Muller method makes two normal values at a time. Keep the second in the state, as `spare` in `walk.ts`. A test shows that the replay breaks without it.
- The generator is **not for security**: no codes, tokens or session names.

## Numbers

- Use float64. Where you can choose, use only `+ - * /` and `Math.sqrt`: their results are fixed by the standard and equal in every browser. `Math.exp`, `log`, `sin`, `cos` and `hypot` may differ in the last digits, so a kernel that uses them is exact only on one browser build.
- State the tolerance and its reason next to the comparison. Near zero a relative error means nothing, so add a small absolute part in proportion to the starting values. PL-04 uses `1e-10 · |reference| + 1e-14 · size`.
- Check analytic gradients with central differences at 20 points or more.
- Do not claim more than was computed. PL-04 says "the gradient fell to a tenth", not "it converges": the steps that ran cannot show what later ones do. It says that steps shrink only if the step size shrinks every part of the gradient that is left, and "near a minimum" only within 0.1 of one. Test such words by running on: if the kernel says "shrinks", 3,000 more steps must not prove it wrong.

## Version

Change `version` when any output can change, even in the last digit. A snapshot of another version is thrown away and computed again. An exported record of another version can still be read, but not run.

## Worker and page

A laboratory has a worker file with one call:

```ts
import { serve } from "@tensorfoundry/runtime/host";
serve([estimate]);
```

`serve`, `Session` and `Experiment` take a `Kernel<Config, State>` as it is. If TypeScript refuses it, the kernel breaks a rule above. Do not add a cast.

The page owns the line `new Worker(new URL("./lab.worker.ts", import.meta.url), { type: "module" })`, because bundlers look for exactly that. It passes a function that makes the worker to `Session`:

```ts
const session = new Session(createWorker);
session.init(estimate, config, seed);   // then run, pause, step, seek, reset, cancel, dispose
session.subscribe(() => draw(session.view));
```

Every command returns `false` and does nothing if it is not possible now. `can(view.status, "run")` tells whether a button should be active.

## Python reference

The files in `reference/` need nothing but the standard library. Run one with `uv run --locked python FILE`, and the tests with `uv run --locked pytest`.

A fixture is one entry in the dictionary that `files()` returns in [generate_fixtures.py](../reference/generate_fixtures.py): the name of the file, and its content from `text()`, which writes one row on a line so that a change can be read in a diff.

```python
def files() -> dict[str, str]:
    return {
        "pl-04.json": text(gradient_descent()),
        "rng-streams.json": text(rng_streams()),
        "pl-99.json": text(averages()),  # new: a function that returns {"label": NOTE, "rows": […]}
    }
```

Run `uv run --locked python reference/generate_fixtures.py` and commit the new file. `pnpm check:py` also checks types, so give every function its types.

In the TypeScript test, import the file. The compiler setting `noUncheckedIndexedAccess` is on: an element of an array may be `undefined`. Say what a row is before you take it apart.

```ts
import fixture from "../../../reference/fixtures/pl-99.json";

for (const row of fixture.rows) {
  const [seed, draws, want] = row as [number, number, number];
  // …
}
```

## Shared tests

| File | What to add | What it checks |
| --- | --- | --- |
| [experiment.test.ts](../packages/runtime/test/experiment.test.ts) | `["PL-99", average, { draws: 20 }]` in `KERNELS`: a label, the kernel, and a configuration as the page would send it, with 20 steps or more | No argument is changed, the names of the metrics stay, the replay is exact |
| [platform.test.ts](../packages/kernels/test/platform.test.ts) | `[average, { draws: 20 }]` in `KERNELS` | No clock, network or `Math.random()`, also if its name was built from text |
| [worker.ts](../packages/runtime/test/worker.ts) | The kernel in the list of `serve` | Nothing by itself: the next file needs it |
| [browser.test.ts](../packages/runtime/test/browser.test.ts) | A test as below | The result from a real worker in three browsers |

`session()` in `browser.test.ts` makes a session that is closed after the test. `until(session, condition)` waits for a view that meets the condition, or fails after 12 seconds.

```ts
it("computes PL-99", async () => {
  const s = session();
  s.init(average, { draws: 20 }, 42);
  await until(s, (v) => v.status === "ready");
  s.run();
  const end = await until(s, (v) => v.status === "completed");
  expect(end.summary).toEqual({ step: 20, average: 0.5434789672377519 });
});
```

`pnpm --filter @tensorfoundry/runtime test` runs the tests in Node.js, and `test:browser` those in browsers.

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

## A complete example

PL-99 is not a laboratory. It takes the average of random numbers, and with seed 42 and 20 draws both programs give 0.5434789672377519. The reference adds exact fractions and rounds once at the end:

```python
from fractions import Fraction

from tf_reference.rng import streams


def average(seed: int, draws: int) -> float:
    data = streams(seed)["data"]
    return float(sum(Fraction(data.uniform()) for _ in range(draws)) / draws)
```

The kernel, as it is in [average.ts](../packages/kernels/test/average.ts):

```ts
import { fields, integerIn, type Kernel } from "../src"; // in src/: "./config" and "./kernel"

type Config = { readonly draws: number };
type State = { readonly step: number; readonly total: number };

/** The average of the first values of the stream `data`. */
export const average: Kernel<Config, State> = {
  id: "PL-99",
  version: "1.0.0",
  parseConfig(value) {
    const c = fields(value, ["draws"]);
    return { draws: integerIn(c.draws, "draws", 1, 1000) };
  },
  init: () => ({ step: 0, total: 0 }),
  step(state, { draws }, { data }) {
    const value = data.uniform();
    const step = state.step + 1;
    return {
      state: { step, total: state.total + value },
      events: [{ term: "sum", line: "add", values: { value } }],
      done: step >= draws,
    };
  },
  metrics: ({ step, total }) => ({ average: step === 0 ? null : total / step }),
  summary: ({ step, total }) => ({ step, average: step === 0 ? null : total / step }),
};
```
