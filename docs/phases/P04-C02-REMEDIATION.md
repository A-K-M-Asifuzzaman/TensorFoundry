# P04-C02 Remediation Record — Scientific Integrity, Educational State Architecture, Invariant Verification, and Instrument-First Design

**Classification:** **P04-C02 TECHNICAL REMEDIATION COMPLETE — PENDING P04-R03 AND HUMAN VERIFICATION.**

- **Repository:** `https://github.com/A-K-M-Asifuzzaman/TensorFoundry`
- **Pull Request:** `#13` (`feature/p04-first-scientific-laboratory` → `dev`)
- **Primary Implementer:** Gemini
- **Independent Reviewer:** Claude (`P04-R02` returned `ACCEPT WITH CONDITIONS`, Design Score `68/100`; `P04-R03` targeted independent verification pending)
- **Audited `P04-R02` Baseline Commit:** `f71594e96ba2bb2b0cb59914d9b15e8dfd8e2a2d`
- **Accepted Scientific Foundation Preserved:** `git diff 5ea9299 -- packages/kernels/src packages/runtime/src reference` is **empty** (zero edits to accepted `PL-04` float64 kernel, worker runtime, random streams, or scientific references; `RANGES.steps` `[1, 500]` preserved unchanged).

> **Honesty notice:** Do not self-certify a design score or final acceptance. Physical-phone measurements (`PL-04`), five informal usability sessions (`S1`–`S5`), manual macOS VoiceOver testing (EN & BN), and qualified human subject/language review remain **PENDING HUMAN EXECUTION — NOT PASSED**.

---

## 1. Complete Findings Traceability Matrix (`M1`–`M5`, `R1`–`R11`, Open Originals & Minors)

