import { describe, expect, it } from "vitest";
import fixture from "../../../reference/fixtures/pl-04.json";
import {
  ConfigError,
  classify,
  createStreams,
  evaluate,
  type GradientDescentConfig,
  type GradientDescentState,
  gradientDescent as kernel,
  Rng,
  SURFACES,
  type Surface,
} from "../src";

const streams = createStreams(0); // PL-04 draws nothing

function* run(config: GradientDescentConfig): Generator<GradientDescentState> {
  let state = kernel.init(config, streams);
  yield state;
  for (let done = false; !done; ) {
    const next = kernel.step(state, config, streams);
    if (!Object.values(next.state).every((v) => v === null || Number.isFinite(v))) return;
    ({ state, done } = next);
    yield state;
  }
}

/** Relative 1e-10 (document 09). Near zero, where a relative error means nothing, 1e-14 times the
 * size of the starting values is allowed: about 50 rounding errors of one subtraction there. */
function near(got: number, want: number, size: number, what: string) {
  const error = Math.abs(got - want);
  const allowed = 1e-10 * Math.abs(want) + 1e-14 * size;
  if (!(error <= allowed)) expect.fail(`${what}: ${got}, reference ${want}, error ${error}`);
}

describe("PL-04 against the Python reference", () => {
  it.each(fixture.cases)("$name", ({ config: raw, rows, lastStep, overflows, ...want }) => {
    const config = kernel.parseConfig(raw);
    const states = [...run(config)];
    expect(states.length - 1).toBe(lastStep);
    const first = rows[0] as number[];
    const size = Math.max(...first.slice(1).map(Math.abs));
    for (const [step, ...values] of rows as [number, ...number[]][]) {
      const s = states[step] as GradientDescentState;
      [s.x, s.y, s.loss, s.gx, s.gy].forEach((got, i) => {
        near(got, values[i] as number, size, `step ${step}, value ${i}`);
      });
    }
    const last = states.at(-1) as GradientDescentState;
    const summary = kernel.summary(last, config, overflows);
    expect([summary.behaviour, summary.near]).toEqual([want.behaviour, want.near]);
  });

  it("gives the value published in document 09", () => {
    const config = kernel.parseConfig({ surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 });
    const last = [...run(config)].at(-1);
    expect([last?.x.toFixed(6), last?.y.toFixed(6)]).toEqual(["1.171194", "0.003171"]);
  });

  it("agrees bit-for-bit with Python float64 on narrow valley (1.05, 1.05), lr=0.039 over 500 steps (P04 gate)", () => {
    // Roadmap P04 condition: test PL-04 near its accepted 500-step limit without raising RANGES.steps
    // or altering general fixture tolerances. Exact IEEE-754 float64 vector verified in
    // reference/tests/test_gradient_descent.py::test_narrow_valley_500_steps_near_stability_limit.
    const config = kernel.parseConfig({
      surface: "valley",
      x0: 1.05,
      y0: 1.05,
      lr: 0.039,
      steps: 500,
    });
    const states = [...run(config)];
    expect(states.length - 1).toBe(500);
    const last = states.at(-1) as GradientDescentState;
    expect(Object.is(last.x, 0.9996814728406178)).toBe(true);
    expect(Object.is(last.y, 0.999350045962334)).toBe(true);
    expect(Object.is(last.loss, 5.157492883786744e-8)).toBe(true);
    expect(Object.is(last.gx, -5.858641489238001e-5)).toBe(true);
    expect(Object.is(last.gy, -0.00013001178452931583)).toBe(true);
    const summary = kernel.summary(last, config, false);
    expect(summary.behaviour).toBe("oscillates-shrinks");
    expect(summary.near).toBe("minimum");
  });

  it("equals the exact closed form in 200 random quadratic runs", () => {
    for (const [x0, y0, lr, steps, x, y] of fixture.closedForm as Row6[]) {
      const last = [...run({ surface: "quadratic", x0, y0, lr, steps })].at(-1);
      near(last?.x as number, x, Math.abs(x0), `x from ${x0}, lr ${lr}, ${steps} steps`);
      near(last?.y as number, y, Math.abs(y0), `y from ${y0}, lr ${lr}, ${steps} steps`);
    }
  });
});

