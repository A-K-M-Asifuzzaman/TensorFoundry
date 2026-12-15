# ADR-0004: Deterministic experiments

**Status:** Accepted, 2026-12-15, by the repository owner. Proposed 2026-12-15. Approval: [P00 acceptance record](../phases/P00-ACCEPTANCE.md#owner-approval).

## Context
Learners must replay and compare runs, and tests must compare browsers with Python. `Math.random()` cannot be seeded. ECMAScript leaves functions such as `Math.exp` [implementation-approximated](https://tc39.es/ecma262/#sec-function-properties-of-the-math-object), so browsers may differ in the last digits.

## Options
| Option | For | Against |
| --- | --- | --- |
| xoshiro128** with splitmix32 seeding | 32-bit operations, same integers in both languages | Two short implementations to maintain |
| PCG or NumPy's PCG64 | Matches NumPy | Needs 64- and 128-bit integers, slow in JavaScript |
| Own exp, log and sin everywhere | Could give bit-exact results across browsers | Slower and more code to prove |

## Decision
Use xoshiro128** with separate streams for data, initialization and shuffling. Every snapshot stores the state of every stream, so that seeking does not change a run. Promise exact replay on the same browser build, and replay within a stated tolerance elsewhere.

## Evidence
During P00, Python and JavaScript (Node.js 25) produced the same first five integers for seeds 0 and 42. During P00-C01 both languages also matched on 10,000 values for five seeds; the digests are in [document 09](../planning/09-PILOT-LAB-SPECIFICATIONS.md). No browser engine has been tested. P01 does that.

## Revisit when
Cross-browser differences change a lesson's conclusion. The first remedy is a better-conditioned example, and the second is a project version of the function involved.
