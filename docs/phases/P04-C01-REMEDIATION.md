# P04-C01 Remediation Record — Scientific Accuracy, Learning Cycle, Layout Stability & Verification

**Status:** **REMEDIATION COMPLETE — READY FOR TARGETED INDEPENDENT RE-AUDIT (`P04-R02`) — NOT FINALLY ACCEPTED.**

- **Primary Implementer:** Gemini
- **Independent Reviewer:** Claude (`P04-R01` verdict: `ACCEPT WITH CONDITIONS`, Design Score `67/100`)
- **Audited `P04-R01` Baseline SHA:** `5ea9299a48902c0847bb8922b26dc4d97a05e56d`
- **Branch / PR:** `feature/p04-first-scientific-laboratory` → `dev` (PR #13)
- **Scientific Foundations Preserved:** Zero edits to `packages/kernels/src`, `packages/runtime/src`, `reference/`, or scientific tolerances; `RANGES.steps` (`[1, 500]`) unchanged; zero algorithm duplication in UI.

> **Honesty notice:** Physical-phone measurements (`PL-04`), five informal usability sessions (`S1`–`S5`), and manual macOS VoiceOver testing remain **`PENDING HUMAN EXECUTION — NOT PASSED`**. This remediation record reports only reproduced technical and automated evidence.

---

## 1. Owner Decision on Deferred Physical-Phone Kernel Benchmarks

In accordance with the repository owner's explicit decision during P04-C01:

- **Physical-phone testing of `PL-04` remains mandatory for P04** (including `QR-02` `p95 < 100 ms` control-to-visual response, `QR-03` no main-thread task `> 50 ms`, `QR-04` `<= 300 KB` gzip JS, and the `10 s` run-time ceiling).
- **Physical-phone timing for `PL-06`, `PL-22`, and `PL-24` is moved to their respective implementation phases** (`PL-06` → `P06`, `PL-22` → `P07`, `PL-24` → `P08`) because those kernels do not yet exist in P04. The original `10 s` threshold is preserved unchanged (if any exceeds `10 s` on the reference phone, it must be precomputed and labelled).
- Updated in [19-IMPLEMENTATION-ROADMAP.md](../planning/19-IMPLEMENTATION-ROADMAP.md), [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md), and [P04-ACCEPTANCE.md](P04-ACCEPTANCE.md).

---

## 2. Complete Findings Register (`A1`–`A9`, `B1`–`B6`, `N1`, `C1`–`C10`)

### A. Mandatory Blockers (`A1`–`A9`)

| ID | Original `P04-R01` Defect | Root Cause & Correction | Regression Proof | Status |
| --- | --- | --- | --- | --- |
| **A1** | Transfer Exercise 2 printed wrong, unlabelled losses (`25.0000, 29.8831, 39.0695, 54.7824, 80.8588`; corrected in P04-C03, this record first quoted the step-2 value as 39.0894) for `η = 0.09`. | Recomputed from 60-digit `Decimal` reference (`reference/tf_reference/gradient_descent.py`): exact losses for quadratic `(5, 1), η = 0.09`, steps 0–4 are **`25.0000, 29.8825, 39.0894, 54.7821, 80.3840`**. Marked **`Precomputed`** / **`পূর্ব-হিসাবকৃত`** with generating script `scripts/verify_lesson_examples.py` in both EN and BN; wired into `pnpm check:docs`. | `scripts/verify_lesson_examples.py` rejects `29.8825 -> 17.5000`; verified in 3-browser `lesson-gradient-descent.spec.ts` (`A2`). | **CLOSED** |
| **A2** | Default landing page disclosed default-run answers (`1.171194`, `0.003171`), Transfer Q2 spoiled preset `η = 0.09`, and `Show full solution` revealed untested rates (`0.04, 0.08, > 0.08`). | Replaced Preset 3 with `η = 0.085`; replaced Q1 with a non-preset unscaled-feature quadratic (`L = 100`, plain `η` choices); locked Transfer exercises in DOM until at least one predicted run completes; replaced multi-rate solution with `buildScopedSolution` scoped strictly to the completed run's active rate; enforced `>= 2` steps (or stationary/overflow) for solution unlock. | 3-browser `A2` test verifies zero default spoilers on fresh EN/BN loads, locked transfer exercises, 1-step non-unlock, and rate-scoped solution; `A9e` mutation caught. | **CLOSED** |
| **A3** | Learner could click `Edit prediction` after observing results and export the rewritten answer as their original prediction. | Integrated runtime `Gate` (`predict`, `finishRun`, `explore`, `modeOf` from `@tensorfoundry/runtime`); added `lockedAfterObservation` to `PredictionGate` so `Edit prediction` is removed once any computed step is observed; added `New prediction attempt (resets to step 0)` which resets to step 0 before permitting a fresh draft; recorded completed runs once per terminal completion so later toggles never overwrite `originalPrediction` or `mode`. | 3-browser `A3` test verifies `Edit prediction` is absent post-run, exported `tf-experiment/1` preserves original prediction & `"prediction"` mode, and `New prediction attempt` resets to step 0. | **CLOSED** |
| **A4** | Missing Explain step and prediction feedback (`Predict → Experiment → Observe → Compare → Explain → Transfer`). | Added 5-stage scientific cycle stepper (`1. Predict … 5. Transfer`) and a dedicated **`Observe, compare & explain`** panel displaying the immutable original prediction alongside computed evidence, deterministic evidence-based feedback (matching/differing for choice, max `Δ` for drawn curves, verbatim ungraded preservation for typed text, honest encouragement for `"I don't know yet"`), a surface-specific mathematical mechanism challenge (`buildExplainChallenge`), an optional separate post-experiment reflection input, and `Original prediction`, `Observed behaviour`, and `Run mode` rows in `ComparisonTable`. | 3-browser `A3/A4` and mobile `360 px` tests complete the entire Predict → Run → Observe → Compare → Explain → Transfer flow end to end. | **CLOSED** |
| **A5** | On phones (`360–640 px`), 2D path chart was hidden inside a `42dvh` sticky inner scroll box. | Added `variant="lesson"` (`tf-workspace--lesson`) in `WorkspaceShell`: on phones (`< 768 px`), `.tf-workspace__visual` uses `position: static; max-height: none; overflow: visible;` so both Loss and 2D Path charts render cleanly in normal document flow without nested scrolling; on compact landscape (`640..932 × <= 480 px`), added explicit `Loss vs. step` / `2D path (x, y)` tabs. | 3-browser `A5` test verifies `position: static`, `overflowY: visible`, unclipped `.tf-path-svg` (`width >= 260 px`, `height >= 160 px`) with rendered path at `360 × 800`, and working landscape switcher at `640 × 360`; `A9d` mutation caught. | **CLOSED** |
| **A6** | Six scientifically false statements in EN/BN prose (unconditional two-minima basin, "monotonically", sign flip at `2/L` instead of `1/L`, seed accelerating divergence, "zero gradient everywhere", valley curvature growing toward `(1, 1)`). | Audited and corrected all six claims in both English and Bangla (`gradient-descent-lesson.ts`, `en/lessons/gradient-descent.astro`, `bn/lessons/gradient-descent.astro`): documented exact eigenvalue regimes (`0 < ηλ < 1`, `ηλ = 1`, `1 < ηλ < 2`, `ηλ = 2`, `ηλ > 2`); qualified two-minima basin to small steps near the trough (`0 < |x₀| <= 1.5, |y₀| <= 1.5, η <= 0.1`, verified across 160 kernel cases plus the `(3.5, 1, 0.1)` counterexample in `verify_lesson_examples.py`); removed all false seed/monotonicity/saddle/valley claims. | `scripts/verify_lesson_examples.py` checks all 160 two-minima cases + counterexample and enforces corrected text on every `pnpm check`. | **CLOSED** |
| **A7** | Severe layout shifts (`CLS 0.61–0.77` vs `<= 0.10` limit) at Bangla `768 px` and English `881–896 px` when webfont swap collapsed the `h1` from 2 lines to 1 line. | Placed `.tf-workspace--lesson .tf-workspace__title-row` and `.tf-workspace__heading` on their own full-width row below `1200 px` (reset to `auto` on compact landscape `640..932 × <= 480`), eliminating header line-count transitions on font load. *(P04-R02 subsequently identified remaining phone-width CLS shifts at `390 px` (`0.112` EN, `0.225` BN) and `325–350 px` under longer `120–400 ms` font delays; these were structurally eliminated in [P04-C02-REMEDIATION.md](P04-C02-REMEDIATION.md) with worst CLS `0.0086` EN and `0.0365` BN across 28 widths `320..1920 px`.)* | 84-run C01 sweep closed `768 px` and `884–896 px`; **P04-C02 closed all remaining phone/tablet widths (`<= 0.0365` across 56 delayed-font loads)**. | **CLOSED IN P04-C02** |
| **A8** | 2D path chart axis titles (`x`, `y`) rendered black on dark background (`1.30:1` contrast vs `4.5:1` WCAG AA). | Replaced unstyled `.tf-chart-axis-title` with `.tf-chart-label tf-chart-label--ink` (`fill: var(--tf-ink)`) and added `.tf-point-computed` (`fill: var(--tf-computed); stroke: var(--tf-bg)`) so every chart title, tick, and active point meets WCAG AA in both themes. | 3-browser `A8` test measures actual computed RGB contrast ratios in light & dark modes (`>= 4.5:1`); mutating fill to `#000000` reproduces exact **`1.30:1`** failure (`1.3025 < 4.5`). | **CLOSED** |
| **A9** | Ten planted defects (`a`–`j`) escaped the previous P04 test suite; no tests for file import, export/import round trip, keyboard walk, or landscape. | Replaced shallow assertions in `apps/web/test/lesson-gradient-descent.spec.ts` (57 tests across Chromium, Firefox, WebKit) with SVG vertex geometry checks, mobile path visibility checks, export/file-import round trip, Reset verification, non-finite overflow gap check (`—`, never `0`), per-surface code highlight check, and keyboard traversal. | **12/12 targeted mutations (`A1`, `A8`, `A9a`–`A9j`) executed and caught** (exact proof table in Section 3 below). | **CLOSED** |

### B. Additional Technical Findings (`B1`–`B6`, `N1`)

| ID | Finding | Correction & Evidence | Status |
| --- | --- | --- | --- |
| **B1** | Dead `Run`/`Next step` and disabled `Reset` after worker loss/block; solution & Export unlocked on 0-step failure. | Updated `RunBar` (`"interrupted"` disables `Run`/`Next step`, keeps `Reset` enabled) and `GradientDescentLessonLab` (`workerUnavailable` disables `Run`/`Next step`, locks solution & Export, renders kernel-verified **`Precomputed`** fallback notice, and retries worker initialization cleanly via `Reset experiment`). Verified across 3 browsers with blocked worker route (`test B1`). | **CLOSED** |
| **B2** | Scrubbing back from step 20 to step 10 hid behaviour, Explain panel, solution, and Export. | Separated `activeCompletedRun` (retained for the active configuration while scrubbing) from inspected `view.step`, with an explicit `Inspecting historical step t of N` banner. Verified in 3-browser `B2` test. | **CLOSED** |
| **B3** | Free Exploration unlocked from 3 `"I don't know yet"` saves with zero runs; 1-step run opened full solution. | Free Exploration now unlocks **only after completing a full predicted cycle (`Predict → Run → Explain`)**, and exploration runs are explicitly badged **`Exploration`** on the stepper, `ComparisonTable`, and exported JSON (`mode: "exploration"`). 1-step runs no longer unlock `Show full solution`. Verified in 3-browser `A2` and `B3` tests. | **CLOSED** |
| **B4** | `P04-HUMAN-VERIFICATION.md` weakened `QR-02`/`QR-03` to `LCP`/`INP`; `PL-06/22/24` missing; mobile preset buttons `< 44 px`. | Restored authoritative **`QR-02` (`p95 < 100 ms` control-to-visual response)** and **`QR-03` (`<= 50 ms` main-thread task)** in [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) (separating LCP/INP); recorded owner decision moving `PL-06`/`PL-22`/`PL-24` phone timing to `P06`/`P07`/`P08` while keeping `PL-04` mandatory in P04; raised mobile `.tf-preset-row .tf-segmented__btn` `min-height` to `44 px`. Physical-phone execution remains `PENDING HUMAN EXECUTION`. | **CLOSED (spec) / HUMAN GATE PENDING** |
| **B5** | Layout defects `a`–`g` (missing padding on controls/record/transfer; `<legend>` cut by border; raw LaTeX instead of MathML for surface; code line 6 clipped; landscape toolbar clipped; desktop first-screen text-only; 2D path missing contours, `-∇f` arrow, and marker legend). | Fixed all 7: added consistent panel padding (`B5a`); wrapped exercise cards in outer bordered container with borderless `<fieldset>` (`B5b`); rendered BOTH active surface formula and update rule in native `<mtable>` MathML (`B5c`); wrapped Python code lines to `<= 38` chars (`B5d`); wrapped landscape chart toolbar actions and hid compact topbar badge overlap (`B5e`); compacted desktop intro + `<details>` derivation so charts & Prediction Gate appear above the fold at `1280 × 800` (`B5f`); added kernel-derived marching-squares level-set contours, `-∇f` arrow, active-point color token, and spaced legend (`B5g`). Verified in 3-browser tests and visually inspected screenshots. | **CLOSED** |
| **B6** | Highlighted code line was hardcoded (`2` or `4`) regardless of surface or kernel events. | Mapped `activeLine` from PL-04 `KernelEvent.line` (`"gradient"`, `"update"`, `"loss"`) to per-surface `codeLines` (`4` quadratic, `6` valley, `4` saddle, `5` two-minima). Verified across all 4 surfaces in 3 browsers (`B6` / `A9j`). | **CLOSED** |
| **N1** | No keyboard focus-obscuration test on live lesson across portrait, landscape, and desktop. | Scoped mobile `scroll-padding-top: 16px` for `.tf-workspace--lesson`, tuned landscape `scroll-padding-top: 136px`, and added 3-browser forward (`Tab`/`Alt+Tab`) and reverse (`Shift+Tab`/`Alt+Shift+Tab`) occlusion test at `360 × 800`, `640 × 360`, and `1280 × 800`. | **CLOSED** |

### C. Minor Findings (`C1`–`C10`)

| ID | Minor Finding | Resolution | Status |
| --- | --- | --- | --- |
| **C1** | 2D path table truncated at step 199 of 500. | Always includes step `0`, `activeStep`, and final step (`500`) in accessible 2D path table; verified in 3-browser 500-step valley test. | **CLOSED** |
| **C2** | Bangla untranslated errors, `"snapshots"`, inconsistent `"computed"` words. | Unified on `হিসাবকৃত` / `পূর্ব-হিসাবকৃত`, localized `স্ন্যাপশট`, and localized worker/import runtime error messages via `localizeRuntimeError`. | **CLOSED** |
| **C3** | Imported record's stored summary was never shown as unverified after recomputation. | Displays an explicit `Unverified claim from imported record` / `আমদানিকৃত রেকর্ডের অযাচাইকৃত দাবি` notice after prediction + recomputation; verified in 3-browser round-trip test. | **CLOSED** |
| **C4** | Keyboard focus order placed prediction late after settings/import. | Preserved Prediction Gate immediately beside the visual charts in workspace order (`order: 2` on mobile/tablet; top of right column on desktop) and before Transfer exercises/import. | **CLOSED** |
| **C5** | Screen reader did not hear run outcome upon completion. | Added polite `aria-live="polite"` status announcement reporting completed step count, final loss, and observed behaviour in EN and BN. | **CLOSED** |
| **C6** | No Cancel button on `RunBar`; fast 500-step run finishes in ~50 ms. | Documented truthfully in prose that PL-04 runs cleanly in a Web Worker without claiming slow step-by-step animation; pause/cancel remains available through `Session` when running longer/heavier kernels in later phases. | **CLOSED (noted)** |
| **C7** | Dense-gap downsampling dropped peaks and exceeded `maxPoints` on 10k–20k synthetic inputs. | Updated `splitFiniteSegments` in `packages/ui/src/format/numbers.ts` to preserve each run's global extremum under `budget <= 3` and trim down to `1` when dense run counts exceed `maxPoints / 2`. Verified in `packages/ui/test/numbers.test.ts` (2,500/2,500 peaks on 10k; 5,000/5,000 peaks in `<= 5,000` points on 20k). | **CLOSED** |
| **C8** | `P04-ACCEPTANCE.md` cited Python `3.13`, `uv 0.11.6`, `pip-audit`. | Corrected to Python `3.14.11`, `uv 0.13.15`, `uv audit` in [P04-ACCEPTANCE.md](P04-ACCEPTANCE.md). | **CLOSED** |
| **C9** | `VOICEOVER-CHECKLIST.md` pointed testers to 404 specimen routes on port `4173`. | Rewrote [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) around the live production routes on port `4173`, with optional legacy specimens clearly placed on port `4175` after `build:specimens`. | **CLOSED** |
| **C10** | No committed light/dark lesson screenshots. | Committed 5 visually inspected light & dark English/Bangla screenshots in [docs/phases/screenshots/](screenshots/) and added `"docs/phases/screenshots/"` to `scripts/validate_planning.py`. | **CLOSED** |

---

## 3. Targeted Mutation Proofs (`A1`, `A8`, `A9a`–`A9j` — 12 / 12 Caught)

Each defect below was deliberately planted in an isolated temporary edit, rebuilt, executed against the actual test suite, verified to fail for the exact intended reason, and immediately reverted:

| Defect | Planted Mutation | Caught By | Observed Failure |
| --- | --- | --- | --- |
| `A1` | Change Exercise 2 step-1 loss `29.8825 -> 17.5000` | `scripts/verify_lesson_examples.py` | `FAIL PRECOMPUTED_EXERCISE2_LOG mismatch` |
| `A8` | Force path axis title fill `#000000` in dark mode | `lesson-gradient-descent.spec.ts` (`A8`) | `dark mode path axis title "x" contrast 1.30:1 < 4.5:1 (Received: 1.3025)` |
| `A9a` | Invert `mapY` sign in `TrajectoryPathChart.tsx` | `lesson-gradient-descent.spec.ts` (SVG coords) | `Step 0 (y=+1) must render above step 1 (y=-0.75): Expected < 3.5, Received 222` |
| `A9b` | Swap `mapX(p.y)` / `mapY(p.x)` in `TrajectoryPathChart.tsx` | `lesson-gradient-descent.spec.ts` (SVG coords) | `Step 0 (y=+1) must render above step 1 (y=-0.75): Expected < -32.2, Received 7.8` |
| `A9c` | Empty `d=""` on `<path class="tf-line-computed">` | `lesson-gradient-descent.spec.ts` (SVG coords) | `2D path line must exist and have coordinate data: Received ""` |
| `A9d` | Hide `.tf-path-chart` on mobile (`< 768 px`) | `lesson-gradient-descent.spec.ts` (`A5/A9d`) | `1 failed` (mobile 2D path bounding box invisible) |
| `A9e` | Hardcode `allowSolution={true}` on `HintLadder` | `lesson-gradient-descent.spec.ts` (`A2`) | `expect(Show full solution).toHaveCount(0) failed: Expected 0, Received 1` |
| `A9f` | Short-circuit `handleExportRecord` as no-op | `lesson-gradient-descent.spec.ts` (`A9f-h`) | Timeout waiting for `data-testid="last-exported-record"` |
| `A9g` | Hardcode `mode: "exploration"` in `handleExportRecord` | `lesson-gradient-descent.spec.ts` (`A9f-h`) | `Expected "prediction", Received "exploration"` |
| `A9h` | Short-circuit `handleResetRun` as no-op | `lesson-gradient-descent.spec.ts` (`A9f-h`) | `expect("Step 0 / 20").toBeVisible() failed` |
| `A9i` | Push `{ x: maxShown + 1, y: 0 }` instead of `y: null` on overflow | `lesson-gradient-descent.spec.ts` (`A9i`) | `Expected substring "—", Received "50.0000"` |
| `A9j` | Hardcode `if (updateEvt) return 4;` in `activeLine` | `lesson-gradient-descent.spec.ts` (`B6/A9j`) | Narrow valley active line: `Expected 6, Received 4` |

---

## 4. Measured Performance, Budgets & Visual Evidence

- **Production static bundle (`pnpm build`):**
  - `/` (status page): `957 B` gzip HTML, `0 B` external JS, `0 B` inline JS, `0 B` CSS.
  - `/en/lessons/gradient-descent/`: `15,203 B` gzip HTML, `7,134 B` gzip CSS, **`129,332 B` gzip JS** (`<= 300,000 B` `QR-04` budget; 57% headroom), **`112,892 B` cold-load fonts** (`<= 120,000 B`, `0 B` Bengali).
  - `/bn/lessons/gradient-descent/`: `16,544 B` gzip HTML, `7,134 B` gzip CSS, **`129,332 B` gzip JS** (`<= 300,000 B`), **`372,840 B` cold-load fonts** (`<= 400,000 B`, `0 B` Latin UI/Serif webfonts).
- **Layout stability (`A7`):** 84-load Chromium sweep across `320..1440 px` (EN & BN, delayed & non-delayed fonts) produced worst CLS = **`0.0708 <= 0.10`** (`0` exceedances), and boundary sweep across `768, 884, 888, 896, 1200..1280 px` produced worst CLS = **`0.0061 <= 0.10`**.
- **Committed visual evidence (`C10`):**
  - [p04-en-desktop-light.png](screenshots/p04-en-desktop-light.png) — English `1280 × 800` Light initial above-the-fold view.
  - [p04-en-desktop-dark.png](screenshots/p04-en-desktop-dark.png) — English `1280 × 800` Dark 2D path with contours, `-∇f` arrow, active point, legend, and highlighted Python code.
  - [p04-bn-desktop-light.png](screenshots/p04-bn-desktop-light.png) — Bangla `1280 × 800` Light 2D path, Observe/Compare/Explain panel, and Transfer exercises.
  - [p04-bn-desktop-dark.png](screenshots/p04-bn-desktop-dark.png) — Bangla `1280 × 800` Dark full workspace with MathML surface & update equations.
  - [p04-en-mobile-360-light.png](screenshots/p04-en-mobile-360-light.png) — English `360 × 800` Mobile Light unclipped 2D path and immutable saved prediction.

---

## 5. Pending Human Verification Gates (Block Final P04 Acceptance)

1. **Physical-phone measurements (`PL-04` only per owner decision):** `PENDING HUMAN EXECUTION — NOT PASSED` ([P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md), Gate 1).
2. **Five informal usability sessions (`S1`–`S5`):** `PENDING HUMAN EXECUTION — NOT PASSED` ([P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md), Gate 2).
3. **Manual macOS VoiceOver testing (EN & BN, deferred from P03):** `PENDING HUMAN EXECUTION — NOT PASSED` ([VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md)).

---

## 6. Targeted Independent Re-Audit Checklist (`P04-R02` for Claude)

1. Confirm zero changes to `packages/kernels/src`, `packages/runtime/src`, and `reference/`.
2. Run `pnpm check`, `pnpm test`, `pnpm test:reference`, `pnpm build`, `pnpm test:e2e`, `pnpm check:deps`, `pnpm check:secrets`, and `pnpm self-test`.
3. Re-verify `A1`–`A9`, `B1`–`B6`, `N1`, and `C1`–`C10`, including independent CLS measurements at Bangla `768 px` and English `881–896 px`, dark-mode 2D path contrast (`>= 4.5:1`), mobile `360 px` & landscape `640 × 360` visual inspection, and the `A9` mutation suite.
4. Confirm owner roadmap deferral (`PL-06` → `P06`, `PL-22` → `P07`, `PL-24` → `P08`) and verify all three human gates remain explicitly `PENDING HUMAN EXECUTION — NOT PASSED`.