type Row6 = [number, number, number, number, number, number];

describe("gradient", () => {
  const points = fixture.gradients as [Surface, number, number, number, number][];

  it("covers 20 points on every surface", () => {
    expect(points.length).toBe(20 * SURFACES.length);
  });

  it("equals the exact gradient", () => {
    for (const [surface, x, y, gx, gy] of points) {
      const g = evaluate(surface, x, y);
      const size = Math.hypot(gx, gy) + 1;
      near(g.gx, gx, size, `${surface} gx`);
      near(g.gy, gy, size, `${surface} gy`);
    }
  });

  it("agrees with central differences of the loss within 1e-6", () => {
    const h = 1e-5;
    for (const [surface, x, y] of points) {
      const { gx, gy } = evaluate(surface, x, y);
      const f = (a: number, b: number) => evaluate(surface, a, b).loss;
      const dx = (f(x + h, y) - f(x - h, y)) / (2 * h) - gx;
      const dy = (f(x, y + h) - f(x, y - h)) / (2 * h) - gy;
      const relative = Math.hypot(dx, dy) / Math.max(1, Math.hypot(gx, gy));
      expect(relative).toBeLessThan(1e-6);
    }
  });
});

describe("1000 generated runs", () => {
  it("move by lr times the gradient, and report finite numbers", () => {
    const rng = new Rng(20261215);
    const between = (a: number, b: number) => a + (b - a) * rng.uniform();
    for (let i = 0; i < 1000; i++) {
      const config = kernel.parseConfig({
        surface: SURFACES[i % SURFACES.length],
        x0: between(-10, 10),
        y0: between(-10, 10),
        lr: between(0.001, 0.1),
        steps: 1 + Math.floor(between(0, 100)),
      });
      let before: GradientDescentState | undefined;
      for (const s of run(config)) {
        if (before) {
          expect(s.x).toBe(before.x - config.lr * before.gx);
          expect(s.y).toBe(before.y - config.lr * before.gy);
          expect(s.step).toBe(before.step + 1);
        }
        for (const [name, value] of Object.entries(kernel.metrics(s, config))) {
          expect(value === null ? name : "finite").toBe(
            value === null ? "update" : Number.isFinite(value) ? "finite" : name,
          );
        }
        before = s;
      }
    }
  });
});

