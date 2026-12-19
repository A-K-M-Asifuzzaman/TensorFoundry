import { curvature, evaluate, type GradientDescentConfig } from "@tensorfoundry/kernels";

/**
 * Which statements about a run are true. Texts are in explanation-engine.ts; the reasons and the
 * complete truth table are in docs/laboratory-development.md.
 *
 * On three surfaces one step multiplies a coordinate by a factor that follows from the formula, so
 * the statement holds for a run of any length: no number of steps has to be waited for. In the valley
 * there is no such factor. There a statement only reports what the named steps did.
 *
 * quadratic   y -> (1 - 25 lr) y        x -> (1 - lr) x
 * saddle      y -> (1 + lr) y           x -> (1 - lr) x
 * two-minima  x -> (1 - lr (x^2 - 1)) x y -> (1 - lr) y
 * valley      df/dy = 10 (y - x^2) has opposite signs on the two sides of the floor y = x^2
 *
 * A point can also lie on the floor itself, where df/dy is 0 and has no sign. Then neither "stayed
 * on one side" nor "every step crossed" is literally true, so such a run has a sentence of its own
 * ("floor"). Each sentence is checked literally by reference/tf_reference/statements.py.
 */
export type StatementId =
  | "still"
  // quadratic
  | "y-idle"
  | "y-smooth"
  | "y-once"
  | "y-flip-shrink"
  | "y-flip-keep"
  | "y-flip-grow"
  // saddle
  | "ridge-in"
  | "away"
  | "both-shrink"
  | "x-flip"
  // two minima
  | "ridge"
  | "same-side"
  | "lands"
  | "jump-over"
  | "jump-keep"
  | "jump-grow"
  // valley
  | "one-side"
  | "floor"
  | "cross-shrink"
  | "cross-keep"
  | "cross-some"
  | "overflow";

export interface Run {
  readonly config: GradientDescentConfig;
  /** Every computed position, from the start to the last finite step. */
  readonly path: readonly { readonly x: number; readonly y: number }[];
  /** A number became too large and the run ended there. */
  readonly overflow: boolean;
}

export interface Verdict {
  /** The statement that explains the run. */
  readonly answer: StatementId;
  /** Statements that are also true, or not clearly false, for this run. Never offered as wrong. */
  readonly alsoTrue: readonly StatementId[];
}

/** All statements for a surface, in the order in which they are shown. */
export const STATEMENTS = {
  quadratic: [
    "still",
    "y-idle",
    "y-smooth",
    "y-once",
    "y-flip-shrink",
    "y-flip-keep",
    "y-flip-grow",
  ],
  saddle: ["still", "ridge-in", "away", "both-shrink", "x-flip"],
  "two-minima": ["still", "ridge", "same-side", "lands", "jump-over", "jump-keep", "jump-grow"],
  valley: ["still", "one-side", "floor", "cross-shrink", "cross-keep", "cross-some", "overflow"],
} as const satisfies Record<GradientDescentConfig["surface"], readonly StatementId[]>;

/** 25 * 0.04 and 25 * 0.08 are exactly 1 and 2 as decimals; rounding may miss them by an ulp. */
const same = (a: number, b: number) => Math.abs(a - b) < 1e-12;

/** Two sizes are compared as the learner reads them: with four digits. */
const shown = (v: number) => Number(v.toPrecision(4));

