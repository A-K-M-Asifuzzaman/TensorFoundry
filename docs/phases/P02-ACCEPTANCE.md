# P02 acceptance record

**Phase:** numerical kernel and experiment runtime. **Date:** 2026-12-16. **Author:** Claude (Opus 5.5). **Reviewer:** Gemini, [P02-R01](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/6#issuecomment-7758946975), accept with conditions, and [P02-R02](P02-R02-FINAL-INDEPENDENT-AUDIT.md), accept. **Approver:** repository owner. **Pull request:** [#6](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/6).

**State: accepted on 2026-12-16.** The final independent audit [P02-R02](P02-R02-FINAL-INDEPENDENT-AUDIT.md) of commit `77efa99` gave ACCEPT with no open technical blocker, and the owner approved P02 and its merge into `dev`.

## Acceptance by the owner

Decided by the repository owner on 2026-12-16:

| Decision | Meaning |
| --- | --- |
| P02 is accepted | Findings F01, F02, F03, F04 and F06 are closed. Pull request #6 may be merged into `dev` |
| Astro with React is the framework after Next.js | It is introduced in the separate phase [P02-M01](../planning/19-IMPLEMENTATION-ROADMAP.md#framework-migration), which must also correct F05. ADR-0001 stays in force until that phase is accepted |
| **The scope of acceptance is changed** | The roadmap asked that a second person can add a kernel using only the guide. **No person has done this, and the criterion has not passed.** The owner accepts the kernels EX-01 and EX-02, added by an AI agent, as the technical demonstration for P02. The trial by a person must now happen before the first laboratory of P06 |
| Still required | Measurements on a real phone by the end of P04; a test with a screen reader by a person before any public release |

## About this record

This page is the record that was audited, with the evidence of commit `33b24cc`. Corrected since then: the acceptance list, the known limitations, and notes marked **P02-C01**. The current counts, times and checks are in [P02-C01](P02-C01-REMEDIATION.md#checks), on commit `87abd78`.

## Acceptance list

From the [roadmap](../planning/19-IMPLEMENTATION-ROADMAP.md#p02-numerical-kernel-and-experiment-runtime).

| Criterion | Result | Evidence |
| --- | --- | --- |
| Run, pause, step, seek, cancel, export and import work in a test page | Met | 13 page tests in each of three engines, also with the keyboard alone |
| The restore test passes, and fails without the generator's state | Met | [Below](#replay) |
| PL-04 passes all references | Met | [Below](#pl-04) |
| Replay is exact on one build, and in tolerance across three engines | Met | [Below](#replay) |
| Imported records are fuzz tested | Met | [Below](#hostile-input) |
| A hung worker is terminated | Met | Replaced after about 510 ms in three engines |
| No main-thread task over 50 ms | Met in Chromium | 0 such tasks. Firefox and WebKit do not report tasks; their longest pause between page timers was 4.0 ms |
| Trace within 32 MB | Met | At most 24.3 MB in the largest run. Stored values only; [see the limits](#known-limitations) |
| Guide to writing a kernel; ADR-0004 updated | Met | [Guide](../kernel-development.md), [ADR-0004](../adr/0004-deterministic-experiments.md) |
| A second person can add a kernel using only the guide | **Not met as written; moved to P06 by the owner** | An AI agent did it in the audit, without a change in the core of the runtime. No person has tried. [Decision](#acceptance-by-the-owner) |
| The same laboratory page measured in Next.js and Astro | Met | [Comparison](../benchmarks/P02-FRAMEWORK-COMPARISON.md) |
| Gemini review and owner approval | Met | [P02-R02](P02-R02-FINAL-INDEPENDENT-AUDIT.md): ACCEPT; owner's approval of 2026-12-16 |

## Findings of the P01 audit

| Finding | What changed | Proof |
| --- | --- | --- |
| F01, major: shallow clone | The secret scan fails in a shallow clone. Only `--allow-shallow` permits it, for the self-test | Self-test |
| F02, major: browser calls in kernel code | Kernels are compiled without DOM types, and a checker asks the compiler what each name means. A second test runs them with clock, network and randomness replaced by functions that throw | Self-test plants `window`, `document`, `Math.random()` and others |
| F03: skipped tests shown as passed | `SKIP` is printed and counted. The new CI job `reference` runs all 7 tests and fails on a skip | 7 passed, 0 skipped |
| F04: generator is not for security | Said in both sources, the development guide and the kernel guide | - |
| F05: focused and skipped tests, stray Python | All three are refused, locally and in CI. The list of allowed skips is empty | Self-test |
| F06, note: size report | The comparison measures the real transfer in a clean browser, with inline scripts and the worker. A regression limit follows in P04 | [Comparison](../benchmarks/P02-FRAMEWORK-COMPARISON.md#downloads) |
| F07, note: streams, `trailingSlash` | Generator state and three streams exist. `trailingSlash` is for P04, with the first lesson pages | ADR-0004 |

## What was built

| Part | Holds |
| --- | --- |
| `packages/kernels` | Generator with saved state, three streams, the kernel contract, PL-04 |
| `packages/runtime/src/core` | State machine, experiment, trace, messages, prediction gate, record. No browser, no framework |
| `packages/runtime/src/browser` | `serve()` in the worker and `Session` on the page |
| `packages/lab-ui` | A plain, functional laboratory for tests. It is not the design of P03 and is not in the site |
| `reference` | PL-04 and the streams in Python, written separately |

Public contracts, each with a version: the kernel interface, the messages between page and worker, the snapshot `tf-snapshot/1` and the record `tf-experiment/1`. [Document 07](../planning/07-LABORATORY-ENGINE.md) describes them as built.

## PL-04

| Comparison | Result |
| --- | --- |
| Published example: f = (x² + 25y²)/2 from (5, 1), learning rate 0.07, 20 steps | x = 1.171194, y = 0.003171, loss 0.685974, as in document 09 |
| 20 cases on four surfaces against the Python reference | Within the tolerance at every step |
| 200 runs on the quadratic against the closed form in exact fractions | Within the tolerance |
| 80 gradients against exact values, and against central differences | Central differences agree within 1e-6 |
| 1,000 generated runs | The kernel's statements about the behaviour agree with the computed path |

**P02-C01:** the audit showed that these statements claimed too much: three runs were called converging and were not. Version 1.1.0 describes only what was observed, and is tested by [continuing the runs](P02-C01-REMEDIATION.md#f03-what-the-laboratory-says).

The tolerance is `1e-10 · |reference| + 1e-14 · size`. The first part is the one of document 09. The second is needed near zero, where a relative error means nothing. Tested as well: learning rates at and above 2/L, starts on a saddle and at a minimum, and overflow, which ends the run and keeps the last finite step.

## Replay

A small stochastic kernel that exists only for tests uses all three streams and a cached normal value. It ran 100 steps, then jumped to 100 random steps, to step 0 and to the stored snapshots.

- Every state, every stream and every later step equalled the first run **bit for bit**, with room for 1,000, 12, 3 and 1 snapshots.
- The same holds through real workers in Chromium, Firefox and WebKit, each compared with itself.
- The test **fails** if the streams are not restored, and if the cached value is kept outside the state.
- A replayed step that differs from the first time ends with `not-reproducible` instead of a silent wrong value.

## Cancelling and old answers

Every message carries a run and a request number. Tests with random orders of commands (6 seeds, 400 commands each) and with real workers check that an answer from an old run, an old request or a replaced worker never reaches the page. The self-test removes this check, and the tests notice. **P02-C01:** that was true for runs, but not for requests of the same run. Both are planted now.

## Hostile input

| Input | Amount | Result |
| --- | --- | --- |
| Damaged record files | 20,000 | Refused with a reason, or read as a valid record |
| Random JSON | 10,000 | The same |
| Random messages to the worker | 10,000 | Refused |

Files over 1 MB are refused before they are parsed. Unknown fields are refused. An imported summary is shown as not verified until the run is computed again, and an unknown kernel version can only be read. The fuzz tests use fixed seeds, so a failure can be repeated; they do not search for new cases over time.

**P02-C01:** the audit found that a repeated name was accepted with its last value. It is refused now, and so are names such as `constructor`.

## Performance

`computed` by `pnpm --filter @tensorfoundry/runtime bench` on an Apple M3 Pro with 18 GB and macOS 27.2.1, in browsers without a window.

| | Chromium 160 | Firefox 162 | WebKit 27.2 | Limit |
| --- | --- | --- | --- | --- |
| 5,000 steps, with drawing | 1.12 s | 1.45 s | 1.68 s | 10 s |
| Longest chunk of work | 20.2 ms | 21.0 ms | 20.0 ms | About 20 ms |
| Longest pause between page timers | 5.5 ms | 1.0 ms | 4.0 ms | |
| Main-thread tasks over 50 ms | 0 | Not reported | Not reported | 0 |
| Pause: median, longest | 15, 24.7 ms | 12, 22 ms | 16, 26 ms | 100 ms |
| Cancel: longest | 26.6 ms | 21 ms | 27 ms | 500 ms |
| Seek: median | 16.7 ms | 8 ms | 17 ms | |
| Stuck worker replaced: median | 513 ms | 510 ms | 512 ms | 500 ms, then replaced |

| Trace | Snapshots | Stored values |
| --- | --- | --- |
| 5,000 steps | 626, every 8 steps | 5.0 MB |
| 10,000 steps with 5,000 data points | 626, every 16 steps | 24.3 MB |

**Measured:** everything above. **Not measured:** phones, slow laptops, and the memory that a browser adds to the stored values. No statement about phones is made before P04.

## Checks

| Command | Local | CI, [run 49698377141](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/49698377141) |
| --- | --- | --- |
| `pnpm check` | exit 0; 40 of 40 deliberate planning errors rejected | success |
| `pnpm test` | 104 kernel, 196 runtime and 47 Python tests passed | success |
| `pnpm test:reference` | 7 passed, 0 skipped | success |
| `pnpm test:e2e` | 312 kernel, 660 runtime, 33 laboratory and 12 site tests passed in three engines | success |
| `pnpm build` | 18 files, 0 problems | success |
| `pnpm check:deps` | No high or critical; 3 moderate, [explained below](#security) | success |
| `pnpm check:secrets` | No leaks in the full history | success |
| `pnpm self-test` | 61 planted faults noticed, 0 problems, 4 min 56 s | success |
| `codeql` | Not run locally | success |

The output of the production site is unchanged: the test page, the worker and the comparison are not in it.

Two defects were found in the last full run and corrected in `33b24cc`. Both have a test that fails on the old code in three engines.

- After an import, the page compared the file for a moment with the run that was already on the screen. The old test passed only because it caught that moment. Now only a run that starts after the import can verify a file.
- With a start exactly on the saddle, the page said "It does not move" before the learner had predicted. No behaviour is described at step 0 now.

After the correction, 20 repetitions of all page tests passed: 660 of 660.

## Security

- No high or critical vulnerability is known in any package. Three moderate ones are in `css-what`, which Astro brings in through `svgo`. It runs only while the comparison is built, and leaves with that folder.
- Records and messages are checked field by field and never shown as HTML. A record has no name, account, date or free text.
- The worker runs only code of this project. Learner code is P09.
- The generator is used for experiments only.

## New dependencies

| Package | Version | Needed for |
| --- | --- | --- |
| `vite` | 8.4.2 | Serves the test page and the measurements. Vitest already used it |
| `numpy`, `scipy`, `scikit-learn` | 2.5.5, 1.18.1, 1.10.0 | The full reference run, in their own group. Document 09 was made with them |
| `astro`, `@astrojs/react` | 7.5.1, 7.1.10 | The comparison only. They leave with its folder |

## Differences from the plan

| Change | Reason |
| --- | --- |
| One `state` message instead of `progress` and `done` | The status inside says which it is. Two messages could contradict each other |
| Snapshots also hold the events of their step | Otherwise a seek shows the values but not which line of code ran |
| Phone timing of PL-06, PL-22 and PL-24 is moved to P04 | The owner excluded other laboratories from P02 |
| The gradient-check error of PL-24 is compared with its tolerance, not its digits | It is rounding noise: 2.4e-11 on Linux and 2.6e-11 on Apple silicon, with a limit of 1e-6. All other 62 published lines are identical |
| PL-04 asks for a choice, not for a sketch of the path | The sketch needs the drawing surface of P03 |
| ADR-0004 was edited after its acceptance | Only evidence was added, as the owner asked. The decision is the same |

## Known limitations

- **No person has added a kernel with the guide.**
- **No person has used the page with a screen reader.** axe found no violation in three states of the page, and it finds only part of the problems.
- The 32 MB limit counts stored values. Browsers add memory that a page cannot measure.
- Bit equality between engines is promised for `+ - * /` and the square root only.
- A single step cannot be interrupted. If one takes longer than 500 ms, Cancel replaces the worker, and only the charted values remain.
- If a run ended because its worker was replaced, earlier steps can no longer be opened.
- The purity checker is made for mistakes, not for an attacker.
- Playwright's WebKit is not Safari on a phone.

## For the auditor

Reproduce; do not rely on this page. Do not change code, and do not merge.

1. Clone the branch to a new folder and run every command of the [development guide](../development.md). Compare the counts above.
2. Write PL-04 again from [document 09](../planning/09-PILOT-LAB-SPECIFICATIONS.md#pl-04-gradient-descent-on-surfaces) without looking at the kernel or the reference. Compare cases of your own, with learning rates close to 2/L.
3. **Add a kernel with only the [guide](../kernel-development.md)**, such as a one-dimensional random walk. Note every place where you had to read other code. Do not commit it.
4. Break the replay in your own way: leave a value out of the state, change one number of a snapshot, use `Date.now()` through a trick. Say what was not noticed.
5. Attack the session on the test page (`pnpm --filter @tensorfoundry/lab-ui dev`, also with `?slow`): change settings while a run is being cancelled, seek while it pauses, block the worker.
6. Attack the import with files of your own: deep nesting, very large numbers, repeated keys, `__proto__`, text in other scripts.
7. Build both sites and repeat the [comparison](../benchmarks/P02-FRAMEWORK-COMPARISON.md#how-it-was-measured). Check that they do the same, and challenge the recommendation.
8. Use the laboratory with a keyboard and, if you can, a screen reader.
9. Give each finding a severity, the evidence and the exact location. End with ACCEPT, ACCEPT WITH CONDITIONS or REJECT.

## Rollback

Revert the merge commit on `dev`. The site does not use the new packages yet, nothing is deployed, and no learner has a record file. The `gate` check stays valid, because `ci.yml` and `scripts/gate.py` return together.