describe("the words for what was seen", () => {
  const end = (config: GradientDescentConfig) => {
    let last: GradientDescentState | undefined;
    for (const state of run(config)) last = state;
    const state = last as GradientDescentState;
    const { behaviour, hidden, gradient } = kernel.summary(
      state,
      config,
      state.step < config.steps,
    );
    return { state, behaviour, hidden, gradient };
  };

  it("say that steps shrink only if 3,000 more steps do not enlarge them again", () => {
    const rng = new Rng(20261216);
    const between = (a: number, b: number) => a + (b - a) * rng.uniform();
    const count: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const surface = SURFACES[i % 4] as Surface;
      const wide = i % 8 < 4 ? 10 : 2;
      const x0 = between(-wide, wide);
      // Often almost on the axis, where a growing part is hidden for longest.
      const y0 = i % 3 ? between(-wide, wide) : 10 ** between(-9, 0);
      const config = { surface, x0, y0, lr: between(0.001, 0.1), steps: 1 + (i % 500) };
      const { state, behaviour, gradient } = end(config);
      count[`${behaviour}`] = (count[`${behaviour}`] ?? 0) + 1;
      if (!`${behaviour}`.includes("shrinks")) continue;
      let { x, y } = state;
      for (let n = 0; n < 3000; n++) {
        const { gx, gy } = evaluate(surface, x, y);
        // 20% more is allowed: along the bent valley the steps do not shrink evenly.
        if (!(Math.hypot(gx, gy) <= 1.2 * (gradient as number))) {
          expect.fail(`${JSON.stringify(config)} grows again ${n} steps later`);
        }
        x -= config.lr * gx;
        y -= config.lr * gy;
      }
    }
    for (const word of ["shrinks", "oscillates-shrinks", "cycles", "grows", "undecided"]) {
      expect(count[word], word).toBeGreaterThan(5);
    }
  });

  it("explain steps that are small but will not stay small", () => {
    const hidden = { behaviour: "undecided", hidden: "part-does-not-shrink" };
    const saddle = { surface: "saddle", x0: 5, y0: 0.001, lr: 0.07, steps: 50 } as const;
    expect(end(saddle)).toMatchObject(hidden);
    expect(end({ ...saddle, steps: 150 })).toMatchObject({ behaviour: "grows", hidden: null });
    expect(end({ ...saddle, y0: 0 })).toMatchObject({ behaviour: "shrinks", hidden: null });
    const valley = { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.041, steps: 100 } as const;
    expect(end(valley)).toMatchObject(hidden);
    expect(end({ ...valley, steps: 50 })).toMatchObject({ behaviour: "undecided", hidden: null });
  });

  it("do not call changes too small to see a swing", () => {
    // Just above 1/25 each step multiplies y by -0.0000025: after two steps it is below 1e-11.
    const config = { surface: "quadratic", x0: 5, y0: 1, lr: 0.0400001, steps: 500 } as const;
    expect(end(config).behaviour).toBe("shrinks");
  });
});

describe("stationary points", () => {
  it.each([
    ["quadratic", 0, 0, "minimum"],
    ["valley", 1, 1, "minimum"],
    ["saddle", 0, 0, "saddle"],
    ["two-minima", 0, 0, "saddle"],
    ["two-minima", 1, 0, "minimum"],
    ["two-minima", -1, 0, "minimum"],
  ] as const)("%s (%d, %d) is a %s", (surface, x, y, kind) => {
    expect(evaluate(surface, x, y)).toMatchObject({ gx: expect.closeTo(0), gy: expect.closeTo(0) });
    expect(classify(surface, x, y)).toBe(kind);
  });

  it("does not guess when the second derivatives do not decide", () => {
    expect(classify("valley", 0, 0.05)).toBe("unclear");
  });
});

describe("configuration", () => {
  const good = { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 };

  it("returns a copy of a valid configuration", () => {
    expect(kernel.parseConfig(good)).toEqual(good);
    expect(kernel.parseConfig(good)).not.toBe(good);
  });

  it.each([
    ["surface", "plane"],
    ["surface", "__proto__"],
    ["surface", undefined],
    ["x0", 10.001],
    ["x0", Number.NaN],
    ["y0", Number.NEGATIVE_INFINITY],
    ["y0", "1"],
    ["lr", 0],
    ["lr", 0.0999999 + 0.001],
    ["lr", -0.01],
    ["steps", 0],
    ["steps", 501],
    ["steps", 1.5],
    ["steps", null],
    ["extra", 1],
  ])("refuses %s = %s and names the field", (field, value) => {
    const bad = () => kernel.parseConfig({ ...good, [field]: value });
    expect(bad).toThrow(ConfigError);
    expect(bad).toThrow(expect.objectContaining({ field }));
  });

  it.each([[null], [undefined], ["text"], [[good]], [42]])("refuses %s", (value) => {
    expect(() => kernel.parseConfig(value)).toThrow(ConfigError);
  });

  it("names a missing field", () => {
    const { lr: _, ...rest } = good;
    expect(() => kernel.parseConfig(rest)).toThrow(expect.objectContaining({ field: "lr" }));
  });
});