| Finding | Severity | Root Cause in `f71594e` | Architectural Correction in `P04-C02` | Automated Proof | Status |
| --- | --- | --- | --- | --- | --- |
| **`M1` (`A3`)** | Merge Blocker | Dual sources of truth (`Gate` vs `uiPredictionsByHyp` + `activeCompletedRun`) caused UI/Export mismatches after Reset/Edit, `steps` change (`20→21`), pre-run Edit (`A→B`), `New prediction attempt` (old result stayed visible, second run mislabelled `Exploration`), and re-import. | Created single-source pure `ExperimentAttempt` state machine (`apps/web/src/lib/attempt-machine.ts`) with monotonic `attemptId`, `awaitingWorkerReset` guard, immutable post-observation `originalPrediction`, and single-source `buildExperimentRecordFromSnapshot`. | `attempt-machine.test.ts` (all 5 `M1` rows + 20,000 random transitions) + 3-browser `lesson-gradient-descent.spec.ts`. | **CLOSED (Tech)** |
| **`M2` (`A4`)** | Merge Blocker | `buildExplainChallenge` and `buildScopedSolution` checked only `lr`, ignoring `x0`, `y0`, `near`, and `undecided` — accepting false claims on Quadratic `y0 = 0` (`η = 0.09, 0.07`), Two-minima `(0, 1)` saddle `(0, 0)`, Valley `η = 0.041` (`undecided`), short 5/10-step `undecided` runs (`"differs"`), and Valley hint 2 (`η = 0.01`). | Built deterministic evidence-grounded engine (`apps/web/src/lib/explanation-engine.ts`) deriving every classification (`y-inactive`, `smooth`, `one-step`, `alt-shrink`, `cycle`, `grow`, `tm-saddle-ridge`, `val-undecided`, `insufficient_evidence`) from the immutable `CompletedRunSnapshot` + exact analytic math; qualified Valley hint 2 for `η = 0.01`. | `explanation-engine.test.ts` (against live `PL-04` kernel in EN & BN) + 3-browser `M2` live test. | **CLOSED (Tech)** |
| **`M3`** | Merge Blocker | `TrajectoryPathChart` clamped `x2` and `y2` independently, rotating the `−∇f` arrow by `9°–138°` (pointing down instead of up on Saddle `(5, 1)`). | Built `computeDescentArrow` in `apps/web/src/lib/contour-geometry.ts` using exact screen-space Jacobian + uniform ray-box intersection `tMax` (`< 0.1°` error across 400 points; Saddle `(5, 0.001)` step 0 verified `dx = -30, dy = -0.01`, `0.00°` error). | `contour-geometry.test.ts` (400 random points `< 0.1°` + strict descent `f(p + ε·d) < f(p)`) + 3-browser SVG `< 1°` check. | **CLOSED (Tech)** |
| **`M4` (`A7`)** | Merge Blocker | Multi-line wrapping callouts, wrapping stage pills (`2→1` rows at `390 px`), wrapping title-row badge (`325–350 px`), wrapping chart header (`506–535, 884–896 px`), and wrapping legend caused CLS `0.112–0.271` under `120–400 ms` font delays. | Replaced tall intro callouts with single-line collapsible `.tf-lesson-brief`; single-row `.tf-stage-strip`; single-row truncated `.tf-workspace__heading` & `.tf-chart-frame__title-group`; deterministic 2-row `.tf-chart-frame__header`; `min-height: 42px` `.tf-chart-legend`. | 56-load delayed-font sweep (`28 widths × 2 locales`, `320..1920 px`): worst EN = **`0.0086`**, worst BN = **`0.0365`** (`<= 0.10`, `0` exceedances). | **CLOSED (Tech)** |
| **`M5`** | Merge Blocker | Drawn-prediction feedback (`largest gap at step X`) computed against playback-truncated `lossSeries`, shifting to `step 0, Δ = 0.0000` when scrubbing back. | Stored immutable `fullLossSeries` (`0..finalStep`) inside `CompletedRunSnapshot`; `computeMaxDrawnGap` evaluates exclusively against `snap.fullLossSeries`. | `explanation-engine.test.ts` (`M5/R13`) + 3-browser scrub-to-0 invariance test. | **CLOSED (Tech)** |
| **`R1`** | Required | `22×22` contours were `17–41 px` off, `1.26:1` dark / `1.36:1` light contrast, unlabelled, uneven, and cropped half of the bowl. | Implemented `56×56` marching-squares with asymptotic decider, full symmetric framing, nice linear/log levels with inline numeric halos (`>= 22 px` marker clearance), and high-contrast strokes (`6.1:1` light / `7.1:1` dark primary, `>= 3.4:1` minor). | `contour-geometry.test.ts` (`< 4%` midpoint residual on all 4 surfaces) + 3-browser contrast (`>= 2.8:1`) & label assertions. | **CLOSED (Tech)** |
| **`R2`** | Required | Fresh page exposed Hint 3 (`0.04`, `0.08`) and misconception box stated `1/L` & `2/L` thresholds upfront. | Split `preRunHints` (2 non-spoiler observation hints) vs `hints` (3 post-run hints); rewrote `misconceptionBody` as a testable hypothesis without disclosing thresholds. | `explanation-engine.test.ts` + 3-browser `R2` test expanding all pre-run hints. | **CLOSED (Tech)** |
| **`R3` (`B3`)** | Required | Transfer exercises unlocked before Explain, after 1-step `"I don't know yet"`, and after wrong Explain checks. | `canUnlockTransfer` and `canUnlockExploration` both require `completedFullCycle` (`mode === "prediction"` + substantive `>= 2` step / stationary / overflow run + **CORRECT** Explain check). | `attempt-machine.test.ts` (`R3/B3`) + 3-browser `A2 & R2 & R3` test. | **CLOSED (Tech)** |
| **`R4`** | Required | Running Exploration on same settings overwrote prior predicted run, re-locked Transfer (`2→0`), and flipped comparison/export to Exploration. | `completedAttempts` is append-only keyed by monotonic `attemptId`; `completedFullCycle` is monotonic; Exploration on same settings mints a fresh `attemptId` preserving earlier predicted attempt & Transfer. | `attempt-machine.test.ts` (`R4`) + 3-browser `M1/R4` test. | **CLOSED (Tech)** |
| **`R5`** | Required | `Observe & explain` separated 2D Path from `η` by `1,377 px`; `Run` sat below `1280×800` fold; tablet put `PredictionGate` under both charts. | Re-architected desktop (`>= 1280 px`) with side-by-side 2D Path + Loss directly above `Run` (`y = 582..626`) & `η` (`gap = 392 px`), `Observe & explain` in right col 3; tablet (`768..1279 px`) places `PredictionGate` beside 2D Path above the fold (`top = 164 px`). | 3-browser `R5` geometry assertions + verified screenshots. | **CLOSED (Tech)** |
| **`R6`** | Required | Small touch targets (`Scrub` 16 px, sliders 28 px, Check/Export 32 px, landscape Run 28 px). | Raised `.tf-slider--touch`, `.tf-param__slider`, and `.tf-btn--touch` (`Check`, `Export`, `Validate`) to `>= 44 px` on mobile/tablet (`<= 1279 px`), and landscape Run buttons to `34 px` (documented in protocol). | 3-browser `360×800` height assertions (`scrubH >= 44`, `lrH >= 44`). | **CLOSED (Tech)** |
| **`R7`** | Required | `<output>` dumped 800-char JSON into `aria-live`; landscape tabs lacked `aria-controls`/`tabpanel`; done stages color-only; `axe` flagged `landmark-unique`. | Replaced `<output>` with `<div hidden aria-hidden="true">`; wired `id`/`aria-controls`/`role="tabpanel"` on landscape tabs; added `✓` + sr-only `"Completed"` on done stages; removed duplicate `<nav>` in `WorkspaceShell` dialog and nested `<section>` in `CodeView`. | 3-browser `R7` checks + `axe-core` WCAG 2.2 AA **and** `best-practice` (`0` violations across all 4 routes × 2 themes × 3 engines). | **CLOSED (Tech)** |
| **`R8` (`C4`)** | Required | `PredictionGate` at keyboard Tab stop `38–39`. | Placed `.tf-workspace__prediction-slot` immediately after Concept Path in lesson DOM order -> keyboard stop **`9`** (`<= 16`). | 3-browser `R8` focus-order test (`predStop <= 16`). | **CLOSED (Tech)** |
| **`R9` (`C2`)** | Required | Bangla import errors leaked English sentences; 11 Bangla strings mixed ASCII/Bengali digits. | Expanded `localizeRuntimeError` to cover every `RecordError` and runtime failure template with zero English leakage; normalized Bengali digits across `LESSON_COPY.bn`. | `explanation-engine.test.ts` (11 templates) + 3-browser BN import test. | **CLOSED (Tech)** |
| **`R10`** | Required | Only `2/13` of Claude's independent `mutr.mjs` mutations were caught. | Built 21 new pure unit/model-based/mathematical-oracle/geometric-invariant tests wired into `pnpm test` (`CI/unit`) + upgraded 60-test 3-browser E2E suite. | **25/25 mutations killed** (`12/12` original `G1`–`G12` + `13/13` independent `R1`–`R13`). | **CLOSED (Tech)** |
| **`R11`** | Required | 5 defects in `P04-HUMAN-VERIFICATION.md`, `VOICEOVER-CHECKLIST.md`, and `P04-C01-REMEDIATION.md`. | Restored empty-cache Slow 4G condition; documented uncompressed `preview_server.ts` vs `check_build.ts` gzip; aligned touch-target heights; fixed `"Saddle · (5, 0.001)"`; fixed quoted old log (`25.0000, 29.8831, 39.0894, 54.7824, 80.8588`; that quotation was still wrong at step 2, the old text printed 39.0695: corrected in P04-C03) and C01 CLS addendum. | Verified in committed docs & `pnpm check:docs`. | **CLOSED** |
| **Minors (`C7`, UX)** | Polish | Check buttons touching last radio; doubled `"Correct. Correct."`; Exercise 2 table columns running together; raw LaTeX duplicated MathML; `C7` 10/90 dense-gap global extremum loss; `640×360` code width; no direct 2D manipulation; `3,172 px` desktop height. | Added `.tf-action-row` spacing; separated Explain Notice titles from feedback bodies; styled `.tf-data-table` / `.tf-log-table`; collapsed raw LaTeX behind `Show LaTeX` toggle (`MathFormula`); fixed global min/max index preservation in `splitFiniteSegments`; shortened `PY_CODE` to `<= 32` chars; added click/drag `(x₀, y₀)` on 2D contour surface; cut desktop height from `3,172 px` to `1,887 px` and mobile from `6,593 px` to `4,441 px`. | `numbers.test.ts` (90 dense-gap series), 3-browser direct-manipulation + MathML + non-doubled feedback tests, visual screenshots. | **CLOSED (Tech)** |

