export const ERROR_CODES = [
  "invalid-config", // `field` names the value
  "invalid-message",
  "invalid-transition", // the command is not possible now; nothing changed
  "unknown-kernel",
  "over-limit", // too many data points, or one snapshot larger than the trace may be
  "step-limit",
  "time-limit",
  "not-finite", // `step` is the step that could not be computed
  "kernel-threw",
  "not-reproducible", // a replayed step differs from the first time: the kernel is not pure
  "worker-start",
  "worker-lost",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** A problem as data, so that it can cross a thread and be explained in the learner's language. */
export type RuntimeError = {
  readonly code: ErrorCode;
  readonly message: string;
  readonly field?: string;
  readonly step?: number;
};

export class RuntimeFailure extends Error {
  readonly error: RuntimeError;

  constructor(code: ErrorCode, message: string, more: { field?: string; step?: number } = {}) {
    super(message);
    this.name = "RuntimeFailure";
    this.error = {
      code,
      message: message.slice(0, 300),
      ...more,
      ...(more.field === undefined ? {} : { field: more.field.slice(0, 64) }),
    };
  }
}
