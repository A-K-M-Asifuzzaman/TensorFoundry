/** A configuration was refused. `field` names the control to correct. */
export class ConfigError extends RangeError {
  readonly field: string;

  constructor(field: string, problem: string) {
    super(`${field}: ${problem}`);
    this.name = "ConfigError";
    this.field = field;
  }
}

/** The fields of a plain object with exactly the given keys. */
export function fields<K extends string>(
  value: unknown,
  keys: readonly K[],
): Readonly<Record<K, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ConfigError("config", "must be an object");
  }
  const unknown = Object.keys(value).find((key) => !(keys as readonly string[]).includes(key));
  if (unknown !== undefined) throw new ConfigError(unknown.slice(0, 40), "is not a known field");
  const missing = keys.find((key) => !Object.hasOwn(value, key));
  if (missing !== undefined) throw new ConfigError(missing, "is missing");
  return value as Record<K, unknown>;
}

export function numberIn(value: unknown, field: string, min: number, max: number): number {
  // NaN fails both comparisons, so it is refused as well.
  if (typeof value !== "number" || !(value >= min && value <= max)) {
    throw new ConfigError(field, `must be a number from ${min} to ${max}`);
  }
  return value;
}

export function integerIn(value: unknown, field: string, min: number, max: number): number {
  if (!Number.isInteger(value)) throw new ConfigError(field, "must be a whole number");
  return numberIn(value, field, min, max);
}

export function oneOf<T extends string>(value: unknown, field: string, values: readonly T[]): T {
  const found = values.find((v) => v === value);
  if (found === undefined) throw new ConfigError(field, `must be one of ${values.join(", ")}`);
  return found;
}
