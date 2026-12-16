# P02-C01: audit remediation record

**Purpose:** answer the independent audit P02-R01. **Date:** 2026-12-16. **Author:** Claude (Opus 5.5). **Re-audit:** Gemini, [P02-R02](P02-R02-FINAL-INDEPENDENT-AUDIT.md), accept. **Approval:** [P02 record](P02-ACCEPTANCE.md#acceptance-by-the-owner). **Approver:** repository owner. **Pull request:** [#6](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/6).

The rest of this record is kept as it was submitted for the re-audit, with one marked correction under F03.

## Result

**Ready for a targeted re-audit. P02 is not accepted.** F01 to F04 and F06 are corrected and tested. F05 is scheduled as a required part of the migration phase P02-M01. F07 is recorded as it is: no person has added a kernel, and no person has used a screen reader.

## Baseline

| Item | Value |
| --- | --- |
| Audited commit | `31acfbf285f825084cb835fa64c1d3937ddce62c` |
| Verdict | Accept with conditions: 2 major, 4 minor, 1 note ([comment](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/6#issuecomment-7758946975)) |
| Last commit that changes code | `87abd78`. Later commits change documents |
| Final commit and its CI run | In the pull request. A file cannot contain its own commit hash |
| Pushes | Fast-forward only. `main` and `dev` are not changed |
| Workspace | A new clone on the internal disk (119 GB free, SMART status Verified). The external disk of the old checkout is 97% full and does not report its health |

## Register

| ID | Severity | Reproduced | Correction | State |
| --- | --- | --- | --- | --- |
| F01 | Major | Yes | Every worker message is checked completely before any part is used | **Corrected** |
| F02 | Major | Yes | Repeated and reserved names in a record are refused before `JSON.parse` | **Corrected** |
| F03 | Minor | Yes, all three cases | PL-04 1.1.0 describes what was observed and claims no convergence | **Corrected** |
| F04 | Minor | Yes | Events are copied and checked; one limit for the whole trace; each buffer is transferred once | **Corrected** |
| F05 | Minor | Yes, with a decoy package `cookie` in the folder above the clone: the build fails with it and passes without | None in this pull request. Required correction of [P02-M01](../planning/19-IMPLEMENTATION-ROADMAP.md#framework-migration) | **Open, scheduled** |
| F06 | Minor | Yes | Six gaps of the guide closed; stream names compared without regard to order; clearer text for a lost worker | **Corrected** |
| F07 | Note | - | Recorded below and in the roadmap | **Open: needs people** |

## F01: worker messages

| Before | Now |
| --- | --- |
| A `refused` message of protocol 999 was accepted | `hello`, `refused` and `state` must all name this protocol version |
| Events such as `[null, 123]`, and NaN inside a state, were accepted | State, summary, events, metrics and error are checked to the last field: plain data, finite numbers, no unknown fields |
| No test noticed when the comparison of request numbers was removed | Two tests do, and the self-test plants this defect in CI |
| A damaged message always replaced the worker | If no answer is awaited, nothing changes. If one is, the worker is replaced, and the last valid step and the charted values stay |

Typed arrays are still transferred, not copied. The updated runtime tests, run against the audited source, gave 61 failures of 256. Put back one at a time, each of these defects is noticed: no version check on `refused`, none on `hello`, no comparison of requests, no limit for the number of metrics.

Found on the way and corrected: progress for an overtaken request could move the step that is shown; more than 1,000 events or a summary that throws looked like a lost worker.

## F02: experiment records

A small scanner reads the text once before `JSON.parse`. It follows strings and nesting, decodes each name, and keeps the names of each open object. It is not a regular expression.

| Input | Result |
| --- | --- |
| `{"seed": 42, "seed": 99}`, also nested, in lists, or with one name written as `seed` | Refused, with the field named |
| `constructor`, `prototype`, `__proto__`, `toString` and nine more, also escaped | Refused everywhere by an explicit list |
| The same name in two different objects; braces, quotes and names inside a text | Accepted |
| Nesting deeper than the limit, broken text, more than 1 MB | Refused |

- 20,000 generated files: the scanner reports a repeated name exactly when a separate check does.
- 20,000 damaged files are refused with a field or are valid; 10,000 files of random JSON are refused.
- Of the new tests, 16 fail on the audited source.
- Time for a file of about 1 MB, the slowest kind (80,000 names): 12.5 ms before, 19.0 ms now.

Found on the way and corrected: the page looked up texts by a name from the file, so an imported prediction called `constructor` displayed JavaScript source. `-0` in a file became `0` when it was exported again; it is now read as `0`.

## F03: what the laboratory says

The old words claimed something about steps that had not run. The new ones describe only the steps that did: *the steps get smaller* (with or without swinging), *it keeps swinging by the same amount*, *the steps get larger*, *it does not move*, *none of these is clear*. The summary gives the loss at the start and now.

| Run | Audited version | Now |
| --- | --- | --- |
| Saddle from (5, 0.001), rate 0.07, 50 steps | Converges | Not clear. After the prediction the page adds that one part of the movement does not shrink |
| Quadratic from (10, 0.02), rate 0.08, 40 steps | Oscillates and converges | Keeps swinging by the same amount |
| Valley from (1.05, 1.05), rate 0.041, 100 or 150 steps | Oscillates and converges | Not clear, with the same addition |
| Two minima from (0.001, 5), rate 0.1, 45 steps | Converges | Not clear, with the same addition |
| Published example, 20 steps | "Near a minimum", although x = 1.17 | Swings, steps get smaller; no statement about a minimum |

The rule: steps count as shrinking if the gradient fell to a tenth **and** the step size shrinks every part of it that is left. That is tested with the curvature at the last point and at the closest stationary point. "Near" means within 0.1 of the exact point.

`computed` check on 20,000 random runs on the four surfaces (seed 11), each continued for 3,000 steps. The old version said "converges" for 8,524 of them, and in 460 the gradient later grew beyond 1.2 times its size. The new one says "shrinks" for 7,978, and this happened in none. A smaller form of this check is a permanent test.

- 29 expectations on all four surfaces are written by hand from theory. The Python reference checks each with 60 digits and runs on past the end.
- No tolerance was changed. One new valley case was shortened from 500 to 150 steps. Over 500 steps it runs at the edge of stability and differs from the reference by 1.42e-14, where 1.17e-14 is allowed. (Corrected after the re-audit: this is at step 300. The text had named step 500 and a limit of 1.27e-14. [Details](P02-R02-FINAL-INDEPENDENT-AUDIT.md#the-narrow-valley-over-500-steps).) The limit was kept and the case was not.
- The explanation appears only after the prediction. This now also holds for the values of an imported file, which were visible before.

## F04: trace and ownership

| Before | Now |
| --- | --- |
| Changing an event on the page changed the engine and its snapshots | The page and the snapshots get copies |
| NaN in an event was accepted | The step fails, and the last finite one stays |
| The metrics could grow past `traceBytes` when one snapshot was left | Snapshots and metrics share one limit, checked before memory is taken. If they do not fit, the run ends with `over-limit` |
| Two views on one buffer made the transfer fail | Each buffer is listed once |
| A failed jump could leave an old state with new random streams | A jump takes effect completely or not at all |

`traceBytes` counts stored values. It is not the memory of the browser, which a page cannot measure.

## F06: the guide

| Gap found by the contributor | Closed by |
| --- | --- |
| Names of the Python helpers `streams()` and `Rng.uniform()` | Table with both languages |
| `files()` and `text()` in the fixture script | Section "Python reference" |
| Order of the arguments of the configuration helpers | Table with examples |
| Form of a `KERNELS` entry and the cast | Section "Shared tests". The cast was never needed: TypeScript accepts every kernel without it, so it was removed from the code |
| Registration and helpers of the browser tests | Section "Shared tests", with a complete test |
| `noUncheckedIndexedAccess`, and a test with a fixed kernel | Example for rows; `platform.test.ts` now has a list to extend |

The guide ends with a complete example. Tests run its Python and compare its TypeScript with the file that is tested. To check the rest, the guide was followed literally in a throwaway copy: reference, fixture, kernel, shared tests and a real worker in three browsers all passed.

The random sequences did not change: the published digests and `rng-streams.json` are the same.

## F07: what still needs people

| Evidence | By whom | State |
| --- | --- | --- |
| A new random kernel with its own Python reference, run in real workers in three browsers, with no change in the core of the runtime | The auditor, an **AI agent** | Done in the audit |
| The same by a person, with only the guide | A human contributor | **Not done.** Required before the first laboratory of P06 |
| Use with a screen reader | A person | **Not done.** Required before any public release |

The roadmap says that "a second person can add a kernel". That is **not met as written**. In the brief for this remediation the owner proposes to accept the agent's result as the technical demonstration for P02 and to keep the human trial as a condition of P06. This becomes final when the owner accepts P02.

## Framework

The auditor built both sites again, found the same sizes, and recommends Astro with React: about half the JavaScript, and ready about 0.4 s earlier on slow 4G. The owner proposes to follow this. The decision becomes final with the acceptance of P02. Nothing is migrated here, ADR-0001 stays in force, and the benchmark, its raw results and its scripts are kept. Only the texts that the benchmark looks for were updated.

## Checks

On `87abd78`, Apple M3 Pro, macOS 27.2.1.

| Command | Result |
| --- | --- |
| `pnpm check` | exit 0 |
| `pnpm test` | 118 kernel, 280 runtime and 78 Python tests passed |
| `pnpm test:reference` | 7 passed, 0 skipped |
| `pnpm test:e2e` | 354 kernel, 939 runtime, 39 laboratory and 12 site tests passed in Chromium, Firefox and WebKit |
| `pnpm --filter @tensorfoundry/lab-ui test:page --repeat-each 10` | 390 of 390 passed |
| `pnpm build` | 18 files, 0 problems |
| `pnpm check:deps` | No high or critical. 3 moderate in `css-what`, through Astro, at build time of the comparison only |
| `pnpm check:secrets` | No leaks |
| `pnpm self-test` | 68 planted faults noticed, 0 problems. 7 are new, and each is a defect of F01 to F04 |

No test was removed without a stricter one in its place, and no limit was raised. Kernel and runtime tests run once in Node.js and once in each of three browsers, so a new test counts four times.

## Performance

`computed` by `pnpm --filter @tensorfoundry/runtime bench`, one run before and one after on the same machine. Differences of a few percent are within what one run can show.

| | Chromium 160 | Firefox 162 | WebKit 27.2 | Limit |
| --- | --- | --- | --- | --- |
| 5,000 steps | 1.12 → 1.16 s | 1.53 → 1.51 s | 1.68 → 1.65 s | 10 s |
| 10,000 steps with 5,000 points, computing | 291 → 299 ms | 146 → 155 ms | 294 → 308 ms | |
| Longest chunk | 20.3 → 20.2 ms | 21 → 21 ms | 20 → 20 ms | About 20 ms |
| Longest pause between page timers | 22.1 → 7.2 ms | 2 → 1 ms | 3 → 2 ms | |
| Main-thread tasks over 50 ms | 0 → 0 | Not reported | Not reported | 0 |
| Pause, longest | 24.6 → 23.4 ms | 22 → 23 ms | 26 → 25 ms | 100 ms |
| Cancel, longest | 24.2 → 25.5 ms | 22 → 20 ms | 27 → 25 ms | 500 ms |
| Jump to a step, longest | 17.4 → 18.3 ms | 9 → 9 ms | 18 → 20 ms | |
| Stuck worker replaced, longest | 513 → 515 ms | 512 → 512 ms | 513 → 515 ms | 500 ms, then replaced |

The trace is unchanged: 5.0 MB for 5,000 steps, 24.3 MB in the largest run.

## Conditions that remain

| Condition | Before | Who |
| --- | --- | --- |
| Targeted re-audit and acceptance of P02 | Merge of #6 | Gemini, owner |
| Framework choice and the changed condition for the kernel trial | Merge of #6 | Owner |
| P02-M01 with the correction of F05 | P03 | Claude, then Gemini |
| Measurements on a real phone | End of P04 | Person with the phone |
| Human trial of the guide | First laboratory of P06 | A contributor |
| Human test with a screen reader | Public release | A person |

## For the re-auditor

Reproduce; do not rely on this page. Do not change code, and do not merge. Work in a clone that has no `node_modules` in any folder above it, or F05 stops the Astro build.

1. Run the commands above on the head of #6 and compare the counts.
2. **F01:** send `parseResponse` your own damaged messages. Replace `const newest = message.request === this.#request;` in `client.ts` with `const newest = true;` and run `pnpm --filter @tensorfoundry/runtime test`.
3. **F02:** repeat your files with repeated and reserved names. Add escapes, surrogate pairs, and names in lists of objects. Look for a valid file that is refused.
4. **F03:** look for a run that says the steps get smaller, and whose gradient grows when you continue it. Try rates just above 2/L and starts close to a stable direction of a saddle.
5. **F04:** change every object that `view()` returns, set a very small `traceBytes`, and give a state two views of one buffer.
6. **F06:** add a kernel again with only the [guide](../kernel-development.md). Note each place where you had to read other code.
7. Check that the record says nothing about people that did not happen.
8. Say for each finding whether it is closed, and end with ACCEPT, ACCEPT WITH CONDITIONS or REJECT.

## Rollback

Revert the commits after `31acfbf`. Records exported by PL-04 1.1.0 can then only be read, not run. No learner has one yet.
