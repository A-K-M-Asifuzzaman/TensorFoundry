/**
 * The project's random generator: xoshiro128** seeded by splitmix32 (ADR-0004).
 *
 * JavaScript bitwise operators and Math.imul work modulo 2^32. They return signed values, so a
 * value leaves this file only after `>>> 0`. Math.random() is forbidden in experiment code.
 *
 * NOT FOR SECURITY. Anyone who sees a few values can compute all later ones. Never use this for
 * passwords, recovery codes, session IDs, join codes, tokens or any other secret. Use
 * crypto.getRandomValues() for those.
 */
const MAX_U32 = 0xffffffff;

/** Everything that decides the next values: four whole numbers from 0 to 2^32 - 1, not all zero. */
export type RngState = readonly [number, number, number, number];

export function isU32(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_U32;
}

function rotl(x: number, k: number): number {
  return (x << k) | (x >>> (32 - k));
}

/** The signed outputs of splitmix32, used only to fill starting states. */
export function splitmix32(seed: number): () => number {
  let counter = seed | 0;
  return () => {
    counter = (counter + 0x9e3779b9) | 0;
    let z = counter;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return z ^ (z >>> 15);
  };
}

export class Rng {
  #a: number;
  #b: number;
  #c: number;
  #d: number;

  /** @param seed a whole number from 0 to 2^32 - 1; anything else throws a RangeError. */
  constructor(seed: number) {
    if (!isU32(seed)) throw new RangeError("seed must be a whole number from 0 to 4294967295");
    // Four successive splitmix32 outputs are all different, so the state can never be all zeros.
    const next = splitmix32(seed);
    this.#a = next();
    this.#b = next();
    this.#c = next();
    this.#d = next();
  }

  /**
   * A generator that goes on exactly where `state()` was taken.
   *
   * @param state checked completely, because it may come from a damaged snapshot
   */
  static fromState(state: unknown): Rng {
    if (!Array.isArray(state) || state.length !== 4 || !Array.from(state).every(isU32)) {
      throw new RangeError("a generator state is four whole numbers from 0 to 4294967295");
    }
    // From all zeros the generator would return zero for ever.
    if (state.every((word) => word === 0)) {
      throw new RangeError("a generator state cannot be all zeros");
    }
    const rng = new Rng(0);
    [rng.#a, rng.#b, rng.#c, rng.#d] = state as unknown as RngState;
    return rng;
  }

  /** A copy of the state. Later draws do not change it, and changing it does not affect draws. */
  state(): RngState {
    return [this.#a >>> 0, this.#b >>> 0, this.#c >>> 0, this.#d >>> 0];
  }

  /** The next value, a whole number from 0 to 2^32 - 1. */
  u32(): number {
    const result = Math.imul(rotl(Math.imul(this.#b, 5), 7), 9) >>> 0;
    const t = this.#b << 9;
    this.#c ^= this.#a;
    this.#d ^= this.#b;
    this.#b ^= this.#c;
    this.#a ^= this.#d;
    this.#c ^= t;
    this.#d = rotl(this.#d, 11);
    return result;
  }

  /** The next value divided by 2^32: at least 0, always below 1, exact in float64. */
  uniform(): number {
    return this.u32() / 4294967296;
  }
}
