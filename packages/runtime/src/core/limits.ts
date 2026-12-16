/** Default limits of document 07. A laboratory may lower them in its worker. */
export type Limits = {
  readonly steps: number;
  /** Time spent computing new steps, in milliseconds. */
  readonly computeMs: number;
  readonly traceBytes: number;
  /** Bounds the objects that the engine cannot count in bytes. */
  readonly snapshots: number;
  readonly dataPoints: number;
};

export const LIMITS: Limits = {
  steps: 10_000,
  computeMs: 10_000,
  traceBytes: 32 * 1024 * 1024,
  snapshots: 1_000,
  dataPoints: 5_000,
};