export function judge(run: Run): Verdict {
  const { surface, x0, y0, lr } = run.config;
  const start = evaluate(surface, x0, y0);
  const still = start.gx === 0 && start.gy === 0;
  const only = (answer: StatementId, ...alsoTrue: StatementId[]): Verdict => ({ answer, alsoTrue });

  switch (surface) {
    case "quadratic": {
      // With y = 0 it is not clearly wrong to say that a step takes y to 0.
      if (still) return only("still", "y-once");
      if (y0 === 0) return only("y-idle", "y-once");
      const k = 25 * lr;
      if (same(k, 1)) return only("y-once");
      if (same(k, 2)) return only("y-flip-keep");
      if (k < 1) return only("y-smooth");
      return only(k < 2 ? "y-flip-shrink" : "y-flip-grow");
    }
    case "saddle":
      if (still) return only("still");
      return only(y0 === 0 ? "ridge-in" : "away");
    case "two-minima": {
      if (still) return only("still", "lands", "same-side", "ridge");
      if (x0 === 0) return only("ridge", "lands");
      // The first step decides: below the size where the factor is 0 it is positive from then on,
      // and above the size where it is -1 it only gets lower.
      const x1 = x0 - lr * start.gx;
      if (x1 === 0) return only("lands");
      if (x1 > 0 === x0 > 0) return only("same-side");
      if (x1 === -x0) return only("jump-keep");
      return only(Math.abs(x1) < Math.abs(x0) ? "jump-over" : "jump-grow");
    }
    case "valley": {
      if (still) return only("still", "one-side", "floor");
      const seen = floorCrossings(run);
      const steps = seen.to - seen.from + 1;
      const also: StatementId[] = [];
      let observed: StatementId;
      if (seen.touches > 0) {
        // A point on the floor. "Every step crossed" is false: the step onto the floor did not.
        // "One side" and "some crossed" are false only if the path clearly says so.
        observed = "floor";
        if (!(seen.below && seen.above)) also.push("one-side");
        if (seen.crossings > 0 || (seen.below && seen.above)) also.push("cross-some");
      } else {
        observed =
          seen.crossings === 0
            ? "one-side"
            : seen.crossings < steps
              ? "cross-some"
              : shown(seen.after) < shown(seen.before)
                ? "cross-shrink"
                : "cross-keep";
        // If the two sizes hardly differ, neither of the two sentences is clearly wrong.
        if (seen.crossings === steps && Math.abs(seen.after - seen.before) < 1e-3 * seen.before) {
          also.push(observed === "cross-keep" ? "cross-shrink" : "cross-keep");
        }
      }
      return run.overflow ? only("overflow", observed, ...also) : only(observed, ...also);
    }
  }
}

export interface FloorCrossings {
  /** The steps that the question names. */
  readonly from: number;
  readonly to: number;
  /** How many of them went from one side of the floor y = x^2 to the other. */
  readonly crossings: number;
  /** How many of the points before, between and after them lie on the floor (df/dy is 0). */
  readonly touches: number;
  /** Some of these points lie below the floor, some above it. */
  readonly below: boolean;
  readonly above: boolean;
  /** Size of df/dy before the first and after the last of them. */
  readonly before: number;
  readonly after: number;
}

/** Below this size the sign of a computed df/dy can be a rounding error, so it counts as 0. */
export const FLOOR_ZERO = 1e-9;

/**
 * Looks at the last ten steps before df/dy is below 1e-9, or at all steps if there are fewer. Later
 * steps differ only by rounding, so the sign of df/dy there says nothing about the method. A point
 * whose df/dy is that small lies on the floor: it is on neither side.
 */
export function floorCrossings({ path }: Run): FloorCrossings {
  const slopes = path.map((p) => evaluate("valley", p.x, p.y).gy);
  const side = (v: number) => (Math.abs(v) > FLOOR_ZERO ? Math.sign(v) : 0);
  const clear = slopes.findLastIndex((v) => side(v) !== 0);
  const to = clear > 0 ? clear : path.length - 1;
  const from = Math.max(1, to - 9);
  const part = slopes.slice(from - 1, to + 1).map(side);
  const crossings = part.slice(1).filter((v, i) => v * (part[i] as number) < 0).length;
  return {
    from,
    to,
    crossings,
    touches: part.filter((v) => v === 0).length,
    below: part.includes(-1),
    above: part.includes(1),
    before: Math.abs(slopes[from - 1] as number),
    after: Math.abs(slopes[to] as number),
  };
}

/** The largest second derivative in any direction at a point. */
export function steepest(surface: GradientDescentConfig["surface"], x: number, y: number): number {
  const [a, b, c] = curvature(surface, x, y);
  return (a + c) / 2 + Math.hypot((a - c) / 2, b);
}

