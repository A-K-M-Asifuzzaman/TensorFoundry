/** TEST-02: a kernel that is slow, large or broken on request, to test the limits. */
import { fields, integerIn, type Kernel } from "@tensorfoundry/kernels";

const NEVER = -1;
const DEFAULTS = {
  steps: 1_000_000,
  /** Rounds of useless arithmetic in each step. 1000 rounds take a few microseconds. */
  work: 0,
  /** Numbers in the state. */
  size: 1,
  hangInit: 0,
  hangAt: NEVER,
  throwAt: NEVER,
  nanAt: NEVER,
  /** Changes its input, which a kernel must never do. */
  impureAt: NEVER,
};
type Config = { readonly [K in keyof typeof DEFAULTS]: number };
type State = { readonly step: number; readonly values: Float64Array };

export const faulty: Kernel<Config, State> = {
  id: "TEST-02",
  version: "1.0.0",
  parseConfig(value) {
    const keys = Object.keys(DEFAULTS) as (keyof Config)[];
    const c = fields({ ...DEFAULTS, ...(value as Partial<Config>) }, keys);
    const checked = keys.map((key) => [key, integerIn(c[key], key, NEVER, 100_000_000)]);
    return Object.fromEntries(checked) as Config;
  },
  init({ size, hangInit }) {
    while (hangInit) {}
    return { step: 0, values: new Float64Array(size) };
  },
  step(state, { steps, work, hangAt, throwAt, nanAt, impureAt }) {
    const step = state.step + 1;
    while (step === hangAt) {}
    if (step === throwAt) throw new Error("planted");
    let x = step;
    for (let i = 0; i < work; i++) x = (x * 1.000001 + 1) % 1000;
    if (step === impureAt) state.values[0] = 12345;
    const values = state.values.slice();
    values[0] = step === nanAt ? Number.NaN : x;
    return { state: { step, values }, events: [], done: step >= steps };
  },
  metrics: ({ step, values }) => ({ step, value: values[0] ?? null }),
  summary: ({ step, values }) => ({ step, value: values[0] ?? null }),
};
