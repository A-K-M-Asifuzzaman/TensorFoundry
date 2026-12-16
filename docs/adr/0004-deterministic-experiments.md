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
During P00, Python and JavaScript (Node.js 25) produced the same first five integers for seeds 0 and 42. During P00-C01 both languages also matched on 10,000 values for five seeds; the digests are in [document 09](../planning/09-PILOT-LAB-SPECIFICATIONS.md). P01 repeated the digests in Chromium, Firefox and WebKit.

P02 tested replay. A stochastic kernel ran 100 steps in a Web Worker and was sent to 100 random steps, to step 0 and to stored snapshots. Every state and every random stream equalled the first run bit for bit, in Node.js 26.15, Chromium 160, Firefox 162 and WebKit 27.2, each compared with itself. The same test fails if the streams are not restored, or if the second value of the Box-Muller method is kept outside the state. PL-04 uses only `+ - * /` and the square root, which IEEE 754 fixes; it agrees with the Python reference within 1e-10 in all of them. Bit equality between engines is not promised for `exp`, `log`, `sin` and `cos`.

The three streams start from the first twelve outputs of splitmix32, four each for data, initialization and shuffling. Python computes the same states separately. The streams are not proven to never overlap; with 2^128 - 1 states, an overlap within a laboratory's few thousand draws is not a practical concern.

## Revisit when
Cross-browser differences change a lesson's conclusion. The first remedy is a better-conditioned example, and the second is a project version of the function involved.
