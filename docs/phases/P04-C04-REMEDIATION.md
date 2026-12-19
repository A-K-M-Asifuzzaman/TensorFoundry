# P04-C04: Root-cause remediation and laboratory quality upgrade

**Classification:** TECHNICAL REMEDIATION COMPLETE — PENDING P04-R05 INDEPENDENT AUDIT AND HUMAN VERIFICATION

The author of this phase is Claude, the lead implementation engineer. Nothing in this record is an acceptance. Every "closed" below means closed by the author and waiting for the independent P04-R05 audit. No physical-phone, learner, VoiceOver or qualified-review result exists, and none is claimed.

## 1. Sources and baseline

- **Candidate audited by P04-R04:** `cab7851778aa42d7e916424c46a338247629f906`. It was frozen by the owner and not changed before the audit ended.
- **Audit evidence:** P04-R04 (Codex). The owner holds the evidence package (`REPORT.md`, `SCIENCE.md`, `MUTATIONS.md`, `DESIGN.md`, `ENGINEERING.md`, logs and screenshots); it is not in the repository. The summary is the [PR #13 comment](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/13#issuecomment-7841986745). The frozen mutation set is `frozen.json`, SHA-256 `f74b17b6bc2869aca79ea0cfba823c19a5da86f8d9d36595130b3c5bc70535ad`.
- **Binding documents:** AGENTS.md, ADR-0002 (the worker computes every displayed result), ADR-0004 (project RNG), ADR-0012 (phone upright, provisionally approved), document 13 (design system) and the P04 brief.
- **Unchanged foundations:**
  - `packages/kernels` (PL-04 version 1.1.0);
  - the runtime `Session` and worker protocol;
  - `reference/tf_reference/gradient_descent.py`;
  - the parameter ranges and every tolerance.
  The only runtime change is a new test (N42). `git diff cab7851 -- packages/kernels packages/runtime/src reference/tf_reference/gradient_descent.py` is empty.

### 1.1 Every finding reproduced on the frozen baseline before any change

R04-01 to R04-04, R04-06 and R04-08 were reproduced with a script on the modules of `cab7851`. R04-05, R04-07, R04-09 and R04-12 were reproduced in Chromium, Firefox and WebKit on its build. R04-10 and R04-11 were taken from the audit and confirmed by reading the code and the documents. A value marked "R04" below is the auditor's.

| Finding | Reproduction on `cab7851` | Result |
| --- | --- | --- |
| R04-01 | Valley (1, 0), η = 0.1, 2 steps | Accepted answer "stayed on one side". The path lands on the floor and leaves it |
| R04-02a/b | Runs whose last executed step is 12.5% and 44% of the first | The forecasts "The steps get much shorter" (12.5%; the rule is 10%) and that the steps grow (44%) were both called fitting. The verdict used the gradient at the last point, which belongs to a step that never ran |
| R04-02c | Two minima, a run whose steps grow and that ends on schedule: (5, 1), η = 0.1, 2 steps | The text said the run stopped when a number became too large (R04 SCIENCE.md: "overstates the stopping condition") |
| R04-06 | Bowl (0, 0), η = 0.02, 1 step, "nothing moves" | Transfer opened and stayed open after reload |
| R04-03 | Two tabs, opened before any action. A: second forecast, run and explain the default bowl. B: forecast growth, run and export. Reload A. Separately: 202 hypotheses, then reload | B saved a second prediction for a result that had been seen. After the reload A's forecast, explanation and two exercises were gone. After 202 hypotheses, an observed prediction could be edited again |
| R04-08a/b | Parked draft, then a language change; points [−10, −50], [1.2, 40], [999, 100] | The draft was lost; the points were accepted |
| R04-04 | A record with `end` and `steps` changed | "The record gives the same result as your run" |
| R04-09 | Reload with the worker request blocked | Saved runs restored with 0 worker requests (computed on the page) |
| R04-07 | Saddle draft start; valley (−10, −10), η = 0.085, 3 steps | Draft read "(5, 0)"; tick labels lost their signs and leading digits: 97–107 px past the chart in Chromium and Firefox, none measured in WebKit (R04: 104–121 px) |
| R04-05 | 640 × 360, full cycle, focus into Transfer (R04's own probe) | 6 of 6 trial clicks failed at 640 × 360, with the chart on top; 12 of 12 passed at 844 × 390 and 932 × 430. The same counts as R04 |
| R04-12 | 640 × 360 | Chart switch 32 px; the Bangla heading needs 247/249/246 px and gets 222/216/214 px (Chromium/Firefox/WebKit) |
| R04-10 | Frozen mutations | 13 survivors: N08, N10, N17, N23, N28, N30–N34, N37, N38, N42 |
| R04-11 | Documentation | Downsampling-cap wording, 11 vs 16 widths, "never lost" |

## 2. Root causes

Four audits did not clear the lesson: R01 to R03 accepted it only with conditions, and R04 returned it. The defects differ, but they come from seven causes. Each fix below removes a cause, not one instance.

| # | Root cause | Findings it produced | Invariant now enforced | Owner (one place) | Independent check |
| --- | --- | --- | --- | --- | --- |
| RC1 | Sentences were judged on a model of the run, not on the steps that ran. The gradient at the last point (a step never taken) and the kernel's `behaviour` diagnostic stood in for evidence | R04-01, R04-02, R04-06; earlier R03 explanation findings | A sentence is true only if the executed displacements make it literally true. "Undecided" is a third value, never graded | `truth-model.ts` (`judge`, `stepEvidence`) | `reference/tf_reference/statements.py`, written separately in Python, 1,112 runs plus 17 witness runs; 10 Python test cases on runs derived by hand |
| RC2 | Persistence treated one tab's snapshot as the truth: last writer wins, positions instead of ids, and evidence mixed with view state | R04-03, R04-08, N28, N29 | Observed evidence is append-only and first-wins. Attempt ids are durable. A save merges and never replaces. View state is per tab | `lesson-state.ts` (`mergeDocs`, `retain`, `restoreDoc`) and `attempt-machine.ts` (`MERGE_LEDGER`) | Model-based two-tab unit test (40 random interleavings), real two-tab e2e in three engines |
| RC3 | An imported record was trusted for the claims that were not compared | R04-04 | Confirmation only if every claim agrees: end, steps, dataset and every summary value | `compareClaim` | Unit tests per field; e2e with a forged loss, and with a forged end and step count |
| RC4 | A convenience path bypassed the runtime boundary | R04-09 | Every displayed result comes from a worker session (ADR-0002) | `worker-replay.ts` | Unit test comparing worker replay and in-process replay bit for bit; e2e with the worker blocked |
| RC5 | Local presentation decisions bypassed the design system: a private 2-decimal formatter, a sticky element assumed to be bound by its grid area, and a landscape exception to the 44 px rule | R04-05, R04-07, R04-12 | Numbers use `formatTick`. A pinned element never shares a scroll area with content beneath it. 44 px applies at every size below 1000 px | `TrajectoryPathChart.tsx`, `ChartFrame.tsx`, `workspace.css` | Geometry e2e (labels inside, no ink overlap); focus walks in three engines; target sizes |
| RC6 | Tests checked what the author expected; exemptions inside tests hid gaps (landscape was exempt from 44 px; the focus walk stopped before the exercises) | R04-10 | Each critical behaviour is compared with something computed another way. No test exempts a size or a stage without a decision | `apps/web/test` | Mutation campaign (section 9) |
| RC7 | Documentation promised more than the code does | R04-11 | A guarantee in a document names its limit | Docs | Review in R05 |

## 3. Closure matrix

"Closed (author)" means fixed, tested and reproduced as fixed by the author. Each one waits for R05.

| Finding | Severity | Fix | Commit | Tests that fail on the defect | Status |
| --- | --- | --- | --- | --- | --- |
| R04-01 valley zero crossings | P0 | New sentence `floor`; points on the floor (|∂f/∂y| ≤ 1e-9) are side 0; "one side" needs every point strictly on one side | `740f753` | `truth.test.ts` against the reference (17 witness runs, including valley (1, 0), η = 0.1, 2 steps); `test_statements.py` | Closed (author) |
| R04-02 executed-step evidence | P0 | `stepEvidence`: predictions graded on executed displacements; overflow counts as growth; the hidden-instability check is separate and only blocks a verdict | `740f753` | `truth.test.ts` against the reference fixture, which holds the R04 witness runs; `explanation-engine.test.ts` "names the number that keeps a short run undecided" now expects the ratio of the last step taken | Closed (author) |
| R04-02c finite two-minima text | P0 | The overflow sentence depends on `run.overflow` | `740f753`, `96a5b2f` | `explanation-engine.test.ts` "say that the run stopped on a number too large only when it did" (added in this phase after a check showed that no test failed without the condition) | Closed (author) |
| R04-06 one-step stationary gate | P1 | `isSubstantiveRun` is `finalStep ≥ 2 \|\| end === "failed"`, with no stationary exception, as the copy says | `740f753` | `lesson-state.test.ts` "one step never opens the exercises, not even where nothing moves" | Closed (author) |
| R04-03 concurrent tabs | P0 | Persistence v3: append-only first-wins ledger, durable ids `tab-n`, merge on save, `MERGE_LEDGER` from the storage event and before Run, Step and Save | `c041b98` | Unit: "a second tab cannot overwrite…", "a save merges…", "cannot be saved, run or exported…", model-based test; e2e "two tabs never overwrite…" (3 engines) | Closed (author) |
| R04-03b hypothesis 202 | P0 | Ledger of 1,000 entries, then a digest of 20,000 FNV-1a hashes, then `saturated` (everything counts as seen) | `c041b98` | "a hypothesis seen N hypotheses ago stays locked after a reload" for N = 999…1,002; "counts every hypothesis as seen once even the digests run full" | Closed (author) |
| R04-08a parked draft | P1 | The parked attempt is part of the per-tab view and restored in both languages | `c041b98` | "keeps the unfinished attempt that was put aside…, in both languages" | Closed (author) |
| R04-08b corrupt points | P1 | Drawn points validated against `drawSteps` and `drawLimit`: at most 5, whole and distinct steps, loss in [0, limit] | `c041b98` | "opens nothing when an entry contradicts the run or the cycle" (the three R04 points; also no points, a point between steps, a loss below 0, a loss above the drawing, two points at one step, six points), "accepts a drawing that the page can make" | Closed (author) |
| R04-04 import integrity | P0 | `compareClaim` on end, steps, dataset and every summary key (1e-9 relative); a list of differing fields; the claim persists across reloads | `c041b98` | `worker-replay.test.ts` claim tests; e2e "a record with a false result…" and "…another end or step count…" | Closed (author) |
| R04-09 replay bypass | P1 | `workerReplay`: a separate `Session` in a worker; queued; a failure leaves the run in storage and reports it | `c041b98` | Unit: identical results for 500-step and overflowing runs, failure, dispose and recovery; e2e "saved runs are computed again in a worker" | Closed (author) |
| R04-07 geometry | P1 | `formatTick` for axes, contour labels and the draft start; left padding from the longest tick; edge ticks point inwards; room for Bangla glyphs | `2e3c44c`, `ef46532` | e2e "extreme values keep their sign…" (3 engines × 2 languages, 1 px clip and ink-overlap tolerance) and "the draft start names the exact start" | Closed (author) |
| R04-05 landscape occlusion | P0 | Chart at full height in the left half; run bar pinned in the right half; nothing scrolls under the chart; a focus handler for Firefox and Safari | `80df290`, `ef75a81` | e2e "a focused control comes back into view inside the chart's own scroll box" and "sideways, after a full cycle every control is in view…" (Tab and Shift+Tab, both charts, trial clicks, 3 engines × 2 languages) | Closed (author) |
| R04-12 targets and heading | P1 | Chart switch 44 px; plot still 311 × 280; heading wraps | `80df290` | "every size" now requires 44 px sideways and names the chart switch | Closed (author) |
| R04-10 regression protection | P0 | Independent oracles for the 13 survivors; harness with the 44 frozen holdouts | `e1a762b`, `97933a9`, `2640391`, `171220b` | Section 9: 44 of 44 R04 holdouts, 40 of 40 critical; 58 of 58 valid historical | Closed (author) |
| R04-11 documentation | P2 | Downsampling priority, 16 widths, retention instead of "never lost" | `8a1b847` | — | Closed (author) |

## 4. Scientific evidence

- **Reference.** `reference/fixtures/pl-04-sentences.json` holds 1,112 runs (one more is left out because it is chaotic), seed 20261215, generated by `reference/generate_fixtures.py`. That script uses the Python reference `statements.py`, which shares no code with the TypeScript. Seventeen witness runs are always included:
  - the R04 valley floor cases (land, leave, pass through, touch and return);
  - the bowl at (0, 1), η = 0.02, 4 and 5 steps, and at η = 0.036, 0.0359 and 0.0361, 2 steps;
  - valley (−1, 0), η = 0.085, 4 steps;
  - two minima (5, 1), η = 0.1, 2 steps;
  - the bowl at (0, 0), η = 0.02, 1 step, and at (5, 1), η = 0.08, 30 steps.
- **Tolerances.** The reference's own (`TINY` 1e-9, `KEPT` 1e-5, `SEEN` 1e-3 in `statements.py`) are unchanged from P04-C03. The TypeScript constants below are new in `740f753`, each with its reason:
  - |∂f/∂y| ≤ 1e-9 is on the floor. Below that, float64 rounding of 10(y − x²) cannot tell a side.
  - Decisions at a threshold have a margin of 1e-9 relative, so that rounding never decides a sentence.
  - "Keeps its size" uses 1e-6 relative; the oracle uses 1e-5, and "not kept" is decided at 2e-5. The gap between them is undecided and never graded.
  - Claim comparison uses 1e-9 relative. A summary passes through JSON and must survive printing to 17 significant digits.
  - Curvature uses 1e-12 relative: a few float64 operations on numbers below 600.
- **Oracles added in this phase** (`apps/web/test/unit/oracles.test.ts`):
  - the largest curvature against the larger root of the characteristic polynomial, from second derivatives derived by hand;
  - the rise count against a count from the trace;
  - the hypothesis key per setting;
  - the step count of an overflow export;
  - bilingual formulas and negation scope.
- **Commands:** `uv run --locked pytest reference/tests` passes; the web unit tests pass (section 11).

## 5. Persistence version 3 (R04-03, R04-08)

- **Concurrency.** Each tab has an id: 8 hex digits from `crypto.getRandomValues`, kept in sessionStorage. Attempt ids are `<tab>-<n>` and never reused.
  - A save reads what is stored, merges and writes (`nextDoc`).
  - Another tab's save reaches this tab through the `storage` event. The same merge runs before Run, Step and Save, because a tab in the background may not get the event in time.
  - If a hypothesis was seen elsewhere while this tab's attempt is untouched, the attempt takes the earlier prediction and is locked. The page says "Already run in another tab".
- **Immutability.** The ledger maps a hypothesis to the prediction it was first observed with, and only grows; the first entry wins. A finished entry is immutable, except that an answer that was not right may be replaced by a later answer.
- **Retention.**
  - 12 newest runs, the first full cycle, and the current and parked attempt of the 6 most recent tab views.
  - 1,000 ledger entries, then a digest of 20,000 hashes. Beyond that, `saturated`: every hypothesis counts as seen.
  - The runs list says so. "Never lost" was wrong and is corrected.
- **Migration.** Version 2 is read once into version 3 under this tab's id. A version-2 document from another kernel is refused.
- **Recovery.**
  - A broken or unknown document is ignored as a whole.
  - An entry that contradicts the state machine is refused and counted.
  - A finished run that cannot be computed again stays in storage, is left out of the page, and is reported. Nothing is rewritten or relabelled.
  - Exercise answers are not saved, and the page says so.

## 6. Records of earlier runs (R04-04)

A record is confirmed only if every claim matches the run computed here: end, steps, dataset and each summary value, either way round. A field that only one of them has is a difference too. Each difference is listed with the record's value and the computed one. The record's value appears only in that list. The comparison persists across reloads. Reading a file shows no result and no prediction before the learner's own run, as before.

## 7. Charts at the edges of the domain (R04-07)

Before and after, valley (−10, −10), η = 0.085, 3 steps, and the saddle draft start:

| Before (`cab7851`) | After |
| --- | --- |
| ![before](screenshots/p04-c04/before-r04-07-valley-extreme.png) | ![after](screenshots/p04-c04/after-r04-07-valley-extreme.png) |
| ![before](screenshots/p04-c04/before-r04-07-saddle-draft.png) | ![after](screenshots/p04-c04/after-r04-07-saddle-draft.png) |

The ring's accessible name changed from "(5, 0)" to "(5, 0.001)". The new test fails on the previous charts with overhangs of 103.7 px (EN) and 118.1 px (BN), close to the 97–107 px of section 1.1 and the 104–121 px of R04. It also found two defects that the old labels had hidden:
- the Bangla axis title of the loss chart ran 3.9 px below it in Firefox;
- on the loss chart, tick "5e121" covered the y-axis title.

Both are fixed.

**Linux found a third one.** In CI run [50448331691](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/50448331691) on `2e6c834` this test failed on the Bangla page: the box of the path chart's title "y" reached 1.5 px (WebKit) and 2.5 px (Firefox) past the chart. The titles of the loss chart had been moved inwards in `2e3c44c`, but not those of the path chart, and macOS hid it at 0.1 px. In `ef46532` both charts keep their titles farther from the edge (at least 3.1 px to spare on macOS in every engine). The test now lists every label that reaches out; its limit of 1 px is unchanged. The "after" images of this record were made before this change, which moves the axes by 3 to 4 px.

## 8. Layout and accessibility (R04-05, R04-12)

The cause of R04-05 is that a sticky grid item is bound by the whole grid, not by its own area. The chart therefore stayed pinned over the full-width row below it.

The sideways layout now follows document 13 and ADR-0012:
- the chart takes the left half at full height;
- the run bar is pinned at the bottom of the right half, in two rows;
- everything after the chart scrolls in the right half.

Firefox and Safari ignore `scroll-padding` when Tab moves the focus. A `focusin` handler in the lab scrolls a focused control out from under the run bar, or fully into view.

**Linux found a fault in that handler.** In CI run [50449494884](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/50449494884) on `ef46532` the English walk failed once in WebKit: at Tab 82 the focused chart button "Path (x, y)" was 107 px above the view. The chart half is a scroll box of its own. After Tab had scrolled it down to "Move start point", the button lay above its edge. The handler looked only at the window and scrolled only the page, so the button came back only if the browser scrolled the inner box in time. It usually does: the same test had passed in the run before and in every local run. Since `ef75a81` the handler compares the control with the box that clips it and scrolls every box that holds it. The new test "a focused control comes back into view inside the chart's own scroll box" switches the browser's own scrolling off, so that it does not depend on timing. On the previous code the button stays 110 px out of view in all three engines.

| 640 × 360 | Before (`cab7851`) | After |
| --- | --- | --- |
| EN, focus on the first answer of Transfer | ![before](screenshots/p04-c04/before-640x360-en-3-transfer-focus.png) | ![after](screenshots/p04-c04/after-640x360-en-3-transfer-focus.png) |
| BN, focus on the first answer of Transfer | ![before](screenshots/p04-c04/before-640x360-bn-3-transfer-focus.png) | ![after](screenshots/p04-c04/after-640x360-bn-3-transfer-focus.png) |
| BN, fresh (heading) | ![before](screenshots/p04-c04/before-640x360-bn-1-fresh.png) | ![after](screenshots/p04-c04/after-640x360-bn-1-fresh.png) |
| EN, after the explanation | ![before](screenshots/p04-c04/before-640x360-en-2-explained.png) | ![after](screenshots/p04-c04/after-640x360-en-2-explained.png) |

Measured at 640 × 360 in Chromium:

| | Before | After |
| --- | --- | --- |
| Chart switch (both buttons) | 32 px high | 44 px high |
| Plot | 311 × 280 px | 311 × 280 px |
| Run bar | 640 × 44 px, across the bottom, under the chart | 320 × 100 px, in the right half |
| Bangla heading | needs 247 px, has 222 px: cut | wraps to two lines (56 px high), nothing cut |

Measured on fresh pages of both builds with a one-off script that was not kept. The e2e tests of section 3 check the 44 px, the size of the plot and the place of the run bar.

## 9. Mutation testing (R04-10)

**Which mutations.**
- **R04:** the 44 holdouts that R04 froze (`scripts/mutation/r04.mjs`, identical to `frozen.json`, SHA-256 `f74b17b6…35ad`, compared entry by entry).
- **Historical (59):** G1–G12, R1–R13, H01–H30 and X1–X4 (`known.mjs`).
- **Confirmation:** D1–D4 and, since `2640391`, H03v (`EXTRA` in `known.mjs`; not counted in the rates of the two sets above).

**How they ran.**
- Four worktrees at `97933a9`, one browser port each. `scripts/mutation/run.mjs` applies a case, runs the checks it needs (reference script, unit tests of ui, runtime and web, typecheck, then the browser tests in Chromium), and reverts the case.
- A control run with nothing mutated passed every check: "MISSED | control | all passed | 67 passed".
- Every worktree reported "restored: clean".
- Logs (outside the repository): `mut-0.log` to `mut-3.log` and `mut-extra.log` in the author's scratch folder.

**Re-anchored cases.** Ten cases no longer find their text after the remediation: R8, H05, H13, H14, X2, N09, N25, N27, N28 and N29. `scripts/mutation/reanchor.mjs` applies the same fault at the new place, each with its reason. Only that form runs, and its line says `[re-anchored: …]`. All ten were caught. R05 should check that each one is the same fault and not an easier one.

| Set | Cases | Caught | Missed | Invalid | Rate | Critical |
| --- | --- | --- | --- | --- | --- | --- |
| R04 holdouts | 44 | 44 | 0 | 0 | 44 of 44 (100 %) | 40 of 40 |
| Historical, as written | 59 | 57 | 1 (H28, equivalent) | 1 (H03) | 57 of 57 valid (100 %) | 43 of 43 |
| Historical, H03 replaced by H03v | 59 | 58 | 1 (H28, equivalent) | 0 | 58 of 58 valid (100 %) | 43 of 43 |
| Confirmation D1–D4 | 4 | 4 | 0 | 0 | 4 of 4 | 3 of 3 |

What caught them:
- **R04:** 33 by web unit tests, 6 by runtime unit tests, 5 by browser tests.
- **Historical, as written:** 32 by web unit tests, 24 by browser tests, 1 by `verify_lesson_examples.py`.

**The 13 survivors of R04.** Each test below was written in this phase, after the survivors were known. The result shows that the gaps are closed. It does not show that the tests would find faults nobody has written yet. That is what new holdouts from R05 can show.

| Mutation | Caught by |
| --- | --- |
| N08 | `oracles.test.ts` "the valley explanation prints L and ηL of the last point, in both languages" |
| N10 | `oracles.test.ts` "the number of steps in which the loss rose is counted from the trace" |
| N17 | `oracles.test.ts` "a new start y₀ alone asks for a new prediction" |
| N23 | `oracles.test.ts` "states the steps that were computed, not the steps that were asked for" |
| N28 (re-anchored) | `lesson-state.test.ts` "shows again the attempt that was on the screen, not the first one" |
| N30, N31, N33 | `oracles.test.ts` "… asserting and denying the same things" |
| N32, N34 | `oracles.test.ts` "… with the same formulas" |
| N37, N38 | `lesson-integrity.spec.ts` 2c "Names and states for assistive technology" |
| N42 | `packages/runtime/test/record.test.ts` "nested deeper than four levels, before anything else is read" |

**Two faults in the author's runner, and their correction.** The first: a case that does not compile could count as caught.
- The campaign's runner ran the unit tests before the typecheck, and typechecked only the web app.
- H03, which does not compile (ts2339 at `action.seed`, as R04 found), was therefore reported as caught by a web unit test. In the first tabulation of this record it was counted as caught, and the historical rate was 58 of 59. That was wrong.
- In `2640391`, `run.mjs` typechecks every package before any test and reports a failure as `INVALID?`. A sweep that typechecked all 108 cases found two that did not compile: H03, and the author's re-anchored R8, which left a variable unread.
- R8 is now an early return, as at the baseline. H03v, R04's type-valid form of H03 (guard `Number.isInteger(action.seed)`), joins the confirmation set.
- The corrected runner was run on these three cases: R8 caught (web unit), H03 `INVALID?` (typecheck), H03v caught by the same seed assertion as in R04.
- All other cases compile. Their results do not depend on the order of the checks, so they stand.

The second: any failure counted as a catch, also one of the test setup.
- It showed when cases were run again in fresh worktrees. The builds of `test/island` and `test/specimens` were missing there, so the test servers did not start, and all 27 cases were reported as caught. H28 was among them, which is equivalent and cannot be caught. Those results were thrown away.
- Since `171220b` the runner makes these builds itself, reports a failure that names no failing test as `INVALID?`, and always runs the unchanged code first. If that does not pass, it stops. With a blocked port it now reports `INVALID? | control | browser | no failing test is named` and exits with 1.
- The campaign is not affected: all 108 catches in its logs, with the confirmation runs, name a failing test, and its control passed.

**Catches by timeout.** Three historical cases fail by a timeout:
- G6 hides the path on phones, so a wait for it to become visible never ends;
- G8 and X1 suppress the export, so the wait for the download never ends.

In each case the timeout is the fault's own symptom. All three were run again alone on the idle machine (load 1.8) and were caught in the same way. No R04 case was caught by a timeout. No case was counted from a typecheck failure.

**H28 is equivalent,** as in P04-C03 section 9 and R04. "Try again" with the mutation calls `session.reset()` instead of `session.init(…)`. In both states in which the worker is gone, the runtime's `reset` starts it again, so no reachable state tells them apart.

**Cases run again on the final code.** Seven product files changed after the campaign. 27 cases plant their fault in two of them, `TrajectoryPathChart.tsx` and `GradientDescentLessonLab.tsx`. They were run again with the corrected runner, in four worktrees at `171220b` (the same product code as `ef75a81`). The control passed in all four (68 browser tests each). 26 of 26 valid cases were caught, each by a test that names the fault and none by a timeout. H28 was missed, as an equivalent case must be. The other 81 results come from the campaign at `97933a9` and the check of R8, H03 and H03v at `2640391`; the files in which they plant their faults have not changed since.

**A gap that the mutations did not cover.** The R04-02c fix (the two-minima text says that a run stopped on a number too large only if it did) had no test. Removing its condition in either direction left all 90 web unit tests green. The test was added in `96a5b2f`, after the campaign, and fails on both mutations. It shows that the frozen set does not cover every fix of this phase.

## 10. Design

The design score of P04-R04 was 78/100. This record gives no score: the design is judged by R05. Each weakness that the audit scored, and what changed:

| Criterion (R04 award) | Weakness named by the audit | Change in P04-C04 |
| --- | --- | --- |
| Scientific clarity (11/15) | False step and side claims; saddle perturbation rounded away | Sentences judged on executed steps (RC1); exact draft start |
| Educational experience (11/15) | Rewritten evidence; inconsistent access | Immutable evidence across tabs and reloads; the published two-step rule without exception |
| Visual hierarchy (9/10) | At 360 px the plot starts below the first screen | Unchanged on purpose. ADR-0012 is approved subject to phone sessions, and the audit asked not to reverse it on measurements alone |
| Typography and mathematics (8/10) | Large overlapping tick strings | Exact compact notation; labels sized and anchored |
| Interaction quality (8/10) | History lost parked work; comparison vanished on reload | Both kept (persistence v3) |
| Responsive composition (7/10) | Two columns covered a later section; Bangla heading clipped | Sideways layout of section 8 |
| Accessibility (7/10) | Fully obscured focus; small chart controls | Focus walks in three engines; 44 px everywhere below 1000 px |
| Bilingual consistency (9/10) | English overstated the stopping condition of a finite run | Corrected; bilingual formula and negation checks |
| Visual craftsmanship (4/5) | 32 px selector above 44 px controls | 44 px |
| Feedback and recovery (4/5) | Wrong record agreement; blank area while restoring; inert controls without JavaScript | Field-level comparison; a restoring notice until the work is back; a no-JavaScript notice and unavailable-looking controls |

More before/after pairs:

| | Before (`cab7851`) | After |
| --- | --- | --- |
| 360 × 800 EN, after the explanation | ![before](screenshots/p04-c04/before-360x800-en-2-explained.png) | ![after](screenshots/p04-c04/after-360x800-en-2-explained.png) |
| 768 × 1024 BN, after the explanation | ![before](screenshots/p04-c04/before-768x1024-bn-2-explained.png) | ![after](screenshots/p04-c04/after-768x1024-bn-2-explained.png) |
| 1280 × 800 EN, after the explanation | ![before](screenshots/p04-c04/before-1280x800-en-2-explained.png) | ![after](screenshots/p04-c04/after-1280x800-en-2-explained.png) |
| 1280 × 800 BN dark, after the explanation | ![before](screenshots/p04-c04/before-1280x800-bn-dark-2-explained.png) | ![after](screenshots/p04-c04/after-1280x800-bn-dark-2-explained.png) |

The full sets cover 4 sizes, both languages and three states (fresh, explained, focus in Transfer), 30 images per build. They were made from both builds with a one-off Playwright script that was not kept; the 20 images shown in sections 7, 8 and 10 are the ones in the repository.

## 11. Commands, results and CI

Run locally on macOS with Node 26.15.0, pnpm 12.29.0 and uv 0.13.15, at `ef75a81`. After it only the mutation runner (`171220b`) and documents changed. Remote CI runs on the final SHA named in the PR #13 handoff comment.

| Command | Result |
| --- | --- |
| `pnpm check` (Biome, tsc, typecheck of every package, boundaries, ruff, mypy, planning validator, `test_reference.py`, `verify_lesson_examples.py`) | pass. `test_reference.py` reports 5 passed and 2 skipped; the two skipped need `--full`, which `pnpm test:reference` runs |
| `pnpm test` | ui 30, kernels 119, runtime 283, web 91, pytest 89: all pass, none skipped |
| `pnpm test:reference` (`--full`) | 7 passed, 0 failed, 0 skipped |
| `pnpm check:secrets` | no leaks found |
| `pnpm check:deps` | no known vulnerabilities (`pnpm audit`, `uv audit`) |
| `pnpm build` (Astro, security headers, `check_build.ts`) | 21 files, 0 problems. Gzip JS of each lesson page 147,159 bytes (QR-04 budget 300,000); CSS 8,948; HTML 16,573 (EN) and 17,867 (BN) |
| `pnpm test:e2e` | kernels in three browsers 357; runtime in three browsers 948; lab-ui page 39; web app 324 in Chromium, Firefox and WebKit (5.0 min). All pass, no retries, none skipped |
| Delayed-font CLS (macOS, Chromium, 16 widths, part of `test:e2e`) | worst 0.0040 EN at 888 px, 0.0051 BN at 1000 px (budget ≤ 0.10) |
| The same on Linux (CI run [50450870129](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/50450870129), `ef75a81`) | worst 0.0665 EN at 1280 px, 0.0350 BN at 820 px |
| CI browser jobs on Linux (same run) | 108 passed in each of Chromium, Firefox and WebKit |
| Mutation campaign | Section 9 |
| `pnpm self-test` | all 101 cases behave as expected, 0 problems, 20 minutes. Two earlier local runs do not count: one was cut off when the session closed, and later ones were stopped because the code changed |

## 12. Owner items deferred from P04-C03

- **ADR-0012:** recorded as provisionally approved, subject to physical-phone usability testing (`ee7fbe5`). The sideways clarification does not change the portrait decision.
- **Self-test timeout:** 40 minutes, approved by the owner on 2026-12-18 (job `self-test` in `ci.yml`, set in P04-C03).
- **Linux CLS**, CI run [50243151233](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/50243151233) on `cab7851`, delayed fonts, budget ≤ 0.10:
  - worst English: 0.0667 at 1280 px;
  - worst Bangla: 0.0350 at 820 px.
  
  Both are within the budget; the values of this phase are in section 11.
- **Browser CI:**
  - The browser job took 11.5 of its 15 minutes. It is now four parallel jobs: the packages in three browsers, and the web app once per browser. Every test still runs, and the gate lists the new job (`4e6152c`).
  - On `ef75a81` the slowest browser job took 7.2 minutes.
  - The duration of the workflow is still set by the self-test (31 minutes).
  - The split had a defect of its own: the self-test keeps an independent list of the jobs that the gate must require, and `4e6152c` did not add the new job to it. The local self-test found it ("FAIL  browser-packages: missing" on a run where every job succeeded) and stopped before planting any fault. Fixed in `2e6c834`.
- **Self-test timing:**
  - Two of the auditor's local self-test runs failed when the runtime test "random commands at random moments, seed 2" took 5,038 and 5,073 ms against vitest's 5,000 ms default. The third run passed, and CI passed.
  - On this machine, 6 seeds unloaded took 170–286 ms. Thirty runs of seed 2 under a load average above 6 plus eight CPU burners took 232–311 ms. Eight runs at background priority (`taskpolicy -b`) took 319–563 ms.
  - The failure was not reproduced. Its cause is unknown: an extreme slowdown of timers, or a state that never settles, would both end at the same 5,000 ms. The test and its timeout are unchanged.
  - If it recurs, the next step is a diagnostic below the timeout: the test's own `until` reports the session state. That would separate "slow" from "stuck". This is a proposal only.

## 13. Human verification

Unchanged requirements; see [P04 human verification](P04-HUMAN-VERIFICATION.md), updated for P04-C04:
- physical phones, including the new sideways layout;
- five learner sessions, after R05;
- bilingual VoiceOver, including the new notices;
- a qualified mathematics review and a qualified Bangla review, of the new and changed texts;
- QR-02 and QR-03 on a phone.

All are PENDING. No result was simulated.

## 14. Classification

TECHNICAL REMEDIATION COMPLETE — PENDING P04-R05 INDEPENDENT AUDIT AND HUMAN VERIFICATION.

PR #13 is not merged. Nothing is deployed. P05 has not begun. P04 is not accepted.
