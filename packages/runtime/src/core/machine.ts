/**
 * What an experiment can be doing, and which commands it accepts then. The interface and the worker
 * use the same table, so a button that can be pressed is a command that will be accepted.
 */
export const COMMANDS = ["init", "step", "run", "pause", "seek", "reset", "cancel"] as const;
export type Command = (typeof COMMANDS)[number];

const TABLE = {
  /** No experiment yet. */
  idle: ["init"],
  initializing: ["init", "reset", "cancel"],
  /** At step 0, nothing computed yet. */
  ready: ["init", "step", "run", "seek", "reset", "cancel"],
  /** Between two steps. `run` goes on from the step that is shown. */
  paused: ["init", "step", "run", "seek", "reset", "cancel"],
  running: ["init", "pause", "seek", "reset", "cancel"],
  pausing: ["init", "seek", "reset", "cancel"],
  seeking: ["init", "seek", "reset", "cancel"],
  cancelling: ["init", "reset"],
  /** The algorithm finished. A seek back leads to `paused`, and `run` leads here again. */
  completed: ["init", "seek", "reset"],
  /** The states below end a run. Its completed steps can still be looked at with `seek`. */
  stopped: ["init", "seek", "reset"],
  limited: ["init", "seek", "reset"],
  failed: ["init", "seek", "reset"],
  /** The worker was replaced. Only the charted values of completed steps are left. */
  interrupted: ["init", "reset"],
  disposed: [],
} as const satisfies Record<string, readonly Command[]>;

export type Status = keyof typeof TABLE;
export const STATUSES = Object.keys(TABLE) as Status[];

export function can(status: Status, command: Command): boolean {
  return (TABLE[status] as readonly Command[]).includes(command);
}

/** States in which the worker owes an answer. */
export function isBusy(status: Status): boolean {
  return (
    status === "initializing" ||
    status === "running" ||
    status === "pausing" ||
    status === "seeking" ||
    status === "cancelling"
  );
}
