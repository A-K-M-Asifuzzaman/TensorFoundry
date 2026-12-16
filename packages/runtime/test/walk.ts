/**
 * TEST-01: the example kernel of docs/kernel-development.md. It estimates a mean from noisy
 * measurements, and uses every random stream and a cached normal value. It is not a laboratory.
 */
import { fields, integerIn, type Kernel, numberIn, type Rng } from "@tensorfoundry/kernels";

type Config = { readonly points: number; readonly noise: number; readonly steps: number };
type State = {
  readonly step: number;
  readonly data: Float64Array;
  readonly estimate: number;
  readonly lastIndex: number | null;
  /** Box-Muller makes two values at a time. The second decides a later step, so it is state. */
  readonly spare: number | null;
};

/** A standard normal value, and the value to keep for the next call. */
function normal(rng: Rng, spare: number | null): [value: number, spare: number | null] {
  if (spare !== null) return [spare, null];
  const radius = Math.sqrt(-2 * Math.log(1 - rng.uniform())); // 1 - u is never 0
  const angle = 2 * Math.PI * rng.uniform();
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

export const walk: Kernel<Config, State> = {
  id: "TEST-01",
  version: "1.0.0",

  parseConfig(value) {
    const c = fields(value, ["points", "noise", "steps"]);
    return {
      points: integerIn(c.points, "points", 1, 100_000),
      noise: numberIn(c.noise, "noise", 0, 10),
      steps: integerIn(c.steps, "steps", 1, 1_000_000),
    };
  },

  dataPoints: ({ points }) => points,

  init({ points }, { data, init }) {
    let spare: number | null = null;
    const values = new Float64Array(points);
    for (let i = 0; i < points; i++) [values[i], spare] = normal(data, spare) as [number, number];
    return { step: 0, data: values, estimate: 10 * init.uniform(), lastIndex: null, spare };
  },

  step(state, { noise, steps }, { data, shuffle }) {
    const step = state.step + 1;
    const index = Math.floor(shuffle.uniform() * state.data.length);
    const [error, spare] = normal(data, state.spare);
    const measured = (state.data[index] as number) + noise * error;
    const estimate = state.estimate + (measured - state.estimate) / (step + 1);
    return {
      state: { ...state, step, estimate, lastIndex: index, spare },
      events: [{ term: "update", line: "update", values: { index, measured } }],
      done: step >= steps,
    };
  },

  metrics: ({ estimate, lastIndex }) => ({ estimate, index: lastIndex }),
  summary: ({ step, estimate }) => ({ step, estimate }),
};
