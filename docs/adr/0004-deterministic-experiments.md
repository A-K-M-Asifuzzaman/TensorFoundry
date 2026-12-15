# ADR-0004: Deterministic experiments

**Status:** Proposed, 2026-12-15

## Context
Learners must replay and compare runs, and tests must compare browsers with Python. `Math.random()` cannot be seeded. ECMAScript leaves functions such as `Math.exp` [implementation-approximated](https://tc39.es/ecma262/#sec-function-properties-of-the-math-object), so browsers may differ in the last digits.

## Options
| Option | For | Against |
| --- | --- | --- |
| xoshiro128** with splitmix32 seeding | 32-bit operations, same integers in both languages | Two short implementations to maintain |
| PCG or NumPy's PCG64 | Matches NumPy | Needs 64- and 128-bit integers, slow in JavaScript |
| Own exp, log and sin everywhere | Could give bit-exact results across browsers | Slower and more code to prove |

## Decision
Use xoshiro128** with separate streams for data, initialization and shuffling. Promise exact replay on the same browser build, and replay within a stated tolerance elsewhere.

## Evidence
During P00, Python and JavaScript (Node.js 25) produced the same first five integers for seeds 0 and 42. P02 must extend this to long sequences and to all supported browsers.

## Revisit when
Cross-browser differences change a lesson's conclusion. The first remedy is a better-conditioned example, and the second is a project version of the function involved.
