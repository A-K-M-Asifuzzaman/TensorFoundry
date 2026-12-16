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
 * What was seen in the steps that ran. None of these words says what later steps would do, and none
 * says that the path has reached a minimum.
 *
 * - `stationary`: the gradient at the start is exactly zero, so nothing moves.
 * - `cycles`: in each of the last ten steps, one coordinate of the gradient changed its sign and
 *   kept its size. The path jumps between two places, or one part of it does.
 * - `grows`: a value stopped being finite, or the gradient is larger than at the start while
 *   the loss rose; on the saddle, whose loss has no lower bound, a larger gradient is enough. The
 *   path need not run away: in the valley it can also stay near the minimum and jump around it.
 * - `shrinks`, `oscillates-shrinks`: the gradient, and with it each move, fell to a tenth or less of
 *   its first length, and no part of it is kept or enlarged by steps of this size (see `holds`).
 *   With oscillation, one coordinate changed its sign in three steps in a row.
 * - `undecided`: none of these. The steps that ran are not enough to say more.
 */
export const BEHAVIOURS = [
  "shrinks",
  "oscillates-shrinks",
  "cycles",
  "grows",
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
  /** Sign changes in a row that kept the size. */
  readonly keptX: number;
  readonly keptY: number;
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

/** Where the gradient is exactly zero. */
const STATIONARY = {
  quadratic: [[0, 0]],
  valley: [[1, 1]],
  saddle: [[0, 0]],
  "two-minima": [
    [-1, 0],
    [0, 0],
    [1, 0],
  ],
} as const satisfies Record<Surface, readonly (readonly [number, number])[]>;
/** Distance up to which a path counts as near such a point. Starts range from -10 to 10. */
export const NEAR = 0.1;

/** The closest point where the gradient is zero. */
function target(surface: Surface, x: number, y: number) {
  const away = ([a, b]: readonly [number, number]) => length(x - a, y - b);
  const points: readonly (readonly [number, number])[] = STATIONARY[surface];
  const point = points.reduce((best, next) => (away(next) < away(best) ? next : best));
  return { point, distance: away(point) };
}

/** Length of a vector without overflow in the squares. Math.hypot may differ between engines. */
function length(a: number, b: number): number {
  const largest = Math.max(Math.abs(a), Math.abs(b));
  if (largest === 0) return 0;
  const p = a / largest;
  const q = b / largest;
  return largest * Math.sqrt(p * p + q * q);
}

/** Smaller parts of a gradient cannot be seen or are rounding errors, so their signs are ignored. */
const noise = (firstGradient: number) => 1e-9 * firstGradient + 1e-12;
/** Relative difference up to which two sizes count as equal. 500 steps then change it by 0.05%. */
const SAME = 1e-6;
const CYCLE = 10;

function turns(before: number, now: number, floor: number): boolean {
  return Math.min(Math.abs(before), Math.abs(now)) > floor && before > 0 !== now > 0;
}

const keeps = (before: number, now: number) =>
  Math.abs(Math.abs(now) - Math.abs(before)) <= SAME * Math.abs(before);

/**
 * Whether steps of this size keep or enlarge a part of the gradient instead of shrinking it. Near a
 * point the surface is close to a parabola with the curvatures k1 and k2 along two directions, and a
 * step multiplies the part of the gradient along each by 1 - lr k. The part shrinks only if that is
 * between -1 and 1. A step above 2/k makes it grow, and so does a negative k, as on a saddle. Either
 * can stay hidden for many steps while the other part is larger.
 *
 * The curvatures are taken at the last point and at the stationary point that is closest to it: in
 * the valley they grow on the way to the minimum, so a step can be short enough here and too long
 * there.
 */
function holds(
  { x, y, gx, gy, firstGradient }: GradientDescentState,
  { surface, lr }: GradientDescentConfig,
): boolean {
  const { point } = target(surface, x, y);
  return [[x, y] as const, point].some((at) => {
    const [a, b, c] = curvature(surface, ...at);
    // Eigenvalues and one eigenvector (u, v) of the matrix [a b; b c].
    const half = (a - c) / 2;
    const root = length(half, b);
    const middle = (a + c) / 2;
    const [u, v] = half >= 0 ? [half + root, b] : [b, root - half];
    const size = length(u, v) || 1;
    const parts: [curvature: number, part: number][] =
      b === 0
        ? [
            [a, gx],
            [c, gy],
          ]
        : [
            [middle + root, (gx * u + gy * v) / size],
            [middle - root, (gy * u - gx * v) / size],
          ];
    return parts.some(
      ([k, part]) => Math.abs(part) > noise(firstGradient) && Math.abs(1 - lr * k) >= 1,
    );
  });
}

export const gradientDescent: Kernel<GradientDescentConfig, GradientDescentState> = {
  id: "PL-04",
  version: "1.1.0",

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
      keptX: 0,
      keptY: 0,
    };
  },

  step(state, { surface, lr, steps }) {
    const x = state.x - lr * state.gx;
    const y = state.y - lr * state.gy;
    const next = evaluate(surface, x, y);
    const floor = noise(state.firstGradient);
    const turnsX = turns(state.gx, next.gx, floor) ? state.turnsX + 1 : 0;
    const turnsY = turns(state.gy, next.gy, floor) ? state.turnsY + 1 : 0;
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
        keptX: turnsX && keeps(state.gx, next.gx) ? state.keptX + 1 : 0,
        keptY: turnsY && keeps(state.gy, next.gy) ? state.keptY + 1 : 0,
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

  summary(state, config, failed) {
    const { step, x, y, loss, firstLoss } = state;
    const { point, distance } = target(config.surface, x, y);
    const behaviour = describe(state, config, failed);
    return {
      step,
      x,
      y,
      firstLoss,
      loss,
      gradient: length(state.gx, state.gy),
      behaviour,
      // The steps became small, but not for good: see `holds`.
      hidden: behaviour === "undecided" && isSmall(state) ? "part-does-not-shrink" : null,
      // Kind of the stationary point that the last point is close to, whatever the path did.
      near: distance <= NEAR ? classify(config.surface, ...point) : null,
    };
  },
};

const isSmall = ({ gx, gy, firstGradient }: GradientDescentState) =>
  length(gx, gy) <= firstGradient / 10;

function describe(
  state: GradientDescentState,
  config: GradientDescentConfig,
  failed: boolean,
): Behaviour {
  const { loss, firstLoss, firstGradient, mostTurns, keptX, keptY } = state;
  const gradient = length(state.gx, state.gy);
  if (failed) return "grows";
  if (firstGradient === 0) return "stationary";
  if (Math.max(keptX, keptY) >= CYCLE) return "cycles";
  const grew = gradient > firstGradient * (1 + SAME);
  if (grew && (loss > firstLoss || config.surface === "saddle")) return "grows";
  if (isSmall(state) && !holds(state, config)) {
    return mostTurns >= 3 ? "oscillates-shrinks" : "shrinks";
  }
  return "undecided";
}
