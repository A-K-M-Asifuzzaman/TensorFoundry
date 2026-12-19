# P04-C03: Scientific reliability, interaction integrity and design

**Classification: see [section 12](#12-classification).** Written by Claude, the implementing engineer, 2026-12-18. This record is the author's account. It is not an audit and it gives no design score: the P04-R04 audit by Codex and the owner decide.

Branch `feature/p04-first-scientific-laboratory`, PR #13. Baseline `2887bf73ecbe3aff500cd5f4f862008b637e9b08` (the version both P04-R03 audits examined). Commits of this phase are listed in [section 11](#11-commands-results-and-ci).

## 1. Sources

Two independent audits of the baseline, both kept unchanged outside the repository by the owner:

| Id here | Audit | Findings |
| --- | --- | --- |
| **CX** | Codex, P04-R03 `REPORT.md` with logs, shots and a zip | F1 to F6 (before merging), F7 to F13 (before acceptance), mutations X1 to X4 |
| **CL** | Claude, P04-R03 final independent audit with evidence and gallery | Blockers 1 to 4 (cases E1 to E5), T1, S1 to S9, partly closed R01/R02 items, holdout mutations H01 to H30 |

Where both audits report the same defect, the register has one row with both sources; the reproduction conditions differed and are named in the row. Nothing was counted twice.

## 2. Milestone 0: the baseline, reproduced before any change

Every blocker of both audits was reproduced on the untouched baseline (preview of `2887bf7`), in Chromium, Firefox and WebKit unless noted. Raw log: kept with the scratch evidence of this phase; the essential results:

| Case | Baseline result (all three engines) | Failure class |
| --- | --- | --- |
| CL E1: valley, η = 0.055, 500 steps, answer "smooth" | "Mechanism confirmed … well below the bound" | false positive |
| CL E2: bowl, η = 0.02, 20 steps, the true "smooth" answer | refused, exercises stay closed | false negative |
| CX F1: bowl, η = 0.07, 5 steps, the true "alternating" answer | refused | false negative |
| CL E3: valley, η = 0.041, 500 steps | "try more steps (e.g. 20+)" | impossible advice |
| CL E4: valley, η = 0.039, 20 steps, "diverge" | "Mechanism confirmed … causing divergence" | false positive |
| CL E5 / CX F1: two minima, start (0.05, 0) | "Because x₀ = 0 … landing on the saddle" | false premise |
| CX F1: valley, η = 0.001, 5 steps | "Mechanism confirmed" for an undecided claim | false positive |
| CL 2 / CX F2: preset Saddle (5, 0.001), contour −40 | a point of the drawn line has f = −440 | false geometry (error 400) |
| CL 3: one click on a finished path chart | the explanation panel disappears | destructive interaction |
| CL 3: vertical touch swipe on the chart (Chromium, 390 and 360 px) | panel removed, page scrolled 741 and 781 px | destructive interaction |
| CL 4 / CX F3: saved prediction, then Free exploration, then run | export `mode: exploration` with `prediction: grows` | contradictory provenance |
| CL S2 / CX F4: one step, "I don't know yet", reload | exercises 0 before, 2 after; exploration open | learning-cycle bypass |
| CL S7 / CX F5: import a finished record before predicting | loss and behaviour shown in the text box | answer disclosure |
| CX F6 / CL S1: stage strip by keyboard at 640 × 360 | current stage not visible; not reached by keyboard in Firefox and WebKit | keyboard inaccessible |
| CX F7 / CL M5: drawn prediction, step 3 | chart "Largest difference 1.00", text "Δ = 16.0324 at step 10" | two answers to one question |
| CL S8: change only the seed after a run | run disabled, result hidden | contradicts document 07 line 99 |
| CL S9: arrow key on the chart tabs | second tab not selected | keyboard |

Baseline mutation results (both holdout sets, on the baseline with its own tests): of H01 to H30, 2 caught (H02, H11), H28 equivalent, 27 missed; of X1 to X4, 4 missed. The 25 historical G and R mutations were caught at the baseline (CX: "The historical 25 mutation checks passed").

## 3. Consolidated finding register

Severity is the higher of the two audits. "Closed (author)" means the correction and its regression test exist and pass; only P04-R04 can confirm closure.

### 3.1 The seven blocker categories

| # | Finding | Sources | Root cause | Correction | Regression evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Grading and explanations confirm false and refuse true statements | CL blocker 1, E1–E5, M2; CX F1 | One classifier mixed observation, asymptotic theory and the start point; no independent truth for any sentence | Truth model (`truth-model.ts`): each sentence has a truth condition from the one-step factor, or, in the valley, only from the named steps; every offered alternative is false; texts in `explanation-engine.ts` decide nothing. Prediction verdicts: supported, contradicted, or "these steps neither confirm nor refute". [Guide 2a](../laboratory-development.md#2a-what-is-true-about-a-run-truth-model) | `reference/tf_reference/statements.py` (60 digits, literal reading) → fixture of 1,095 runs; `truth.test.ts` (answer true, alternatives false, EN = BN); two random sweeps of 10,666 runs each; `lesson-integrity.spec.ts` 1 (14 hand-worked cases × EN/BN, three engines) | Closed (author) |
| 2 | Contour lines wrong beyond ±10, including a preset | CL blocker 2, R1; CX F2 | Grid sampling over a clamped domain; the visible domain was larger than the sampled one | Level sets solved analytically as y = centre(x) ± √square(x), traced by halving to a chord error of 0.1 px over the whole visible domain; nothing is clamped. [Guide 6a](../laboratory-development.md#6a-contour-lines) and [section 6](#6-contour-geometry) | `contour-geometry.test.ts` (every corner on its level, lines within 0.25 px, far outside the start range, at saddle levels, no missing part); `lesson-integrity.spec.ts` 2 (9 views incl. the −40 counterexample, every corner within 0.6 px of its level, three engines) | Closed (author) |
| 3 | A saved prediction and "without a prediction" coexist | CL blocker 4, M1; CX F3 | Mode was read from the switch, and a prediction was attached to an attempt, not to its hypothesis | A prediction belongs to its hypothesis (surface, start, rate; document 07). `mode` records what happened; a hypothesis seen without a prediction stays exploration; the switch only shapes the next attempt. [Section 5](#5-experiment-provenance) | `attempt-machine.test.ts` (300 random walks × 100 actions incl. reloads, against a model); `lesson-integrity.spec.ts` 4 (downloads compared with page and table) | Closed (author) |
| 4 | One click or touch on the chart destroys a finished run; the chart blocks scrolling | CL blocker 3, S9; CX (touch in F8) | A pointer on the chart set the start, and a new start replaced the attempt | The chart is inert. The start moves only in an explicit move mode, by pointer, touch or keys, and only after "Use this start"; that starts a new attempt and the finished one stays. [Section 4](#4-non-destructive-interaction) | `lesson-integrity.spec.ts` 3: clicks, double clicks, drags, half-finished runs, move by mouse and keys, cancel, Escape, exact y₀ = 0.001 kept, touch tap, pointer cancel, second finger, real touch swipes (Chromium, CDP) at 360, 390, 820 px; synthetic events in Firefox and WebKit | Closed (author) |
| 5 | Reload opens Transfer after a one-step run | CL S2, B3, R3; CX F4 | An "unlocked" flag was stored and trusted | Nothing that opens a stage is stored. Saved work is the learner's actions; each finished run is recomputed and replayed through the state machine. A step is recorded as seen and saved before the browser paints it (layout effects): until e260abc a reload in the gap between drawing a step and saving it forgot that the result was seen. [Section 7](#7-learning-cycle-persistence) | `lesson-state.test.ts`; `lesson-integrity.spec.ts` 5 (every stage, reloaded twice; one step reloaded three times; interrupted run; language switch; broken, old and contradictory states; "a step is saved as seen in the same frame in which it is shown", which reads the store when "1 / 20" appears and fails on the old code in all three engines) | Closed (author) |
| 6 | Import shows the answer while promising to hide it | CL S7, C3; CX F5 | The file's text stayed in the box; reading and starting were one step | Reading a record shows its settings only; its result and prediction are not displayed. "Try these settings myself" starts a normal attempt that needs its own prediction. [Section 8](#8-records-of-earlier-runs) | `lesson-integrity.spec.ts` 6: file and pasted text in EN and BN, no result or prediction in the page text, false claims noticed, running and finished attempts untouched | Closed (author) |
| 7 | Learning stages not reachable by keyboard in mobile WebKit | CX F6; CL S1 | The strip scrolled sideways, and WebKit skips buttons on `Tab` without full keyboard access | One row of five short pills that fits at 320 px, no inner scroll area; each pill is a button that moves focus to its part | `lesson-integrity.spec.ts` 7: 5 sizes × 3 engines, `Tab` (Alt+Tab in WebKit) reaches every pill, fully visible, on top, with outline; a whole cycle on a phone by keyboard alone; N1 at 360 × 800, 640 × 360 and 1280 × 800 (focused control never hidden, title and "Concept path" drawn). Automated WebKit on macOS, not an iPhone, not VoiceOver | Closed (author); VoiceOver pending (human) |

### 3.2 Further findings

| Finding | Sources | Severity | Correction | Regression evidence | Status |
| --- | --- | --- | --- | --- | --- |
| Chart and feedback give different "largest gap" | CX F7; CL M5 | required | One computation (`computeMaxDrawnGap`) for chart, text and table, over the steps both have; empty overlap says so | `lesson-integrity.spec.ts` 1 "the chart and the feedback name the same largest gap" at steps 20, 3, 0 | Closed (author) |
| Touch targets 32 px (tablet presets) and 34 px (landscape); chart 311 × 240 at 640 × 360; the plan lowered 44 to 34 | CX F8; CL S5, R6 | required | All main controls ≥ 44 px below 1000 px wide; sideways layout with the chart ≥ 300 × 280 and the run bar visible; plan back to 44 px. Phone portrait no longer pins the chart: proposed [ADR-0012](../adr/0012-phone-portrait-lesson-layout.md), pending owner | `lesson-integrity.spec.ts` "every size" (rendered target boxes, not containers) and "phone held sideways" | Closed (author) except the portrait pinning, which needs the owner's decision |
| Contour labels 11 px; light secondary lines 2.90 : 1 with opacity; test read only the primary stroke | CX F9; CL R1 | required | Labels 13 px; strokes and labels measured as drawn, with opacity, against the plot background | `lesson-integrity.spec.ts` "contours and labels have enough contrast as they are drawn" (lines ≥ 3, labels ≥ 4.5, both themes) | Closed (author) |
| The brief shows the five cases and 2/L before predicting | CX F10; CL A2 note | required | The brief before the lab has goal, question and method only; the theory moved after the lab as "read it after your first run", folded, readable without JavaScript | `scripts/verify_lesson_examples.py` (0 spoilers in pre-run texts); unit test "fixed texts contain no spoilers". A learner can still open the theory early: no client-side page can prevent that | Closed (author) |
| Bangla read-only path leaks "version 9.9.9 of PL-04 is not available here" | CX F11; CL C2, R9 | required | Every reader message has a Bangla form that keeps the field path and technical names | `explanation-engine.test.ts` (messages from the real `readRecord`, incl. version 9.9.9); browser damaged-record test | Closed (author) |
| Downsampling drops extrema in dense series with gaps | CX F12; CL C7 | required | At most `maxPoints` values; no line across a gap; the lowest and highest value of the series always kept; each run keeps its ends and extremes as far as its share allows; only when there are more runs than `maxPoints` are whole runs left out | `packages/ui/test/numbers.test.ts` (9,000 with every third missing; 12,000 alternating) | Closed (author) |
| Guide, provenance, quoted history and counts disagree | CX F13; CL S6, R11 | required | Guide rewritten (learning cycle, truth model, contours); fallback note gives script, seed and date; C01 and C02 quotations of the old log corrected to 39.0695 with the old wording visible; load count corrected | `pnpm check:docs`; `verify_lesson_examples.py` | Closed (author) |
| Tests find named defects, not their kind | CL T1, R10; CX mutation section | major | Independent oracles, model-based walks, property sweeps, integrated browser tests | [Section 9](#9-known-mutations) | see section 9 |
| A change of language drops the finished run | CL S3 | minor | Saved work is per learner, not per language; the other language replays it | `lesson-integrity.spec.ts` 5 "the other language shows the same work" | Closed (author) |
| Two Stop buttons do nothing after Pause with a silent worker | CL S4 | minor | The pause button cancels when the runtime no longer accepts a pause (`can(status, "pause")`, already tested in the runtime) | `lesson-gradient-descent.spec.ts` "after Pause, a second press stops the run, and Try again works": the worker is made silent by wrapping `Worker` in the test page; with the old Pause the test fails in all three engines | Closed (author) |
| Seed change after a run asks for a new prediction | CL S8; CX F3 note | minor | Seed and steps keep the hypothesis' prediction; only surface, start or rate ask again | `lesson-integrity.spec.ts` 4 "seed, steps and a repeat keep it, a new rate asks again" | Closed (author) |
| Arrow keys do not move between the chart tabs | CL S9 | minor | The two charts are a pair of toggle buttons (`aria-pressed`), reached with `Tab`; no tab pattern is claimed | axe at every size; keyboard cycle test | Closed (author) |
| Chart and title cut on phones; label touching the path | CL design | minor | Header in fixed rows; contour labels that the path runs through are left out (line stays) | layout and overflow tests; [gallery](#10-design) | Closed (author) |

### 3.3 Defects found during this phase

Found by the new tests, the CLS sweep, the gallery or CI, not by the audits. Each was corrected at its cause.

| Defect | Found by | Cause | Correction | Regression evidence |
| --- | --- | --- | --- | --- |
| Bangla answer to exercise 1 gave no step factors (English gave −1 and −2) | unit test "English and Bangla texts state the same numbers" | content | factors added | that test |
| Bangla lesson moved when its web font arrived: CLS 0.32 at 640 px, 0.53 at 820 px | sweep of 16 widths | question and choices changed line count; fallback font 5–8 % wider; tablet header wrapped | two-line minimum for the question and choices, fallback `size-adjust` 105 %, fixed header rows up to 1279 px when taller than 480 px (9d7b864) | CLS test, 16 widths × EN/BN in Chromium, worst value printed |
| English lesson at 768 px on Linux: CLS 0.536 (CI of 46de68e only; not reproducible on macOS) | CI | the tablet header wrapped with the Linux fallback font, the same mechanism as the Bangla 820 px shift | 9d7b864, as above | CI of a7fbde7 and later: the CLS test passes on Linux at all 16 widths in both languages |
| Title of the lesson clipped to 0 px at 640 × 360 | gallery | the fixed header rows of 8daeb97 also matched short landscape windows, where the header is one row | b32d964: fixed rows only below 640 px or above 480 px of height | N1 checks that the title and "Concept path" are drawn at 640 × 360; fails with the old rule in three engines |
| A step could be seen before it was saved as seen (reload gap) | CI, WebKit on Linux: two tests differed by one line of saved work | the step was recorded and saved in passive effects, a task after it was drawn | e260abc: layout effects | see blocker 5 |
| Menu arrow drawn in number fields, text areas and the file field | gallery | the arrow was on the shared `.tf-input` rule | c1028b2: arrow on `.tf-select` only | gallery |
| A pinned run bar over a radio button at 640 × 360 (axe `target-size`, Firefox) | axe | the radio lay 2 px under the pinned bar at scroll 0; which control lies there depends only on the scroll position | test: axe checks the page with the pinned bar hidden and then the bar alone (5f80178); every target is still checked, and N1 checks that a focused control is never hidden by it. The choice row, which is the real target, is 44 px | `lesson-integrity.spec.ts` "landscape" |

## 4. Non-destructive interaction

What each gesture on the path chart does:

| Input | Effect |
| --- | --- |
| Click, tap, double click, drag, wheel, pinch on the chart | Nothing. No attempt is created, cleared or changed. The page scrolls normally, also when a swipe starts in the chart |
| "Move start point" (button under the chart) | Opens move mode: a ring at the current start. Explains that nothing changes until "Use this start" |
| In move mode: tap or click a place, drag the ring with the primary pointer, arrow keys (Shift: ten times larger) | Moves the ring only. Keys move one coordinate and keep the other exactly (y₀ = 0.001 stays 0.001). The ring stays inside the allowed start range and the visible chart |
| Pointer cancelled by the browser, or a second finger | The ring goes back to where the gesture started |
| Escape or "Cancel" | Leaves move mode, nothing changed, focus back on "Move start point" |
| Enter or "Use this start" | If the place differs: a new attempt with the new start; the finished attempt stays in "Your runs". Focus returns to "Move start point" |
| Settings fields and sliders | The same as moving the start: an unfinished, unseen attempt changes in place; any other starts a new attempt |
| "Look at step", Back, "Back to step 0" on a finished run | Only what is shown; the record does not change |
| A run's entry under "Your runs" | Opens that record to look at; the unfinished attempt is kept and comes back |

Touch handling: the move ring captures its pointer only in move mode; WebKit ignores `touch-action` on SVG shapes, so the ring also prevents `touchmove` itself, and only while moving.

## 5. Experiment provenance

The rules are in [guide section 2](../laboratory-development.md#2-the-learning-cycle-and-what-a-run-says-about-its-prediction) and at the top of `apps/web/src/lib/attempt-machine.ts`. The states that the specification asked to distinguish:

| State | Where | Can it change? |
| --- | --- | --- |
| Draft | prediction form open, nothing saved | yes |
| Predicted (committed) | saved, no step shown | yes, until the first step is shown |
| Free exploration | attempt started without a prediction | its mode is fixed once it starts |
| Completed | snapshot of every computed row, mode and prediction | never; only its question can be answered, a correct answer is final |
| Imported | the file's settings start a normal attempt; the file's claim is kept apart | the claim is compared after the learner's own run; it is never shown as computed |
| Looking back | another finished run or an earlier step is shown | nothing changes |

The record, the comparison table, the stage strip and the export all read the same completed snapshot. The model-based test checks after each of 30,000 random actions that finished runs are unchanged, that mode and prediction equal an independent model, that no prediction is accepted after its result was seen, that the export agrees, and that exercises open exactly when earned.

## 6. Contour geometry

Every drawn level is the exact level set of the surface formula, solved for y: quadratic y = ±√((2c − x²)/25); valley y = x² ± √((2c − (1 − x)²)/10); saddle y = ±√(x² − 2c); two minima from (x² − 1)²/4 + y²/2 = c. Each branch is traced from end to end with points spaced by the cosine of an angle (smooth where y changes like a square root), and a piece is halved until its middle lies within 0.1 px of its chord, at most 12 times. Lines are cut at the plot frame, not clamped. Bound: each drawn corner lies on the level set up to float64 rounding; between corners the line deviates from the curve by at most the chord error, 0.1 px where the halving converged. The unit test allows 0.25 px and the browser test 0.6 px, because the SVG path is written with two decimals and read back through the axis labels. Full text: [guide 6a](../laboratory-development.md#6a-contour-lines).

| Test | Cases | Result |
| --- | --- | --- |
| `contour-geometry.test.ts` (6 contour tests of 9) | charts as the laboratory makes them: ordinary, far outside the start range, narrow and lopsided, on all four surfaces; branches at, just below and just above a saddle level; a search for any crossing of the level that has no line near it; label placement; the −40 counterexample | every corner on its level set, every drawn line within 0.25 px, no missing part |
| `lesson-integrity.spec.ts` 2 | 9 views incl. preset Saddle (5, 0.001) and its −40 level, three engines | every corner within 0.6 px; −40 error 0 |

## 7. Learning-cycle persistence

Stored (`localStorage`, key `tf-lesson/pl-04/2`, the old key is removed): for each attempt, settings, seed, prediction, whether it was carried, steps seen, finished or not, chosen answer; and the list of hypotheses whose result was seen (at most 200). Not stored: results, typed text, any "unlocked" state.

When it is written: in the same frame as the change, before the browser paints it. A step from the worker is recorded as seen (`OBSERVE_STEP`) in a layout effect, which React completes before it returns, and the store is saved in the next layout effect. So no step can be on the screen while the saved work says it was not seen.

| On loading | Effect |
| --- | --- |
| No saved work, malformed JSON, unknown version, wrong types, values out of range | fresh lesson; nothing opens |
| A finished attempt | its run is computed again (one run per task, QR-03) and replayed through the state machine; if the recomputed run does not end at the stored step, it is left out |
| An unfinished attempt | comes back with its steps seen, its prediction locked |
| A stored answer | is checked again; only a correct answer to a full cycle opens exercises and exploration |
| A second, different prediction for a hypothesis already seen | left out |
| Saved work that arrives after the learner already acted | ignored (RESTORE only into a fresh store) |

So a one-step run, an exploration run, an interrupted run or edited storage cannot open a stage unless the replayed evidence is a full cycle. Someone who writes a correct answer into storage by hand can still open the exercises: this protects learners from wrong states, not an examination.

## 8. Records of earlier runs

| Action | Shows | Changes |
| --- | --- | --- |
| Read a file or pasted text | its settings and kernel; that its result and prediction are not shown | nothing |
| "Try these settings myself" | a normal attempt with those settings | the learner predicts (unless that hypothesis was already seen), runs and explains as always |
| After the learner's own finished run of the same settings | whether the file's result agrees | the file's claim is never shown as computed |
| A record of another kernel version | read-only notice in the page language | nothing |
| A broken record | one alert naming the field | nothing |

Client-side code cannot keep a result secret from someone who opens the file in another program. The page only avoids showing it.

## 9. Known mutations

**Which mutations.** 59 faults, each written again for the rewritten code as the same fault: G1–G12 and R1–R13 (historical, 25), H01–H30 (Claude P04-R03, 30) and X1–X4 (Codex P04-R03, 4). Claude's audit counted 54 valid (25 + 29, H28 equivalent at the baseline); Codex's four are reported apart below and were not added to that count. The list and the runner are in [`scripts/mutation/`](../../scripts/mutation/): one mutation at a time in a separate worktree; checks in the order of a pull request (`verify_lesson_examples.py`, unit tests of `ui` and `web`, type check, build, then the two lesson specs in Chromium); the first failing check is recorded and the file restored. A mutation whose text is not found or that fails the type check detected nothing and is **invalid**; it was written again and run again. Every run began with an unmutated control, which passed (54 tests at eac08a9, 55 at 7f9bb1a, 57 at e6bcdb3).

**Results.** First run: the tests of Milestone 1 (eac08a9). Final: the candidate e6bcdb3. Its product code is identical to 7f9bb1a (empty `git diff` of `apps/web/src`, `packages/*/src`, `reference` and the verify script) and its tests only add to those of 7f9bb1a, so the 54 detected at 7f9bb1a were not run again; the other five were run at e6bcdb3.

| | Detected | Survived | Equivalent | Invalid | Detected of valid, non-equivalent |
| --- | --- | --- | --- | --- | --- |
| First run, 59 | 37 | 17 | 0 | 5 | 37 of 54 (69 %) |
| Final, 59 | 58 | 0 | 1 (H28) | 0 | 58 of 58 (100 %) |
| Critical only (43), first run | 30 | 11 | 0 | 2 | 30 of 41 |
| Critical only (43), final | 43 | 0 | 0 | 0 | 43 of 43 |

No critical mutation survives. The 17 survivors of the first run were each closed by a test of the fault's kind, not of the mutated line: English–Bangla claim and number checks (R6, R9, H19–H22, H30), closed forms for the inspector, stationary points, legend and arrow (H10, H15, H17, H18), factors from the formula (H08), confidence and overflow in records (H04, G11), notices (H09), the chart choice by keyboard (H26). Compilation failures and failures of unrelated tests were not counted: G6 and X1 are detected by a timeout, and in both the test waits for exactly what the fault removes.

**Invalid first forms.** G5, G7, G8 (two forms), H25 and H29 failed the type check (an unused variable, or lost narrowing). Each was written again as the same fault and detected.

**H28 is equivalent.** "Try again" calls `reset`. With the mutation it calls `session.reset()` instead of `session.init(gradientDescent, config, seed)`. In both states in which the worker is gone (`failed`, `interrupted`) the runtime allows `reset`, which restarts with the kernel, settings and seed of the last `init`; the page calls `init` again whenever the settings change, and `init` is allowed in both states, so these are always the current ones. No reachable state tells the two apart.

**Codex X1–X4**, reconciled apart: X1 (download click suppressed) is detected by the download of the record test; X2 (a completed cycle never restored) by `lesson-state.test.ts`; X3 (contour lines stop at x = 8) by "no part of a level set is missing"; X4 (near-ridge start treated as ridge) by the truth tests. All four were detected in both runs.

**Confirmation mutations D1–D4** (not part of the 59, not in any rate): inspector rows exchanged (∂f/∂x with ∂f/∂y, and back; loss with step size) and Pause that never stops a silent worker (S4). Each is detected at its own assertion.

**Limits.** The browser part of the runner uses Chromium only; the full suite runs in three engines. These 59 faults are now known to the author, so the result says that these faults are caught, not how many unseen faults would be. Codex's new holdouts measure that.

| Id | Severity | Fault | First run | Final | Detected by (final) |
| --- | --- | --- | --- | --- | --- |
| G1 | critical | wrong loss in the log | detected | detected | verify_lesson_examples: FAIL  PRECOMPUTED_EXERCISE2_LOG mismatch: |
| G2 | major | axis title black in dark | detected | detected | browser: lesson-integrity.spec.ts › The page at every size, also after the run › contours and labels hav |
| G3 | critical | path upside down | detected | detected | web unit: Direct manipulation coordinate round-trip mapSvgToData(mapDataToSvg(p)) === p |
| G4 | critical | x and y exchanged in the path | detected | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › texts, values and drawn points agree w |
| G5 | critical | path without line | invalid | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › texts, values and drawn points agree w |
| G6 | critical | path hidden on phones | detected | detected | browser: lesson-gradient-descent.spec.ts › Layout, CLS, keyboard, fonts › has zero page-level horizontal (timeout waiting for the path chart on a phone) |
| G7 | critical | solution always open | invalid | detected | browser: lesson-gradient-descent.spec.ts › When the worker fails › a blocked worker keeps Run locked, sh |
| G8 | major | export does nothing | invalid | detected | browser: lesson-integrity.spec.ts › 4. What a run says about its prediction › the switch for exploration |
| G9 | critical | export says exploration | detected | detected | web unit: never rewrite a result, a prediction or a mode, and open exercises only when earned |
| G10 | major | reset does nothing | detected | detected | browser: lesson-gradient-descent.spec.ts › When the worker fails › a blocked worker keeps Run locked, sh |
| G11 | critical | missing loss drawn as 0 | survived | detected | web unit: ends the loss of a run that overflowed with a gap, never with 0 |
| G12 | major | code line always 4 | detected | detected | browser: lesson-gradient-descent.spec.ts › Geometry of the path chart, formula and code › arrows follow  |
| R1 | critical | contours with x and y exchanged | detected | detected | web unit: labels are near their own line, inside the frame, and clear of points and each other |
| R2 | critical | arrow uphill | detected | detected | web unit: M3 & R2: Rendered −∇f arrow agrees with true screen-transformed negative gradient (< 0.1°) acro |
| R3 | critical | eta L = 2 as shrinking | detected | detected | web unit: the accepted explanation is true, and every other one on offer is false |
| R4 | critical | eta L = 1 as sign flip | detected | detected | web unit: the accepted explanation is true, and every other one on offer is false |
| R5 | critical | stale result on a new attempt | detected | detected | browser: lesson-gradient-descent.spec.ts › Geometry of the path chart, formula and code › arrows follow  |
| R6 | critical | Bangla: larger turned into smaller | survived | detected | web unit: the limit 2/L of the bowl is where the steps start to grow, in both languages |
| R7 | critical | Bangla: wrong answer key | detected | detected | web unit: the exercises have the same correct answers in both languages, worked out here |
| R8 | critical | every prediction is a match | detected | detected | web unit: a prediction is only called fitting if it is true, and only called wrong if it is false |
| R9 | critical | hint 0.8 instead of 0.08 | survived | detected | web unit: English and Bangla texts state the same numbers |
| R10 | critical | saddle key reversed | detected | detected | web unit: the accepted explanation is true, and every other one on offer is false |
| R11 | critical | old false two-minima claim: every start stays on its side | detected | detected | web unit: the accepted explanation is true, and every other one on offer is false |
| R12 | critical | wrong factor in the solution | detected | detected | web unit: never call a limit exact that is only near |
| R13 | major | smallest gap reported | detected | detected | web unit: finds the largest gap over all steps, above and below the curve |
| H01 | critical | switching exploration on relabels a predicted run | detected | detected | web unit: never rewrite a result, a prediction or a mode, and open exercises only when earned |
| H02 | critical | Reset forgets that steps were observed, so the prediction can be edited again | detected | detected | web unit: never rewrite a result, a prediction or a mode, and open exercises only when earned |
| H03 | major | changing the seed after a run keeps the old result under the new seed | detected | detected | web unit: follows the hypothesis: steps, seed and repeating keep it, another rate asks again |
| H04 | major | the exported confidence is always 3 | survived | detected | web unit: keeps the confidence that was given, from 1 to 5 |
| H05 | critical | valley: crossing and one-sided runs exchanged | detected | detected | web unit: the accepted explanation is true, and every other one on offer is false |
| H06 | critical | two minima: a start on x = 0 is not recognised as the ridge | detected | detected | web unit: the accepted explanation is true, and every other one on offer is false |
| H07 | critical | saddle feedback (English) gives factor 1 - eta for the escaping direction | detected | detected | web unit: give the factors of one step from the formula: 1 - eta for x, 1 - 25 eta and 1 + eta for y |
| H08 | critical | shown x factor is 1 - 2 eta | survived | detected | web unit: give the factors of one step from the formula: 1 - eta for x, 1 - 25 eta and 1 + eta for y |
| H09 | major | a wrong choice shows the explanation of the right one | survived | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › en: 14 runs worked out by hand accept  |
| H10 | critical | step size in the inspector shows the loss | survived | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › texts, values and drawn points agree w |
| H11 | critical | inspector shows the state of the step before | detected | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › texts, values and drawn points agree w |
| H12 | critical | comparison table repeats run A for run B | detected | detected | browser: lesson-integrity.spec.ts › 4. What a run says about its prediction › the switch for exploration |
| H13 | critical | axis and contour values are rounded to whole numbers | detected | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › texts, values and drawn points agree w |
| H14 | critical | contour labels show twice the level | detected | detected | browser: lesson-integrity.spec.ts › 2. Contours › every drawn point of every line has the loss that is w |
| H15 | critical | the saddle between the two minima is drawn and named as a minimum | survived | detected | browser: lesson-integrity.spec.ts › 2. Contours › every drawn point of every line has the loss that is w |
| H16 | critical | picking the start on the chart sets y0 with the wrong sign | detected | detected | browser: lesson-integrity.spec.ts › 3. The chart changes nothing by accident › the start point moves on  |
| H17 | critical | the arrow stays at the start point while the step moves | survived | detected | browser: lesson-integrity.spec.ts › 2. Contours › every drawn point of every line has the loss that is w |
| H18 | major | legend calls logarithmic contours evenly spaced and the reverse | survived | detected | browser: lesson-integrity.spec.ts › 2. Contours › every drawn point of every line has the loss that is w |
| H19 | critical | Bangla: smooth contraction described as flipping the sign | survived | detected | web unit: in every sentence of the explanation and every prediction choice |
| H20 | critical | Bangla: valley limit ten times too large | survived | detected | web unit: English and Bangla texts state the same numbers |
| H21 | critical | Bangla: oscillating and shrinking described as growing | survived | detected | web unit: in every sentence of the explanation and every prediction choice |
| H22 | critical | Bangla: prediction choices for cycling and growing exchanged | survived | detected | web unit: in every sentence of the explanation and every prediction choice |
| H23 | critical | 'I don't know yet' is judged as a prediction | detected | detected | web unit: does not grade a written answer, an honest 'I do not know' or an exploration |
| H24 | critical | gaps where the drawn curve is below the result are ignored | detected | detected | web unit: finds the largest gap over all steps, above and below the curve |
| H25 | major | the result is no longer announced to screen readers | invalid | detected | browser: lesson-integrity.spec.ts › 1. Explanations and grading › texts, values and drawn points agree w |
| H26 | minor | chart choice always reports the path chart as chosen | survived | detected | browser: lesson-integrity.spec.ts › 7. The stages by keyboard › on a phone the chart choice works by key |
| H27 | major | keyboard focus is invisible | detected | detected | browser: lesson-integrity.spec.ts › 7. The stages by keyboard › 360 x 800: every stage is reached with T |
| H28 | major | Try again does not start the worker again | survived | equivalent | no reachable state tells it apart, see below |
| H29 | major | an interrupted worker is treated as usable | invalid | detected | browser: lesson-gradient-descent.spec.ts › When the worker stops answering › after Pause, a second press |
| H30 | major | Bangla: a missing field is reported as a too large file | survived | detected | web unit: in the message for each kind of problem with a record, each one different |
| X1 | major | download click suppressed | detected | detected | browser: lesson-integrity.spec.ts › 4. What a run says about its prediction › the switch for exploration (timeout waiting for the download) |
| X2 | critical | a completed cycle is never restored | detected | detected | web unit: keeps what was seen even when the run itself is too old to be kept |
| X3 | critical | contour lines stop at x = 8 | detected | detected | web unit: no part of a level set is missing: wherever the height crosses the level, a line is near |
| X4 | critical | near-ridge start treated as ridge | detected | detected | web unit: English and Bangla offer the same sentences, in the same order, with the same answer |

## 10. Design

The rubric of the audits is not scored here. Measured changes on the same pages (Chromium, fresh page and after a 20-step run):

| Measure (CX F8, design table) | Baseline (CX) | Now |
| --- | --- | --- |
| 360 × 800, top of the prediction, fresh EN | 1,114 px | 230 px |
| 360 × 800, top of the learning rate, fresh EN | 2,338 px | 1,671 px (1,310 after the run, below the chart and run bar) |
| 1280 × 800, chart bottom to learning rate after the run | 443 px EN, 425 px BN | 290 px EN and BN |
| Cut headings, stage names, chart titles at 360, 390, 768, 1280, 640 × 360 | titles truncated | none |
| Sideways 640 × 360, path chart | 311 × 240, 167 px visible | ≥ 300 × 280, run bar visible (test) |
| Layout shift when the web fonts arrive late (150 ms), Chromium, 16 widths 325–1280 px | not measured at these widths; the sweep found 0.32 (BN 640 px) and 0.53 (BN 820 px) during this phase, and CI 0.536 (EN 768 px, Linux) | worst 0.0040 EN (888 px) and 0.0018 BN (1000 px) on macOS; passes ≤ 0.10 on Linux in CI |
| Choice rows of the prediction, 640 × 360 and 360 × 800, three engines | | ≥ 44 px (62 px in Bangla) |

Before (P04-C02, committed earlier) and after, same state: a 20-step run of the default bowl, top of the page.

| View | Before | After |
| --- | --- | --- |
| Desktop EN light | ![](screenshots/p04-en-desktop-light.png) | ![](screenshots/p04-c03-en-desktop-light.png) |
| Desktop EN dark | ![](screenshots/p04-en-desktop-dark.png) | ![](screenshots/p04-c03-en-desktop-dark.png) |
| Desktop BN light | ![](screenshots/p04-bn-desktop-light.png) | ![](screenshots/p04-c03-bn-desktop-light.png) |
| Desktop BN dark | ![](screenshots/p04-bn-desktop-dark.png) | ![](screenshots/p04-c03-bn-desktop-dark.png) |
| Tablet 768 | ![](screenshots/p04-en-tablet-768-light.png) | ![](screenshots/p04-c03-en-tablet-768-light.png) |
| Phone 360 | ![](screenshots/p04-en-mobile-360-light.png) | ![](screenshots/p04-c03-en-mobile-360-light.png) |
| Sideways 640 × 360 | ![](screenshots/p04-en-landscape-640x360-light.png) | ![](screenshots/p04-c03-en-landscape-640x360-light.png) |

What changed for the learner: the stage strip is the order of the work and leads to each part; the run bar holds the next action ("Explain the result", "Go to the exercises") and the reason when running is not possible; the question names its own steps and choices are full sentences of the mechanism; feedback separates what was computed from why; finished runs are listed. (Corrected in P04-C04, R04-11: "never lost" overstated it. This browser keeps the newest runs and the first full cycle, and what was predicted for an older run stays locked; see the retention rule in P04-C04.) Not done: nothing decorative was added.

The gallery was taken at b32d964 and later; later commits change tests and saved-work timing only, nothing drawn.

Open design points, for the audit and the owner: phone portrait does not pin the chart ([ADR-0012](../adr/0012-phone-portrait-lesson-layout.md), proposed); the sideways layout is dense; the Bangla texts need a qualified reader.

## 11. Commands, results and CI

**Commits** after the baseline, oldest first: 306aead, 8daeb97, 79f8076, eac08a9 (Milestone 1); 5139c28, c1028b2, 46de68e, 9d7b864, 9d00bba, fd80ee0, ba5c7ea, a7fbde7, b32d964, e260abc, 1d76643, 9b253b9, 5f80178, 923908c, 7f9bb1a, 0b1d115, 7a57989, 7b62f57, 62c3276, e6bcdb3 (corrections found by CI, the sweep, the gallery and the mutation runs; tests; the mutation runner); then this record. `packages/kernels`, `packages/runtime` and `reference/tf_reference/gradient_descent.py` are unchanged against the baseline.

**Local results** at e6bcdb3 with this record in the working tree (macOS, Node 26, Playwright's Chromium, Firefox and WebKit):

| Command | Result |
| --- | --- |
| `pnpm check` | passed (biome, tsc, typecheck of every package, boundaries, ruff, mypy, planning documents: 5 passed, 2 skipped that need `--full`, as at the baseline) |
| `pnpm test` | ui 30, kernels 119, runtime 282, web 60 passed; 0 failed |
| `pnpm test:reference` | pytest 79 passed; second methods 7 passed, 0 skipped |
| `pnpm build` | 21 files, 0 problems; lesson JS 142,762 B gzip (QR-04 budget 300,000); font budget and digests checked |
| `pnpm check:deps` | no known vulnerabilities |
| `pnpm check:secrets` | 160 commits scanned, no leaks |
| `pnpm test:e2e` | package browser tests 357 and 945, lab-ui page 39, web 291 in three engines; 0 failed, 0 flaky, 0 skipped |
| `pnpm self-test` | 101 cases: each planted defect found by the check meant to find it, each unchanged or corrected copy passing; 0 problems (1,033 s) |
| Mutation runs | [section 9](#9-known-mutations) |

**Performance**, a stand-in only: QR-02 and QR-03 are defined on the reference phone, which is a human gate. Chromium at 360 × 800 with the CPU slowed four times (CDP), this Mac, both languages: no main-thread task over 50 ms during a 20-step or a 500-step run (QR-03); 95th percentile of the 51 and 52 interactions over 16 ms (Event Timing, input to next paint: choice, slider and step keys, run controls, chart choice) 48 ms, 64 ms in one run under load from other processes (QR-02 budget 100 ms). Layout shift with late fonts: [section 10](#10-design).

**Remote CI.** Run 50224559130 on 46de68e failed: the English CLS at 768 px on Linux (0.536) and two WebKit tests that differed by one line of saved work; both are explained in [section 3.3](#33-defects-found-during-this-phase). Run 50227731753 on a7fbde7 passed every job except one Firefox test at 640 × 360 (the radio under the pinned bar, section 3.3); CLS passed on Linux at all widths. Run 50240099955 on a114c91 passed check, unit, reference, browser (CLS on Linux included), build, secrets and dependencies, and failed two jobs. CodeQL found `js/regex-injection` in the new mutation runner (ids from the command line were made into a pattern); they are now compared as strings. The self-test job was cancelled at its 20-minute limit, as on 46de68e and a7fbde7: two of its cases run the whole browser suite, which now takes about 11 minutes on that runner. Its limit is now 40 minutes; no check changed. The run on the final commit is named, with its result, in the PR #13 handoff comment; a record cannot name the CI run of its own commit.

## 12. Classification

Claimed by the author, and only if the remote CI of the final commit named in the PR #13 handoff comment passes every job, CodeQL included:

**P04-C03 TECHNICAL REMEDIATION COMPLETE — PENDING CODEX P04-R04 AND HUMAN VERIFICATION**

Still open, and not for the author to close: the independent audit P04-R04 by Codex, including its own unseen mutations and a design score; the owner's decision on [ADR-0012](../adr/0012-phone-portrait-lesson-layout.md); the human gates of [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) (physical phone, five usability sessions, VoiceOver in English and Bangla, qualified review of the Bangla texts and the mathematics), none of which has been carried out; QR-02 and QR-03 on the reference phone. PR #13 is not merged, nothing is deployed, P05 has not begun.