---

## 2. Single-Source Educational Attempt State Machine (`Workstream A`)

Implemented in `apps/web/src/lib/attempt-machine.ts` as a pure reducer (`reduceAttemptStore`) consumed directly by `GradientDescentLessonLab.tsx` (`useReducer`). Every experiment lifecycle has a unique monotonic `attemptId` (`attempt-1`, `attempt-2`, …).

### Permitted & Prohibited Transitions

| Transition / Action | Precondition | Resulting State | Prohibited / Guarded Behavior |
| --- | --- | --- | --- |
| `SAVE_PREDICTION` | `observedSteps === 0 && completed === null` | `phase = "predicted"`, `mode = "prediction"`, sets `originalPrediction` & `runtimePrediction`, `editingDraft = false`. | **Blocked** once `observedSteps > 0` or `completed !== null` (zero retroactive rewrites). |
| `SET_EDITING_DRAFT(true)` | `observedSteps === 0 && completed === null` | `editingDraft = true`, `phase = "draft"`, `canExecuteRun = false`. | **Blocked** after observation or Reset of an observed attempt (`M1.1`). |
| `MARK_RUN_STARTED` | `mode === "exploration"` OR (`originalPrediction !== null && !editingDraft`) | `phase = "running"`, `awaitingWorkerReset = false`. | **Blocked** when prediction missing or draft open. |
| `OBSERVE_STEP` | `!awaitingWorkerReset && configKey === active.configKey` | Monotonically updates `observedSteps`; locks `originalPrediction` forever. | Ignores stale worker frames from prior configs or prior attempts. |
| `COMPLETE_RUN` | `!awaitingWorkerReset && configKey === active.configKey && completed === null` | Captures immutable `CompletedRunSnapshot` (including `fullLossSeries`, `mode`, `originalPrediction`, `runtimePrediction`); upserts by `attemptId` into append-only `completedAttempts`. | **Blocked** while `awaitingWorkerReset === true` (`M1.4`); never overwrites another `attemptId` (`R4`). |
| `RESET_PLAYBACK` | Any | If `exploring && completed !== null`, mints a fresh exploration `attemptId` (`R4`). Otherwise sets `awaitingWorkerReset = true`, clears active playback while preserving `observedSteps >= 1` and locked `originalPrediction` (`M1.1`). | **Never** unlocks `Edit prediction` on an already-observed attempt. |
| `START_NEW_ATTEMPT` | Any | Mints fresh `attemptId`, forces `mode = "prediction"`, `exploring = false`, clears `completed` immediately, sets `awaitingWorkerReset = true`. | Old result disappears immediately; stale worker completion cannot re-attach; second run is **never** mislabelled `Exploration` (`M1.4`). |
| `UPDATE_CONFIG` | Config differs from active | If only `steps` changed **before** observation (`observedSteps === 0`), keeps pre-observation prediction. Otherwise mints fresh `attemptId` (`M1.2`). | Changing `steps` after observation (`20 → 21`) **never** unlocks retroactive editing of prior run. |
| `CHECK_EXPLANATION` | `completed !== null && selectedId !== ""` | Sets `completedFullCycle = true` **only** if `mode === "prediction" && originalPrediction !== null && isSubstantiveRun(completed) && isCorrect`. | 1-step unsure runs and wrong explanation checks **never** unlock Transfer or Free Exploration (`R3`). |
| `IMPORT_RECORD` | Valid `tf-experiment/1` record | Mints fresh `attemptId` (`mode = "prediction"`, `exploring = false`), stores hidden `importedClaim`, sets `awaitingWorkerReset = true` (`M1.5`). | Prior completed attempts remain untouched; imported claim stays hidden until predicted & recomputed locally. |

