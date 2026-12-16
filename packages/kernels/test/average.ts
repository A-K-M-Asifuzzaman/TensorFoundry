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
