/**
 * PL-04: gradient descent with a fixed step on four surfaces.
 *
 *     p(t+1) = p(t) - lr * grad f(p(t))
 *
 * | surface    | f(x, y)                         | stationary points                  | 2/L         |
 * | ---------- | ------------------------------- | ---------------------------------- | ----------- |
 * | quadratic  | (x^2 + 25 y^2) / 2              | minimum (0, 0)                     | 0.08        |
 * | valley     | ((1 - x)^2 + 10 (y - x^2)^2) / 2 | minimum (1, 1)                    | 0.0394 there |
 * | saddle     | (x^2 - y^2) / 2                 | saddle (0, 0)                      | none        |
 * | two-minima | (x^2 - 1)^2 / 4 + y^2 / 2       | minima (-1, 0), (1, 0); saddle (0, 0) | 1 at the minima |
 *
 * L is the largest second derivative; a step above 2/L moves away from the minimum. Only + - * /
 * and the square root are used. IEEE 754 fixes their results, so engines agree bit for bit.
 */
import { fields, integerIn, numberIn, oneOf } from "./config";
import type { Kernel } from "./kernel";

export const SURFACES = ["quadratic", "valley", "saddle", "two-minima"] as const;
export type Surface = (typeof SURFACES)[number];

export type GradientDescentConfig = {
  readonly surface: Surface;
  readonly x0: number;
  readonly y0: number;
  readonly lr: number;
  readonly steps: number;
};

/** Allowed ranges, also used by the controls. */
export const RANGES = { start: [-10, 10], lr: [0.001, 0.1], steps: [1, 500] } as const;

/**
 * - `stationary`: the gradient at the start is exactly zero, so nothing moves.
 * - `diverges`: a value stopped being finite, or the gradient is larger than at the start while
 *   the loss rose; on the saddle, whose loss has no lower bound, a larger gradient is enough.
 * - `oscillates-converges`, `converges`: the gradient fell to a tenth or less of its first length,
 *   with or without oscillation. This describes the steps that ran; it does not prove a limit.
 * - `undecided`: none of these.
 *
 * Oscillation means that one coordinate of the gradient changed its sign in three steps in a row.
 */
export const BEHAVIOURS = [
  "converges",
  "oscillates-converges",
  "diverges",
  "stationary",
  "undecided",
] as const;
export type Behaviour = (typeof BEHAVIOURS)[number];

export type GradientDescentState = {
  readonly step: number;
  readonly x: number;
  readonly y: number;
  readonly loss: number;
  readonly gx: number;
  readonly gy: number;
  /** The move that led here, or null at the start. */
  readonly dx: number | null;
  readonly dy: number | null;
  readonly firstLoss: number;
  readonly firstGradient: number;
  /** Sign changes in a row, now and at most, for each coordinate of the gradient. */
  readonly turnsX: number;
  readonly turnsY: number;
  readonly mostTurns: number;
};

type Point = { readonly loss: number; readonly gx: number; readonly gy: number };

/** Loss and analytic gradient. */
export function evaluate(surface: Surface, x: number, y: number): Point {
  switch (surface) {
    case "quadratic":
      return { loss: (x * x + 25 * y * y) / 2, gx: x, gy: 25 * y };
    case "valley": {
      const a = 1 - x;
      const b = y - x * x;
      return { loss: (a * a + 10 * b * b) / 2, gx: -a - 20 * x * b, gy: 10 * b };
    }
    case "saddle":
      return { loss: (x * x - y * y) / 2, gx: x, gy: -y };
    case "two-minima": {
      const a = x * x - 1;
      return { loss: (a * a) / 4 + (y * y) / 2, gx: x * a, gy: y };
    }
  }
}

/** Second derivatives [fxx, fxy, fyy]. */
export function curvature(surface: Surface, x: number, y: number): [number, number, number] {
  switch (surface) {
    case "quadratic":
      return [1, 0, 25];
    case "valley":
      return [1 - 20 * (y - x * x) + 40 * x * x, -20 * x, 10];
    case "saddle":
      return [1, 0, -1];
    case "two-minima":
      return [3 * x * x - 1, 0, 1];
  }
}