Model-based verification (`apps/web/test/unit/attempt-machine.test.ts`): **500 randomized 40-step action sequences (20,000 transitions)** using deterministic Mulberry32 PRNG verified all 7 invariants (monotonic `completedAttempts`, monotonic `completedFullCycle`, immutable post-observation `originalPrediction`, `canEditPrediction === false` post-observation, and 100% UI/Export JSON identity).

---

## 3. Evidence-Grounded Scientific Explanation Verification Matrix (`Workstream B`)

Implemented in `apps/web/src/lib/explanation-engine.ts` and verified against the real `@tensorfoundry/kernels` `PL-04` kernel in both English and Bangla (`apps/web/test/unit/explanation-engine.test.ts`):

| Case | Surface & Config | Real `PL-04` Outcome | Engine `correctId` (EN & BN) | Rejected False Claims |
| --- | --- | --- | --- | --- |
| `M2.1` | `quadratic`, `(5, 0)`, `η = 0.09`, `60` steps | `shrinks`, `loss = 0.00015` | `y-inactive` | `grow`, `cycle`, `alt-shrink` ("cannot shrink along y") |
| `M2.2` | `quadratic`, `(5, 0)`, `η = 0.07`, `60` steps | `shrinks`, `loss = 0.00214` | `y-inactive` | `alt-shrink` ("flips sign of y") |
| `M2.3` | `two-minima`, `(0, 1)`, `η = 0.1`, `60` steps | `near = "saddle"`, `loss = 0.2500` | `tm-saddle-ridge` | `nonlinear-settle` ("minimum basin") |
| `M2.4a` | `valley`, `(1.05, 1.05)`, `η = 0.041`, `500` steps | `behaviour = "undecided"`, `loss = 0.0117` | `val-undecided` | `val-settle` ("stayed within local bound") |
| `M2.4b` | `valley`, `(1.05, 1.05)`, `η = 0.041`, `20` steps | `behaviour = "grows"`, `loss = 0.2377` | `val-diverge` | `val-settle` |
| `M2.5` | `quadratic`, `(5, 1)`, `η = 0.07`, `5` or `10` steps | `behaviour = "undecided"` | `undecided`; prediction verdict = `insufficient_evidence` | Never says `"differs"` / `"অমিল"` |
| `R3` | `quadratic`, `(5, 1)`, `η = 0.04`, `20` steps | `shrinks`, `ηL = 1` exact | `one-step` | `alt-shrink` |
| `R4` | `quadratic`, `(5, 1)`, `η = 0.08`, `20` steps | `cycles`, `ηL = 2` exact | `cycle` | `alt-shrink` |
| `R10` | `saddle`, `(5, 0.001)` vs `(5, 0)` | `grows` vs `shrinks` | `escape-y` vs `ridge-in` | Reversed manifold claims |