/** The answer and three statements that are false for this run, in the fixed order. */
export function choicesFor(run: Run): { answer: StatementId; shown: readonly StatementId[] } {
  const { answer, alsoTrue } = judge(run);
  const all: readonly StatementId[] = STATEMENTS[run.config.surface];
  const place = all.indexOf(answer);
  const wrong = all
    .filter((id) => id !== answer && !alsoTrue.includes(id))
    .sort((a, b) => Math.abs(all.indexOf(a) - place) - Math.abs(all.indexOf(b) - place))
    .slice(0, 3);
  return { answer, shown: all.filter((id) => id === answer || wrong.includes(id)) };
}

/** The predictions that a learner can choose, in the order in which they are offered. */
export const PREDICTIONS = [
  "shrinks",
  "oscillates-shrinks",
  "cycles",
  "grows",
  "stationary",
] as const;
export type PredictionId = (typeof PREDICTIONS)[number];
export type Observed = PredictionId | "undecided";

export interface StepEvidence {
  /** What the executed steps did, in the words of a prediction, or "undecided". */
  readonly observed: Observed;
  /** Number of executed steps, from the start to the last finite point. */
  readonly steps: number;
  /** Length of the last executed step as a part of the first. Null if the first did not move. */
  readonly ratio: number | null;
  /**
   * The steps became much shorter, but at the last point one direction of the next steps does not
   * shrink at this learning rate. A statement about later steps, so nothing is concluded from it.
   */
  readonly hidden: boolean;
  /** Each prediction is true, false or not settled (null) by the executed steps. */
  readonly truth: Readonly<Record<PredictionId, boolean | null>>;
}

/** Part of the first step up to which the last counts as "much shorter" (lesson copy). */
const SHORT = 0.1;
/** Relative margin around each threshold, inside which float64 rounding could decide the side. */
const MARGIN = 1e-9;
/** Relative change up to which a zigzag keeps its size: within it, and outside the looser one. */
const KEPT = 1e-6;
const NOT_KEPT = 2e-5;

/** Stationary points of each surface, where the steps of a run can come to rest. */
const STATIONARY: Record<GradientDescentConfig["surface"], readonly (readonly [number, number])[]> =
  {
    quadratic: [[0, 0]],
    valley: [[1, 1]],
    saddle: [[0, 0]],
    "two-minima": [
      [-1, 0],
      [0, 0],
      [1, 0],
    ],
  };

/**
 * Whether a later step can keep or enlarge one part of the gradient. Near a point the surface is
 * close to a parabola with curvatures k along two directions, and a step multiplies the part along
 * each by 1 - lr k, which shrinks it only between -1 and 1. Checked at the last point and at the
 * stationary point nearest to it, because in the valley the curvature grows on the way there.
 */
function unstable(run: Run, firstGradient: number): boolean {
  const { surface, lr } = run.config;
  const last = run.path.at(-1) as Run["path"][number];
  const { gx, gy } = evaluate(surface, last.x, last.y);
  const nearest = STATIONARY[surface].reduce((a, b) =>
    Math.hypot(last.x - b[0], last.y - b[1]) < Math.hypot(last.x - a[0], last.y - a[1]) ? b : a,
  );
  const floor = 1e-9 * firstGradient + 1e-12;
  return [[last.x, last.y] as const, nearest].some(([x, y]) => {
    const [a, b, c] = curvature(surface, x, y);
    const half = (a - c) / 2;
    const root = Math.hypot(half, b);
    const [u, v] = half >= 0 ? [half + root, b] : [b, root - half];
    const size = Math.hypot(u, v) || 1;
    const parts: [number, number][] =
      b === 0
        ? [
            [a, gx],
            [c, gy],
          ]
        : [
            [(a + c) / 2 + root, (gx * u + gy * v) / size],
            [(a + c) / 2 - root, (gy * u - gx * v) / size],
          ];
    return parts.some(([k, part]) => Math.abs(part) > floor && Math.abs(1 - lr * k) >= 1);
  });
}

/**
 * What the executed steps did. A step is the move from one computed point to the next, so a run of
 * n steps has n of them; the gradient at the last point belongs to a step that was not taken and
 * is not used. The sentences are those of the prediction choices and their note: "much shorter"
 * means the last step is at most a tenth of the first, and a zigzag means that one coordinate of
 * the step changes its sign three times in a row. Near a threshold, and when a zigzag is too small
 * to be told from rounding, nothing is concluded.
 */