/** What a stationary point is, decided by the second derivatives. A zero gradient is not enough. */
export function classify(surface: Surface, x: number, y: number): "minimum" | "saddle" | "unclear" {
  const [a, b, c] = curvature(surface, x, y);
  const determinant = a * c - b * b;
  if (determinant < 0) return "saddle";
  return determinant > 0 && a > 0 ? "minimum" : "unclear";
}

/** Length of a vector without overflow in the squares. Math.hypot may differ between engines. */
function length(a: number, b: number): number {
  const largest = Math.max(Math.abs(a), Math.abs(b));
  if (largest === 0) return 0;
  const p = a / largest;
  const q = b / largest;
  return largest * Math.sqrt(p * p + q * q);
}

const turned = (before: number, now: number, turns: number) =>
  (before > 0 && now < 0) || (before < 0 && now > 0) ? turns + 1 : 0;

export const gradientDescent: Kernel<GradientDescentConfig, GradientDescentState> = {
  id: "PL-04",
  version: "1.0.0",

  parseConfig(value) {
    const c = fields(value, ["surface", "x0", "y0", "lr", "steps"]);
    return {
      surface: oneOf(c.surface, "surface", SURFACES),
      x0: numberIn(c.x0, "x0", ...RANGES.start),
      y0: numberIn(c.y0, "y0", ...RANGES.start),
      lr: numberIn(c.lr, "lr", ...RANGES.lr),
      steps: integerIn(c.steps, "steps", ...RANGES.steps),
    };
  },

  init({ surface, x0, y0 }) {
    const start = evaluate(surface, x0, y0);
    return {
      step: 0,
      x: x0,
      y: y0,
      ...start,
      dx: null,
      dy: null,
      firstLoss: start.loss,
      firstGradient: length(start.gx, start.gy),
      turnsX: 0,
      turnsY: 0,
      mostTurns: 0,
    };
  },

  step(state, { surface, lr, steps }) {
    const x = state.x - lr * state.gx;
    const y = state.y - lr * state.gy;
    const next = evaluate(surface, x, y);
    const turnsX = turned(state.gx, next.gx, state.turnsX);
    const turnsY = turned(state.gy, next.gy, state.turnsY);
    const step = state.step + 1;
    return {
      state: {
        ...state,
        ...next,
        step,
        x,
        y,
        dx: x - state.x,
        dy: y - state.y,
        turnsX,
        turnsY,
        mostTurns: Math.max(state.mostTurns, turnsX, turnsY),
      },
      events: [
        { term: "gradient", line: "gradient", values: { gx: state.gx, gy: state.gy } },
        { term: "update", line: "update", values: { x, y } },
        { term: "loss", line: "loss", values: { loss: next.loss } },
      ],
      done: step >= steps,
    };
  },

  metrics({ x, y, loss, gx, gy, dx, dy }) {
    return {
      x,
      y,
      loss,
      gx,
      gy,
      gradient: length(gx, gy),
      update: dx === null || dy === null ? null : length(dx, dy),
    };
  },

  summary(state, { surface }, failed) {
    const { step, x, y, loss } = state;
    const gradient = length(state.gx, state.gy);
    const behaviour = describe(state, surface, gradient, failed);
    const settled = behaviour !== "diverges" && behaviour !== "undecided";
    return {
      step,
      x,
      y,
      loss,
      gradient,
      behaviour,
      // Kind of the stationary point that the run is close to after its last step.
      near: settled ? classify(surface, x, y) : null,
    };
  },
};

function describe(
  { loss, firstLoss, firstGradient, mostTurns }: GradientDescentState,
  surface: Surface,
  gradient: number,
  failed: boolean,
): Behaviour {
  if (failed) return "diverges";
  if (firstGradient === 0) return "stationary";
  if (gradient > firstGradient && (loss > firstLoss || surface === "saddle")) return "diverges";
  if (gradient <= firstGradient / 10) {
    return mostTurns >= 3 ? "oscillates-converges" : "converges";
  }
  return "undecided";
}
