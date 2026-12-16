import { Rng, type RngState, splitmix32 } from "./rng";

/**
 * Independent random streams of one experiment, so that drawing more data does not change how
 * weights start or in which order samples are visited.
 *
 * The first twelve outputs of splitmix32 for the seed fill the three starting states, four for
 * each stream in the order below. `data` is therefore the published sequence of `new Rng(seed)`.
 * The order is part of the format: add new streams at the end.
 */
export const STREAM_NAMES = ["data", "init", "shuffle"] as const;

export type StreamName = (typeof STREAM_NAMES)[number];
export type Streams = Readonly<Record<StreamName, Rng>>;
export type StreamStates = Readonly<Record<StreamName, RngState>>;

export function createStreams(seed: number): Streams {
  const data = new Rng(seed); // also checks the seed
  const next = splitmix32(seed);
  for (let i = 0; i < 4; i++) next();
  // Successive outputs of splitmix32 differ, so no state can be all zeros.
  const fill = () => Rng.fromState([next() >>> 0, next() >>> 0, next() >>> 0, next() >>> 0]);
  return { data, init: fill(), shuffle: fill() };
}

export function streamStates(streams: Streams): StreamStates {
  return {
    data: streams.data.state(),
    init: streams.init.state(),
    shuffle: streams.shuffle.state(),
  };
}

/** @param states checked completely; exactly the three streams must be present */
export function restoreStreams(states: unknown): Streams {
  if (typeof states !== "object" || states === null) throw new RangeError("no stream states");
  const found = states as Record<StreamName, unknown>;
  if (Object.keys(found).sort().join() !== [...STREAM_NAMES].sort().join()) {
    throw new RangeError(`stream states must be exactly ${STREAM_NAMES.join(", ")}`);
  }
  return {
    data: Rng.fromState(found.data),
    init: Rng.fromState(found.init),
    shuffle: Rng.fromState(found.shuffle),
  };
}