Note: Automated tests verify mathematical correctness, structural parity, and Bangla error localization (`0` English phrases across 11 error templates). Formal bilingual pedagogical & linguistic review remains explicitly **PENDING QUALIFIED HUMAN SUBJECT REVIEW**.

---

## 4. Independent 2D Visualization & Geometric Verification (`Workstream C`)

Implemented in `apps/web/src/lib/contour-geometry.ts` and tested against **independently written analytic surface & gradient oracles** in `apps/web/test/unit/contour-geometry.test.ts` (not calling `PL-04` or `evalSurfaceLoss`):

- **Descent arrow (`M3`, `R2`):** Tested across **400 deterministic points** spanning all four surfaces (including Saddle `(5, 1)`, Saddle `(5, 0.001)`, boundary-adjacent points, and stationary points):
  - Maximum angular error between rendered SVG vector `(x2 - x1, y2 - y1)` and screen-transformed `−∇f`: **`< 0.1°`** (all 350+ non-boundary arrows pass; stationary points render no arrow).
  - Independent strict-descent check: `oracleF(p + ε·d) < oracleF(p)` holds for every rendered arrow.
  - Live browser verification on `Saddle · (5, 0.001)` step 0: rendered arrow `dx = -30.00 px, dy = -0.01 px` (`ux = -1.000000, uy = -0.000221`, `< 0.01°` error — down from `138°` in `f71594e`).
