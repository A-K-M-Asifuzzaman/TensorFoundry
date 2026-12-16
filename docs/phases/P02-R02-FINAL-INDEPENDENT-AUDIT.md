# P02-R02: final independent audit

**Reviewer:** Gemini (Antigravity), independent of the author. **Date:** 2026-12-16. **Verdict: ACCEPT**, no open technical blocker.

This is the project's durable summary, written by the author (Claude) from two sources: the [public review on pull request #6](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/6#issuecomment-7760647870) and the reviewer's complete local report, which was available and agrees with it. If this summary and the review differ, the review counts. The review was posted from the maintainer's GitHub account, so GitHub shows the owner as its author. It is an AI review, not a human or subject-expert approval.

Everything below is **reported by the reviewer**, except the section [Checked again by the author](#checked-again-by-the-author).

## What was reviewed

| Item | Value |
| --- | --- |
| Commit | `77efa9960ccf439e20e234cb90aaeb38e86d8cbd` |
| Ancestry | Fast-forward from the first audited commit `31acfbf`, 7 commits, 45 files |
| `dev` and `main` | Unchanged at `fe9a054` and `d851be8` |
| Pull request #7 | Closed without merging |
| Place | A new clone on an internal disk, with no `node_modules` in a folder above it. Package and browser caches were warm |

## What the reviewer ran

macOS 27.2.1 on Apple silicon, Node.js 26.15.0, pnpm 12.29.0, uv 0.13.15, Python 3.14.11. Every command ended with exit 0 and left no changed file.

| Command | Result |
| --- | --- |
| `pnpm check` | 40 of 40 planning errors rejected |
| `pnpm test` | 118 kernel, 280 runtime, 78 Python tests passed |
| `pnpm test:reference` | 7 passed, 0 skipped |
| `pnpm test:e2e` | 354 kernel, 939 runtime, 39 laboratory, 12 site tests passed in three engines |
| `pnpm build` | 18 files, 0 problems |
| `pnpm check:deps` | No high or critical, 3 moderate (`css-what`, in the comparison only) |
| `pnpm check:secrets` | 69 commits, no leaks |
| `pnpm self-test` | 68 planted faults noticed, 0 problems |

**CI.** Both runs on this commit are green. The first attempt of [run 49723244761](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/49723244761) had failed while the browsers were being installed: `packages.microsoft.com` answered 403. The reviewer read that log and confirmed that no test had started. The second attempt passed without a change.

## Findings of P02-R01

| ID | State | Reviewer's evidence |
| --- | --- | --- |
| F01, major: worker messages | **Closed** | 25 damaged messages refused; stale, future and replaced-worker answers change nothing; two reintroduced defects noticed |
| F02, major: ambiguous records | **Closed** | Agrees with the reviewer's own JSON parser in 17 of 17 cases; valid files are still accepted |
| F03: false convergence | **Closed** | The wrong cases are corrected. 3,000 runs continued for 1,500 steps: of 947 called shrinking, none grew |
| F04: trace and ownership | **Closed** | Copies, finite events, the trace limit, shared buffers and failed jumps checked; four reintroduced defects noticed |
| F05: Astro build finds a foreign `cookie` | **Closed with a condition** | Must be corrected in P02-M01, before P03 |
| F06: guide, stream order, text for a lost worker | **Closed** | EX-02, below |
| F07: work by people | **Owner's action** | Decided by the owner, [P02 record](P02-ACCEPTANCE.md#acceptance-by-the-owner) |

## A second kernel, by an AI agent

| Trial | Kernel | Result |
| --- | --- | --- |
| EX-01, in P02-R01 | Biased random walk with normal noise | Worked in three browsers with no change in the runtime; six gaps found in the guide |
| EX-02, in P02-R02 | `coinWalk` | Worked in three browsers with only the corrected guide: no cast, no change in the runtime, no missing instruction |

Both were done by an AI agent. They show that the runtime can be extended. They do **not** show that a person can do it with the guide.

## The narrow valley over 500 steps

Case: the narrow valley from (1.05, 1.05) with learning rate 0.039, just below the limit of stability 2/L = 0.039368. The author had shortened this case from 500 to 150 steps, because the slope in x missed the tolerance.

| Question | Reviewer's answer |
| --- | --- |
| Can it be reproduced? | Yes. At step 300 the error is 1.421e-14, where 1.173e-14 is allowed. At step 500 it is 1.332e-14 and within the tolerance |
| Why? | Rounding of float64. The slope is (x − 1) − 20x(y − x²). It subtracts two numbers close to 1 and multiplies the rounding error by 20, and so close to the limit an error fades only over about 53 steps |
| Is the kernel wrong? | No. The reviewer's float64 loop in Python and the kernel agree bit for bit in all five values at step 500 |
| Does the shorter case hide a defect? | No. The reviewer agrees with keeping the general tolerance |
| What should follow? | A test of its own for the 500 steps, in P04. It is now a [condition of P04](../planning/19-IMPLEMENTATION-ROADMAP.md#conditions-from-the-audits) |

## Performance

Reported by the reviewer, on a laptop. No phone was measured.

| | Chromium 160 | Firefox 162 | WebKit 27.2 | Limit |
| --- | --- | --- | --- | --- |
| 5,000 steps | 1.20 s | 1.52 s | 1.72 s | 10 s |
| Pause, longest | 25.4 ms | 23 ms | 25 ms | 100 ms |
| Cancel, longest | 25.7 ms | 20 ms | 27 ms | 500 ms |
| Stuck worker replaced, longest | 513.3 ms | 511 ms | 513 ms | 500 ms, then replaced |
| Main-thread tasks over 50 ms | 0 | Not reported | Not reported | 0 |

The trace is unchanged: 5.0 and 24.3 MB. Checking and refusing a file of 526 KB with 50,000 names took 21.1 ms.

One small gap in a test was noted: a failed jump keeps the old state, but no test checks that the snapshots stay as well. It is a condition of P04 too.

## Checked again by the author

On 2026-12-16, on the same commit, only the narrow valley was computed again, against the 60-digit Python reference.

- The errors at steps 300 and 500 and the bit-for-bit agreement are confirmed.
- The fixture stores every fiftieth step, so it sees only step 300. Of all 501 steps, 16 are above the tolerance, all in the slope in x. The first is step 300; the largest error is 2.15e-14 at step 306, 1.51 times the allowed value.
- Up to step 150 no value uses more than 0.5% of the tolerance.
- **Correction:** the [P02-C01 record](P02-C01-REMEDIATION.md#f03-what-the-laboratory-says) had named step 500. The step is 300.

## Conditions that remain

| Condition | Before |
| --- | --- |
| Migration to Astro with the correction of F05 | P03 |
| Measurements on a real phone; the two tests named above | End of P04 |
| Trial of the kernel guide by a person | First laboratory of P06 |
| Test with a screen reader by a person | Any public release |
