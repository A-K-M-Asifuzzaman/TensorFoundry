# P03-C03: Final Closure Record (`R1`, `R2`, Wide Draw-Pad Sizing & Documentation)

**Phase:** P03 (final bounded closure cycle)  
**Primary implementer:** Gemini  
**Independent reviewer:** Claude (`P03-R03` audited `efc6b83a0976554814419398a73c96274327d2f1`, returning `ACCEPT WITH CONDITIONS`, independent design score **`76/100`**, closing `C1`, `C4`, `C5`, `C6`, `C7`, and `C8`)  
**Branch:** `feature/p03-design-system` (PR #11 into `dev`, accepted `dev` baseline `c6e3b11a8694b5e240cadaa441c4e56509345862`)  
**Code fix commit:** `0498c8e` (`fix(ui): resolve R1 completion gating, R2 draft isolation and wide draw-pad sizing`)  
**Manual VoiceOver status:** **`DEFERRED TO P04 BY OWNER DECISION` (`NOT PASSED`)** — does not block P03 technical acceptance; remains mandatory before P04 acceptance and public release.

---

## 1. Corrections Delivered (`R1`, `R2` & Wide Draw-Pad Sizing)

| Item | Defect on `efc6b83` | Concrete Correction | Files Modified |
| --- | --- | --- | --- |
| **R1** (rest of `C3`) | Pressing `Run 20 steps` or one `Next step` immediately set `ranByEta[preset] = true`, exposing final step-20 loss (`0.6860`), step-14 display-limit loss (`6463.24`), and outcome-specific full solutions before the experiment completed. | Replaced `ranByEta` with explicit per-hypothesis lifecycle state (`unstarted`, `running`, `paused`, `completed`, `display-limit`) and `completedByEta`. A preset becomes eligible for `HintLadder` `allowSolution` and `ComparisonTable` **only** when it reaches step 20 (`completed`) or its documented display limit at step 14 (`display-limit`). Starting, single-stepping, pausing mid-run, or resetting an unfinished run never marks it complete; previously completed presets remain eligible honestly. | [GradientDescentSpecimen.tsx](../../packages/ui/src/specimen/GradientDescentSpecimen.tsx) |
| **R2** (rest of `C2`) | `PredictionGate` cleared drafts only when switching to an unsaved hypothesis (`submitted === null`), allowing an unsaved draft from `η = 0.04` (e.g., `19` at step 5) to contaminate `η = 0.07`'s `Edit prediction` form (overwriting its saved `11`), and leaving abandoned edit forms open across hypothesis switches. | Added `hydrateFromSubmission(sub)` and updated hypothesis-change sync to **unconditionally** discard all unsaved drafts (`choiceId`, `drawnPoints`, `drawTouched`, `typedValue`, `confidence`, `unknown`, `error`), hydrate strictly from the newly selected hypothesis's saved `submitted` record (or clean empty defaults if `null`), and close the form whenever `submitted !== null`. Pressing `Edit prediction` also explicitly hydrates from `submitted`. | [PredictionGate.tsx](../../packages/ui/src/components/PredictionGate.tsx) |
| **Wide draw-pad sizing** (R03 §6) | `.tf-draw-svg` used `width: auto; height: auto` inside a flex column (`align-items: stretch`), stretching the `480 px` SVG to `989 px` on tablet (`1024 px`) and wide specimen screens (`27–33 px` labels). | Removed `width: auto` and `height: auto`, set `align-self: flex-start; max-width: 100%`, and switched `border: 1px solid` to `outline: 1px solid; outline-offset: -1px`. Measured `480 × 180 px` with exact **`13.0 CSS px`** labels at `1024 × 768` and `1280 × 800` with zero mobile regression (`320..640 px`). Also added horizontal inset padding (`.tf-compare-hint`) to the comparison prompt. | [components.css](../../packages/ui/src/styles/components.css) |

---

## 2. Baseline Failure (`efc6b83`) vs Corrected Pass Evidence (3 Browsers)

New and updated regressions in [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`R1`, `R2`, updated `F05 & F11`, updated `C3`, and `F10` wide draw-pad bounds) were executed first against the unmodified `efc6b83` build and then against the corrected build across **Chromium, Firefox, and WebKit**:

| Regression Test | Result on Audited Baseline `efc6b83` (3 Engines) | Result After Correction (`0498c8e`, 3 Engines) |
| --- | --- | --- |
| **`R1`** (completion gating across Run start, mid-run Pause, unfinished Reset, single `Next step`, `η = 0.09` display limit, and completed comparison) | **3 / 3 FAILED** (`Error: pressing Run on η=0.07 must not immediately reveal 0.6860 \| Expected substring: not "0.6860"`) | **3 / 3 PASSED** |
| **`R2`** (save `11` on `η = 0.07`, unsaved `19` on `η = 0.04`, return & Edit → `11`; switch away during open edit `22` → closed & `11`; Type/Choice/Confidence/Unknown draft isolation) | **3 / 3 FAILED** (`Error: η=0.07 edit form must retain its saved 11, never η=0.04 unsaved 19 \| Expected: "11", Received: "19"`) | **3 / 3 PASSED** |
| **`F10` wide draw-pad check** (`1024 × 768` workspace + `1280 × 800` design-system SVG width `<= 482 px`, labels `12.8..13.5 px`) | **3 / 3 FAILED** (`Error: max rendered draw-pad label size at 1024x768 \| Expected: <= 13.5, Received: 26.7854`) | **3 / 3 PASSED** (measured `13.0 px` exact at `1024 × 768` and `1280 × 800`) |
| **Updated `F05 & F11` & `C3`** (verify 1 step does not unlock comparison or solution; complete run unlocks them honestly) | Previously expected early unlock after 1 step | **6 / 6 PASSED** |

---

## 3. Documentation Corrections

1. Corrected the `P03-R02` independent design score from `72` to **`71`** in [P03-C02-REMEDIATION.md](P03-C02-REMEDIATION.md) and [P03-ACCEPTANCE.md](P03-ACCEPTANCE.md).
2. Preserved Claude's independent `P03-R03` design score of **`76/100`** in [P03-ACCEPTANCE.md](P03-ACCEPTANCE.md) and this closure record.
3. Added **Production CSP HTTP response headers** and **Specimen page publication restrictions** to the P04 conditions table in [19-IMPLEMENTATION-ROADMAP.md](../planning/19-IMPLEMENTATION-ROADMAP.md#conditions-from-the-audits).
4. Preserved the owner's manual VoiceOver deferral everywhere as **`DEFERRED TO P04 BY OWNER DECISION` (`NOT PASSED`)**, with no new P03 human testing blocker.

---

## 4. Scientific Core Integrity & Remaining P04 Conditions

- **Scientific packages untouched:** `git diff c6e3b11a8694b5e240cadaa441c4e56509345862 -- packages/kernels packages/runtime reference` = **empty (`0` lines)**.
- **Remaining mandatory P04 conditions (carried forward, tracked in [19-IMPLEMENTATION-ROADMAP.md](../planning/19-IMPLEMENTATION-ROADMAP.md#conditions-from-the-audits)):**
  1. Manual human macOS VoiceOver check (`DEFERRED TO P04 — NOT PASSED`; mandatory before P04 acceptance and public release).
  2. Real-phone performance & CLS measurements (PL-04, PL-06, PL-22, PL-24; including math-font bracket behavior on devices without STIX Two Math).
  3. Five informal usability sessions.
  4. Bangla long-reading lesson cold-load font budget (`<= 400,000 B`; currently `417,696 B` if UI + reading + mono subsets all load together).
  5. Min/max/gap-preserving downsampling in `ChartFrame` before live `>= 5,000`-step runs are displayed.
  6. Real PL-04 Web Worker wiring.
  7. Production CSP HTTP response headers at the hosting layer.
  8. Specimen route publication restriction (exclude from public production builds or obtain explicit owner approval).
