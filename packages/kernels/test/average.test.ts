/** The example at the end of docs/kernel-development.md. reference/tests/test_guide.py compares the text. */
import { expect, it } from "vitest";
import { createStreams } from "../src";
import { average } from "./average";

it("gives the value that the guide prints and Python computes", () => {
  const streams = createStreams(42);
  const config = average.parseConfig({ draws: 20 });
  let state = average.init(config, streams);
  for (let done = false; !done; ) ({ state, done } = average.step(state, config, streams));
  // Adding 20 numbers below 1 in float64 is off by less than 20 * 20 * 2^-53.
  const { average: got } = average.summary(state, config, false);
  expect(Math.abs((got as number) - 0.5434789672377519)).toBeLessThan(5e-14);
});
