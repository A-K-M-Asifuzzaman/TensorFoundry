import { evaluate, type GradientDescentConfig } from "@tensorfoundry/kernels";

/**
 * The contract of a drawn prediction of the loss, shared by the page that offers the drawing and
 * the storage that reads one back: at most five points, at these steps, from 0 to this loss.
 */
export function drawSteps(steps: number): readonly number[] {
  return [...new Set([0, 0.25, 0.5, 0.75, 1].map((part) => Math.round(part * steps)))];
}

/** The top of the drawing: room above the loss at the start. */
export function drawLimit({
  surface,
  x0,
  y0,
}: Pick<GradientDescentConfig, "surface" | "x0" | "y0">) {
  const start = evaluate(surface, x0, y0).loss;
  return Math.max(10, Math.ceil(Math.max(28, Math.abs(start) * 1.4)));
}