- **56×56 Marching-Squares Contours (`R1`):**
  - Symmetric full-bowl framing for `quadratic` (`xMin <= -4.5, xMax >= 5.5, yMin <= -1.2, yMax >= 1.2`).
  - `>= 5` distinct nice linear/log levels on all four surfaces (`quadratic: 8`, `valley: 8`, `saddle: 7–9`, `two-minima: 8`).
  - Independent midpoint residual check: `|oracleF(mx, my) - level| / scale < 0.04` across all sampled midpoints on all four surfaces.
  - Inline numeric labels keep `>= 22 px` clearance from every stationary marker.
  - Contour contrast verified in live Chromium/Firefox/WebKit: primary stroke `6.1:1` light / `7.1:1` dark (`>= 2.8:1` gate).
- **Direct manipulation round-trip:** `mapSvgToData(mapDataToSvg(p)) === p` within `< 1e-9`, clamped to `RANGES.start` (`[-10, 10]`), verified live in all 3 browsers.

---

## 5. Drawn-Prediction Immutability (`Workstream D / M5`)

`CompletedRunSnapshot.fullLossSeries` snapshots the entire computed loss trajectory (`0..finalStep`) at run completion. `computeMaxDrawnGap(drawnSeries, snap.fullLossSeries)` computes exact `max(|drawn - computed|)` strictly against that immutable snapshot. Verified in unit tests (`explanation-engine.test.ts`, killing `R13`) and live in Chromium, Firefox, and WebKit (`lesson-gradient-descent.spec.ts`: scrubbing `Scrub computed step` from `20` to `0` keeps `"step 10"` gap text byte-identical).

---

## 6. 25/25 Mutation Verification Evidence (`Workstream F / R10`)

Every mutation from both Gemini's original P04-C01 set (`G1`–`G12`) and Claude's independent `P04-R02` set (`R1`–`R13`) was applied individually to the working tree, tested, and restored cleanly:

