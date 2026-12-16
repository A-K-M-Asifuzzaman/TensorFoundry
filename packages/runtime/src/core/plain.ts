import type { Plain, PlainObject } from "@tensorfoundry/kernels";

function entries(value: object): [string, Plain][] {
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("plain data cannot contain class instances, Map, Set or Date");
  }
  return Object.entries(value as PlainObject);
}

/** A copy that shares nothing with the original. Throws a TypeError for data that is not plain. */
export function deepCopy<T extends Plain>(value: T): T {
  return copy(value) as T;
}

function copy(value: Plain): Plain {
  switch (typeof value) {
    case "number":
    case "string":
    case "boolean":
      return value;
    case "object":
      if (value === null) return value;
      if (value instanceof Float64Array || value instanceof Uint32Array) return value.slice();
      if (Array.isArray(value)) return Array.from(value as readonly Plain[], copy);
      return Object.fromEntries(entries(value).map(([key, v]) => [key, copy(v)]));
    default:
      throw new TypeError(`plain data cannot contain ${typeof value}`);
  }
}

/**
 * Where a number is not finite, as "state.weights[3]", or null. Throws a TypeError for data that is
 * not plain, as `deepCopy` does.
 */
export function findNonFinite(value: Plain, path: string): string | null {
  if (typeof value === "number") return Number.isFinite(value) ? null : path;
  if (typeof value === "string" || typeof value === "boolean" || value === null) return null;
  if (typeof value !== "object") throw new TypeError(`${path} contains ${typeof value}`);
  if (value instanceof Uint32Array) return null;
  if (value instanceof Float64Array) {
    const i = value.findIndex((v) => !Number.isFinite(v));
    return i < 0 ? null : `${path}[${i}]`;
  }
  if (Array.isArray(value)) {
    for (const [i, v] of (value as readonly Plain[]).entries()) {
      const found = findNonFinite(v, `${path}[${i}]`);
      if (found) return found;
    }
    return null;
  }
  for (const [key, v] of entries(value)) {
    const found = findNonFinite(v, `${path}.${key}`);
    if (found) return found;
  }
  return null;
}

/**
 * Size of the content: 8 bytes for a number, 2 for a character, the bytes of an array. Engines add
 * headers, pointers and hidden classes that no page can measure, so this is a lower bound of real
 * memory. `OBJECT` covers part of that.
 */
export function byteSize(value: Plain): number {
  const OBJECT = 32;
  if (typeof value === "string") return 2 * value.length;
  if (typeof value !== "object" || value === null) return 8;
  if (value instanceof Float64Array || value instanceof Uint32Array) {
    return OBJECT + value.byteLength;
  }
  if (Array.isArray(value)) {
    return (value as readonly Plain[]).reduce<number>((sum, v) => sum + byteSize(v), OBJECT);
  }
  return entries(value).reduce((sum, [key, v]) => sum + 2 * key.length + byteSize(v), OBJECT);
}

/** Equality bit for bit: NaN equals NaN, and 0 differs from -0. */
export function sameBits(a: Plain, b: Plain): boolean {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return Object.is(a, b);
  }
  if (a instanceof Float64Array || a instanceof Uint32Array) {
    const same = a instanceof Float64Array ? b instanceof Float64Array : b instanceof Uint32Array;
    return same && sameBits(Array.from(a), Array.from(b as Float64Array));
  }
  if (b instanceof Float64Array || b instanceof Uint32Array) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return (a as readonly Plain[]).every((v, i) => sameBits(v, (b as readonly Plain[])[i] ?? null));
  }
  const left = entries(a);
  const right = new Map(entries(b));
  return (
    left.length === right.size &&
    left.every(([key, v]) => right.has(key) && sameBits(v, right.get(key) ?? null))
  );
}

/**
 * The array buffers inside, to transfer them instead of copying them a second time. Each one is
 * listed once, also if several arrays share it: a list with a buffer twice cannot be sent. Pass
 * everything that goes into one message together.
 */
export function buffersOf(value: Plain): ArrayBuffer[] {
  return [...new Set(allBuffers(value))];
}

function allBuffers(value: Plain): ArrayBuffer[] {
  if (typeof value !== "object" || value === null) return [];
  if (value instanceof Float64Array || value instanceof Uint32Array) {
    return [value.buffer as ArrayBuffer];
  }
  if (Array.isArray(value)) return (value as readonly Plain[]).flatMap(allBuffers);
  return entries(value).flatMap(([, v]) => allBuffers(v));
}