export function stepEvidence(run: Run): StepEvidence {
  const { path, overflow } = run;
  const p0 = path[0] as Run["path"][number];
  const g0 = evaluate(run.config.surface, p0.x, p0.y);
  const firstGradient = Math.hypot(g0.gx, g0.gy);
  const moves = path.slice(1).map((p, i) => {
    const q = path[i] as Run["path"][number];
    return [p.x - q.x, p.y - q.y] as const;
  });
  const steps = moves.length;
  const truth = (t: Partial<Record<PredictionId, boolean | undefined>>) =>
    Object.fromEntries(PREDICTIONS.map((id) => [id, t[id] ?? null])) as Record<
      PredictionId,
      boolean | null
    >;

  if (firstGradient === 0) {
    const none = { shrinks: false, "oscillates-shrinks": false, cycles: false, grows: false };
    return {
      observed: "stationary",
      steps,
      ratio: null,
      hidden: false,
      truth: truth({ ...none, stationary: true }),
    };
  }
  const lengths = moves.map(([dx, dy]) => Math.hypot(dx, dy));
  const first = lengths[0] ?? 0;
  const last = lengths.at(-1) ?? 0;
  const ratio = first > 0 ? last / first : null;
  if (overflow) {
    // The next step was computed and came out too large for a number: it was longer than any.
    const no = { shrinks: false, "oscillates-shrinks": false, cycles: false, stationary: false };
    return { observed: "grows", steps, ratio, hidden: false, truth: truth({ ...no, grows: true }) };
  }

  const grew = steps >= 2 && last > first * (1 + MARGIN);
  const shrank = steps >= 2 && last < first * (1 - MARGIN);
  const short = steps >= 2 && last <= first * SHORT * (1 - MARGIN);
  const floor = run.config.lr * (1e-9 * firstGradient + 1e-12);
  /** Three sign changes in a row of one coordinate, counted from move `i` on. */
  const flips = (axis: 0 | 1, i: number, tiny: number) =>
    [1, 2, 3].every((k) => {
      const a = moves[i + k - 1]?.[axis];
      const b = moves[i + k]?.[axis];
      return (
        a !== undefined && b !== undefined && a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > tiny
      );
    });
  const anyFlips = (tiny: number) =>
    ([0, 1] as const).some((axis) => moves.some((_, i) => flips(axis, i, tiny)));
  const zigzag = anyFlips(floor);
  const zigzagAtAll = anyFlips(0);
  /** The last four moves of one coordinate change sign and keep their size within `tol`. */
  const kept = (tol: number, tiny: number) =>
    steps >= 4 &&
    ([0, 1] as const).some((axis) => {
      const i = steps - 4;
      if (!flips(axis, i, tiny)) return false;
      const tail = moves.slice(i).map((m) => Math.abs(m[axis]));
      return tail
        .slice(1)
        .every((b, k) => Math.abs(b - (tail[k] as number)) <= tol * (tail[k] as number));
    });
  const cycles = kept(KEPT, floor);
  const maybeKept = kept(NOT_KEPT, 0);
  const hidden = short && unstable(run, firstGradient);

  const observed: Observed = cycles
    ? "cycles"
    : grew
      ? "grows"
      : short && !hidden
        ? zigzag && !maybeKept
          ? "oscillates-shrinks"
          : !zigzagAtAll
            ? "shrinks"
            : "undecided"
        : "undecided";
  const decided = observed !== "undecided";
  return {
    observed,
    steps,
    ratio,
    hidden,
    truth: truth({
      stationary: false,
      grows: grew ? true : shrank && decided ? false : undefined,
      shrinks:
        observed === "shrinks"
          ? true
          : grew || zigzag || observed === "oscillates-shrinks" || cycles
            ? false
            : undefined,
      "oscillates-shrinks":
        observed === "oscillates-shrinks"
          ? true
          : grew || observed === "shrinks" || cycles
            ? false
            : undefined,
      cycles: cycles ? true : decided && !maybeKept ? false : undefined,
    }),
  };
}
