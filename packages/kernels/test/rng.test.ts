import { describe, expect, it } from "vitest";
import vectors from "../../../reference/rng-vectors.json";
import { Rng } from "../src/rng";

/** SHA-256 over big-endian values. The writer fixes the byte order, so the machine does not matter. */
async function digest(seed: number, count: number): Promise<string> {
  const rng = new Rng(seed);
  const bytes = new DataView(new ArrayBuffer(4 * count));
  for (let i = 0; i < count; i++) bytes.setUint32(4 * i, rng.u32(), false);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.buffer));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("published vectors", () => {
  it.each(Object.entries(vectors.firstValues))("seed %s starts as published", (seed, expected) => {
    const rng = new Rng(Number(seed));
    expect(expected.map(() => rng.u32())).toEqual(expected);
  });

  it.each(Object.entries(vectors.sha256))(
    "seed %s gives the published digest",
    async (seed, hash) => {
      expect(await digest(Number(seed), vectors.count)).toBe(hash);
    },
  );
});

describe("uniform", () => {
  it("is the same sequence divided by 2^32, without rounding", () => {
    const whole = new Rng(42);
    const unit = new Rng(42);
    for (let i = 0; i < 10_000; i++) {
      const u = unit.uniform();
      expect(u * 2 ** 32).toBe(whole.u32());
      expect(u >= 0 && u < 1).toBe(true);
    }
  });

  it.each([
    [0, 0],
    [0xffffffff, 1 - 2 ** -32],
  ])("maps the extreme value %d to %d", (raw, expected) => {
    class Fixed extends Rng {
      override u32() {
        return raw;
      }
    }
    expect(new Fixed(0).uniform()).toBe(expected);
  });
});

describe("seeds", () => {
  it.each([-1, 2 ** 32, 0.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects %d", (seed) => {
    expect(() => new Rng(seed)).toThrow(RangeError);
  });

  it.each(["42", null, undefined, 42n])("rejects a value that is not a number: %s", (seed) => {
    expect(() => new Rng(seed as unknown as number)).toThrow(RangeError);
  });

  it("keeps generators independent of each other", () => {
    const alone = new Rng(1);
    const expected = [alone.u32(), alone.u32()];
    const first = new Rng(1);
    const other = new Rng(2);
    const mixed = [first.u32(), other.u32(), first.u32()];
    expect([mixed[0], mixed[2]]).toEqual(expected);
  });
});

it("fails on purpose, to prove that the gate blocks a merge", () => {
  expect(1).toBe(2);
});
