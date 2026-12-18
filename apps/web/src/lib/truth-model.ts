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
  valley: ["still", "one-side", "cross-shrink", "cross-keep", "cross-some", "overflow"],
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
      if (still) return only("still", "one-side");
      const seen = floorCrossings(run);
      const steps = seen.to - seen.from + 1;
      const observed: StatementId =
        seen.crossings === 0
          ? "one-side"
          : seen.crossings < steps
            ? "cross-some"
            : shown(seen.after) < shown(seen.before)
              ? "cross-shrink"
              : "cross-keep";
      const also: StatementId[] = [];
      // If the two sizes hardly differ, neither of the two sentences is clearly wrong.
      if (seen.crossings === steps && Math.abs(seen.after - seen.before) < 1e-3 * seen.before) {
        also.push(observed === "cross-keep" ? "cross-shrink" : "cross-keep");
      }
      return run.overflow ? only("overflow", observed, ...also) : only(observed, ...also);
    }
  }
}

export interface FloorCrossings {
  /** The steps that the question names. */
  readonly from: number;
  readonly to: number;
  /** How many of them crossed the floor y = x^2. */
  readonly crossings: number;
  /** Size of df/dy before the first and after the last of them. */
  readonly before: number;
  readonly after: number;
}

/**
 * Looks at the last ten steps before df/dy is below 1e-9, or at all steps if there are fewer. Later
 * steps differ only by rounding, so the sign of df/dy there says nothing about the method.
 */
export function floorCrossings({ path }: Run): FloorCrossings {
  const slopes = path.map((p) => evaluate("valley", p.x, p.y).gy);
  const clear = slopes.findLastIndex((v) => Math.abs(v) > 1e-9);
  const to = clear > 0 ? clear : path.length - 1;
  const from = Math.max(1, to - 9);
  const part = slopes.slice(from - 1, to + 1);
  const crossings = part.slice(1).filter((v, i) => v * Math.sign(part[i] as number) < 0).length;
  return {
    from,
    to,
    crossings,
    before: Math.abs(part[0] as number),
    after: Math.abs(part.at(-1) as number),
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