| ID | Planted Defect | Detecting Suite | Result |
| --- | --- | --- | --- |
| `G1` | Wrong Exercise 2 step-1 loss (`29.8825 → 17.5000`) | `scripts/verify_lesson_examples.py` | **CAUGHT** |
| `G2` | Dark-mode 2D axis title forced `#000000` | Playwright (`A8 & R1`) | **CAUGHT** |
| `G3` | Inverted Y-axis in `mapDataToSvg` | `contour-geometry.test.ts` | **CAUGHT** |
| `G4` | Swapped `x` and `y` on plotted 2D path | Playwright (`verifies plotted SVG`) | **CAUGHT** |
| `G5` | Trajectory `<path d="">` omitted | Playwright (`verifies plotted SVG`) | **CAUGHT** |
| `G6` | `.tf-path-chart { display: none; }` on phones | Playwright (`R5, R6, R7, R8`) | **CAUGHT** |
| `G7` | `allowSolution={true}` always unlocked | Playwright (`A2 & R2 & R3`) | **CAUGHT** |
| `G8` | Export button no-op | Playwright (`M1 (all 5 rows)`) | **CAUGHT** |
| `G9` | Export hardcodes `mode: "exploration"` | `attempt-machine.test.ts` | **CAUGHT** |
| `G10` | Reset button no-op | Playwright (`M1 (all 5 rows)`) | **CAUGHT** |
| `G11` | Non-finite/overflow loss plotted as `0` | Playwright (`verifies plotted SVG`) | **CAUGHT** |
| `G12` | Active code line hardcoded to `4` | Playwright (`verifies plotted SVG`) | **CAUGHT** |
| `R1` | Surface contours evaluated with `(y, x)` swapped | `contour-geometry.test.ts` | **CAUGHT** |
| `R2` | Descent arrow flipped uphill (`+∇f`) | `contour-geometry.test.ts` | **CAUGHT** |
| `R3` | `ηL = 2` classified as `alt-shrink` | `explanation-engine.test.ts` | **CAUGHT** |
| `R4` | `ηL = 1` classified as `alt-shrink` sign flip | `explanation-engine.test.ts` | **CAUGHT** |
| `R5` | Stale completed snapshot reused on new attempt | `attempt-machine.test.ts` | **CAUGHT** |
| `R6` | Bangla hint 3 turns `বড়` ("larger") into `ছোট` ("smaller") | `explanation-engine.test.ts` | **CAUGHT** |
| `R7` | Bangla Transfer Q1 answer key mutated `"b" → "c"` | `explanation-engine.test.ts` | **CAUGHT** |
| `R8` | Every chosen prediction marked `agreed = true` | `explanation-engine.test.ts` | **CAUGHT** |
| `R9` | English hint 3 prints `0.08` as `0.8` | `explanation-engine.test.ts` | **CAUGHT** |
| `R10` | Saddle explanation key reversed (`y0 === 0` vs `y0 !== 0`) | `explanation-engine.test.ts` | **CAUGHT** |
| `R11` | Old unqualified two-minima basin claim restored | `explanation-engine.test.ts` | **CAUGHT** |
| `R12` | Scoped solution uses wrong factor `1 - 24η` | `explanation-engine.test.ts` | **CAUGHT** |
| `R13` | Drawn prediction reports min gap instead of max gap | `explanation-engine.test.ts` | **CAUGHT** |

**Mutation detection rate:** **`25 / 25` (`100%`)**, including **`13 / 13`** of Claude's independent `P04-R02` mutations (up from `2 / 13`).

---

## 7. Responsive Layout, CLS Sweep (`320..1920 px`), and Performance Budgets (`Workstream E`)

### 28-Width × 2-Language Delayed-Font CLS Sweep (`250 ms` `.woff2` delay, Chromium)

Tested widths: `320, 325, 328, 345, 348, 350, 360, 388, 390, 393, 396, 400, 412, 430, 506, 512, 519, 534, 535, 640, 768, 884, 888, 896, 1024, 1280, 1440, 1920 px`.

| Locale | Loads Tested | Worst CLS (Width) | Budget | Exceedances (`> 0.10`) | Max Horizontal Overflow |
| --- | --- | --- | --- | --- | --- |
| English (`/en/lessons/gradient-descent/`) | 28 | **`0.0086`** (`1280 px`) | `<= 0.10` | **0** | **`0 px`** |
| Bangla (`/bn/lessons/gradient-descent/`) | 28 | **`0.0365`** (`1280 px`) | `<= 0.10` | **0** | **`0 px`** |

Previously failing phone widths (`325, 328, 345, 348, 350, 390, 393, 400, 506–535, 884–896 px`) now all measure **`<= 0.0365`** (with `390 px` at `0.000`).

### Static Bundle, Font, and Ergonomics Measurements

