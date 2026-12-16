/**
 * What a kernel may hand out besides its state. The worker checks it before it keeps a step, and the
 * page checks it again in every message, so both sides mean the same by "valid".
 *
 * These functions look at the form. Whether the numbers are finite is the task of `findNonFinite`.
 */
export const MOST_COLUMNS = 64;
const MOST_EVENTS = 1000;
const MOST_TEXT = 200;
const MOST_NAME = 64;

/** What is wrong with a table of names and numbers, or null. Summaries may also contain texts. */
export function valuesProblem(value: unknown, path: string, texts = false): string | null {
  const entries = entriesOf(value);
  if (!entries) return `${path} is not an object`;
  if (entries.length > MOST_COLUMNS) return `${path} has more than ${MOST_COLUMNS} values`;
  for (const [name, v] of entries) {
    if (name.length > MOST_NAME) return `${path} has a name that is too long`;
    const good =
      v === null || typeof v === "number" || (texts && typeof v === "string" && isShort(v));
    if (!good) return `${path}.${name} has a wrong type`;
  }
  return null;
}

/** What is wrong with a list of events, or null. */
export function eventsProblem(value: unknown): string | null {
  if (!Array.isArray(value)) return "events is not a list";
  if (value.length > MOST_EVENTS) return `events has more than ${MOST_EVENTS} entries`;
  for (const [i, event] of (value as unknown[]).entries()) {
    const fields = Object.fromEntries(entriesOf(event) ?? []);
    const { term, line, values } = fields;
    if (Object.keys(fields).sort().join() !== "line,term,values" || !isShort(term, line)) {
      return `events[${i}] needs exactly term, line and values`;
    }
    const problem = valuesProblem(values, `events[${i}].values`);
    if (problem) return problem;
  }
  return null;
}

function entriesOf(value: unknown): [string, unknown][] | null {
  if (typeof value !== "object" || value === null) return null;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null ? Object.entries(value) : null;
}

const isShort = (...texts: unknown[]) =>
  texts.every((text) => typeof text === "string" && text.length <= MOST_TEXT);