- **`/` (status page):** `957 B` gzip HTML, `0 B` JS, `0 B` CSS, `0 B` fonts.
- **`/en/lessons/gradient-descent/`:** `15,005 B` gzip HTML, `8,008 B` gzip CSS, **`137,641 B` gzip JS** (`<= 300,000 B` `QR-04` budget), **`112,892 B` cold-load fonts** (`<= 120,000 B`, `0 B` Bengali).
- **`/bn/lessons/gradient-descent/`:** `16,163 B` gzip HTML, `8,008 B` gzip CSS, **`137,641 B` gzip JS** (`<= 300,000 B`), **`372,840 B` cold-load fonts** (`<= 400,000 B`, `0 B` Latin UI/Serif webfonts).
- **Layout ergonomics (`R5`, `R6`, `R8`):**
  - Desktop `1280 × 800`: total height `1,887 px` (down from `3,172 px`); `Run 20 steps` visible on screen 1 (`y = 582..626 px`); `PredictionGate` at keyboard Tab stop `9` (down from `38–39`); post-run `2D path → η` distance `392 px` (down from `1,377 px`); `Observe, compare & explain` stays in right column.
  - Tablet `768 × 1024`: `PredictionGate` sits beside 2D Path above the fold (`top = 164 px`).
  - Mobile `360 × 800`: total height `4,441 px` (down from `6,593 px`), `0 px` overflow, `Scrub` = `44 px`, `η` slider = `44 px`, `Export JSON` = `44 px`.

---

## 8. Visual Verification & Screenshot Gallery (`Workstream G`)

Fresh screenshots were captured and personally inspected across light/dark, EN/BN, desktop/tablet/mobile/landscape and committed in [docs/phases/screenshots/](screenshots/):

- [p04-en-desktop-light.png](screenshots/p04-en-desktop-light.png) — Completed English desktop `1280 × 800` light (56×56 labeled contours, green minimum ring, side-by-side 2D Path + Loss, `Run` + `Scrub` on screen 1, `Observe, compare & explain` in col 3).
- [p04-en-desktop-dark.png](screenshots/p04-en-desktop-dark.png) — Completed English desktop `1280 × 800` dark (high-contrast contours & axis titles, crisp stage pills).
- [p04-bn-desktop-light.png](screenshots/p04-bn-desktop-light.png) — Completed Bangla desktop `1280 × 800` light (Bengali digits `৩০, ৫, ১`, `−৫..৭.৫`, clean wrapping legend & Bengali typography).
- [p04-bn-desktop-dark.png](screenshots/p04-bn-desktop-dark.png) — Completed Bangla desktop `1280 × 800` dark.
- [p04-en-mobile-360-light.png](screenshots/p04-en-mobile-360-light.png) — Completed mobile `360 × 800` (full unclipped 2D path in normal flow, `0 px` overflow, 5 visible stage pills).
- [p04-en-tablet-768-light.png](screenshots/p04-en-tablet-768-light.png) — Tablet `768 × 1024` (`PredictionGate` beside 2D Path above the fold).
- [p04-en-landscape-640x360-light.png](screenshots/p04-en-landscape-640x360-light.png) — Landscape phone `640 × 360` (opens directly onto live 2D contour instrument + `Run 20 steps` + `Prediction ink`).

---

## 9. Human Verification Protocols (`R11` — All Pending Human Execution)

All five `R11` protocol defects have been corrected in:
- [docs/phases/P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) — **PENDING HUMAN EXECUTION (NOT PASSED)**
- [docs/design-system/VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) — **PENDING HUMAN EXECUTION (NOT PASSED)**
- [docs/phases/P04-C01-REMEDIATION.md](P04-C01-REMEDIATION.md) — corrected historical Exercise 2 defective log quotation and CLS addendum.

---

## 10. Targeted `P04-R03` Independent Audit Guide

For Claude's targeted `P04-R03` verification:
1. Verify `git diff 5ea9299 -- packages/kernels/src packages/runtime/src reference` is empty.
2. Run `pnpm check`, `pnpm test`, `pnpm test:reference`, `pnpm build`, `pnpm test:e2e`, `pnpm check:deps`, `pnpm check:secrets`, and `pnpm self-test`.
3. Re-run independent `M1`–`M5` and `R1`–`R11` checks (including re-running `mutr.mjs`-style independent mutations against `attempt-machine.ts`, `explanation-engine.ts`, `contour-geometry.ts`, and `gradient-descent-lesson.ts`).
4. Inspect live screenshots across `1280×800`, `768×1024`, `360×800`, `390×844`, and `640×360` in EN & BN, light & dark, and independently reassess design quality.
5. Confirm all human verification gates remain honestly marked **PENDING HUMAN EXECUTION — NOT PASSED**.
