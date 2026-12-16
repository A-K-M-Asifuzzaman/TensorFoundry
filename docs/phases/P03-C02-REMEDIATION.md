# P03-C02: Final Bounded Remediation Record (`C1–C8` & R02 Section 4 Regressions)

**Phase:** P03 (bounded remediation cycle 2)  
**Primary implementer:** Gemini  
**Independent reviewer:** Claude (`P03-R02` audited `bd4efa687a79b6ff07d45cdc22266a1b9fc24482`, returning `ACCEPT WITH CONDITIONS`, design score `72/100`)  
**Branch:** `feature/p03-design-system` (PR #11 targeting `dev`, accepted `dev` baseline `c6e3b11a8694b5e240cadaa441c4e56509345862`)  
**Manual VoiceOver status:** **`DEFERRED TO P04 BY OWNER DECISION` (`NOT PASSED`)** — explicitly authorized by the repository owner on 2026-12-16; mandatory before P04 acceptance and any public release.

---

## 1. Closure Register for `C1–C8`

All eight conditions (`C1–C8`) from Claude's independent `P03-R02` audit were resolved directly in P03 (none of `C6–C8` were deferred):

| ID | Original P03-R02 Finding | Root Cause | Concrete Fix | Regression Test & Mutation Proof | Final Status |
| --- | --- | --- | --- | --- | --- |
| **C1** | `formatTick` rounded exact quarter/half steps wrongly (`[0, 0.25, 0.5, 0.75, 1]` printed `0, 0.3, 0.5, 0.8, 1`; `0..10` with 5 ticks printed `0, 3, 5, 8, 10`). | `Math.ceil(-Math.log10(step))` returns `1` for `0.25` and `0` for `2.5` rather than the true decimal width of `step`. | Added exact `stepDecimals(step)` plus a parsed-value tolerance check (`|Number(abs.toFixed(d)) - abs| <= tol`) in [numbers.ts](../../packages/ui/src/format/numbers.ts). | [numbers.test.ts](../../packages/ui/test/numbers.test.ts) sweeps **3,744** range × tick-count combinations (`0..1`, `0..10`, `1e-12..1e11`). Reintroducing `Math.ceil(-Math.log10(step))` fails immediately (`expected [ '0', '0.3', '0.5', '0.8', '1' ] to deeply equal [ '0', '0.25', '0.5', '0.75', '1' ]`). | **CLOSED** |
| **C2** | Untouched `Draw` mode prefilled a synthetic falling curve and accepted saving it with zero learner input; switching `η` retained old drawn points. | `DEFAULT_DRAW_POINTS` prefilled all 5 steps and `canSubmit` accepted any non-empty array without tracking learner interaction. | `GradientDescentSpecimen` now starts Draw mode at `[25, null, null, null, null]` (only the known step 0 start loss is shown; steps 5–20 are blank). [PredictionGate.tsx](../../packages/ui/src/components/PredictionGate.tsx) requires `hasLearnerDrawPoint` (`drawTouched` + at least one learner-authored value beyond prefilled defaults) before `Save prediction` succeeds, and synchronously resets all draft fields (including draw pad and `unknown`) when `hypothesisKey` changes. | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`C2: untouched Draw mode refuses saving...`, 3 engines). Allowing untouched draw points fails the regression immediately. | **CLOSED** |
| **C3** | After running only `η = 0.04`, `Show full solution` explained `η = 0.07` and `ComparisonTable` revealed `η = 0.07` (`0.6860`) before `η = 0.07` was predicted. | Single hardcoded `fullSolution` string and always-visible `ComparisonTable` once any single run finished. | [GradientDescentSpecimen.tsx](../../packages/ui/src/specimen/GradientDescentSpecimen.tsx) now provides distinct per-`η` `fullSolution` explanations (`<HintLadder key={preset}>`) and gates `ComparisonTable` so it renders only after at least two presets have been both predicted and run, displaying only those presets. | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`C3: running η = 0.04 never leaks η = 0.07...`, 3 engines). Lowering the gate to `< 1` fails (`expect(received).not.toContain("0.6860")`). | **CLOSED** |
| **C4** | Keyboard focus fell back to `document.body` (or remained trapped on a newly disabled button) when a run ended, hit the display limit, reset, stepped to the final step, stepped back to 0, opened the last hint, showed full solution, hid hints, or reset a parameter. | Focus recovery checked only `active === document.body` rather than also detecting a newly disabled focused button inside the control group. | Updated [RunBar.tsx](../../packages/ui/src/components/RunBar.tsx), [HintLadder.tsx](../../packages/ui/src/components/HintLadder.tsx), and [ParameterControl.tsx](../../packages/ui/src/components/ParameterControl.tsx) to detect newly disabled active controls as well as `document.body` loss and transfer focus cleanly to an enabled peer control. | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`C4 (F08 regression): focus stays on an enabled control...`, 3 engines) tests all 8 transitions. Disabling `RunBar` focus recovery fails (`normal run end should not fall back to BODY`). | **CLOSED** |
| **C5** | Reverse keyboard traversal (`Shift+Tab`) at `640 × 360` landscape and `640 × 400` (200% zoom) hid controls behind the sticky `RunBar` (`scroll-padding-top: 84px` was shorter than the ~132 px sticky RunBar). | Landscape `scroll-padding-top` (`84px`) under-estimated wrapped sticky RunBar height (~132 px). | Set landscape `.tf-workspace__grid` `scroll-padding-top: 152px` plus child `scroll-margin-top: 8px; scroll-margin-bottom: 12px` in [workspace.css](../../packages/ui/src/styles/workspace.css), avoiding double-counted offsets while clearing the sticky bar across Chromium, Firefox, and WebKit. | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`C5 (F09 complete walk)...`, 3 engines) walks every visible focusable control in reverse across `640 × 360`, `640 × 400`, and `360 × 800` (`0` hidden in all 3 engines). Reverting `scroll-padding-top` to `84px` fails (`16` hidden controls at `640 × 360`). | **CLOSED** |
| **C6** | Bangla mobile (`360 × 800`, `/bn/workspace/`) had `CLS = 0.2248` (> `0.10`) when fonts swapped in. | `.tf-workspace__heading` shared a flex row with the development badge before `Anek Bangla` loaded and wrapped to a second line afterward, shifting the workspace grid down by 32 px. | Tuned `Anek Bangla Fallback` (`size-adjust: 112%`, `ascent-override: 96%`) & `Noto Serif Bengali Fallback` (`size-adjust: 108%`) in [fonts-bengali.css](../../packages/ui/src/styles/fonts-bengali.css) and pinned `.tf-workspace--lab .tf-workspace__heading { flex: 1 0 100%; }` below `768 px` in [workspace.css](../../packages/ui/src/styles/workspace.css). Delayed-font mobile CLS on `/bn/workspace/` dropped from **`0.2248` → `0.0002`** (all 4 routes `<= 0.066` at `360 × 800`). | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`C6 (F28 regression): mobile 360x800 CLS stays <= 0.10...`, 3 engines) delays every `.woff2` by 250 ms across all 4 routes. Reverting the C6 fix fails (`Received: 0.2248`). | **CLOSED** |
| **C7** | Chromium UA stylesheet `math { font-family: math; }` overrode inherited `--tf-font-math`, leaving Hessian matrix brackets unstretched (`15 px` vs `41 px` matrix); `.tf-math__scroll` failed `scrollable-region-focusable` at `360 × 800`. | `--tf-font-math` was set only on `.tf-math__expr`, not directly on `math`; scroll containers lacked `tabIndex={0}`. | Applied `math { font-family: var(--tf-font-math); }` in [base.css](../../packages/ui/src/styles/base.css) and `.tf-math__expr math` in [components.css](../../packages/ui/src/styles/components.css) (verified Chromium Hessian `[` bracket height jumped from **`15 px` → `52 px`** around the `41 px` matrix). Converted `.tf-math__scroll` and `.tf-code__scroll` to keyboard-focusable `<section tabIndex={0} aria-label=...>` regions in [MathFormula.tsx](../../packages/ui/src/math/MathFormula.tsx) and [CodeView.tsx](../../packages/ui/src/components/CodeView.tsx). | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`C7: MathML uses math font directly...` + mobile `360 × 800` axe scan across all 4 routes, 3 engines). Removing direct `math` font rules fails immediately. | **CLOSED** |
| **C8** | Drawing-pad axis labels shrank to `10–11 px` on narrow screens because `.tf-draw-svg` scaled a fixed `320 px` viewBox via `width: 100%`. | Fixed viewBox `0 0 320 180` scaled down proportionally inside `< 320 px` mobile cards. | Applied pixel-true `ResizeObserver` width tracking (`width={drawVbW}`, `height={180}`, CSS `width: auto; max-width: 100%`) to `.tf-draw-svg` in [PredictionGate.tsx](../../packages/ui/src/components/PredictionGate.tsx) and [components.css](../../packages/ui/src/styles/components.css), keeping drawing-pad labels at `13 CSS px` across `320..1600 px`. | [design-system.spec.ts](../../apps/web/test/design-system.spec.ts) (`F10` test checks `.tf-draw-svg text` `>= 12.8 px` across all 5 viewports in 3 engines). Forcing a fixed `480 px` viewBox fails (`Received: 7.71875` at `320 × 640`). | **CLOSED** |

---

## 2. Five Missing Regressions from P03-R02 Section 4 (Single-Fault Mutation Proof)

Each of the five missing regressions identified in P03-R02 Section 4 was implemented and proven via isolated single-fault mutation testing (restoring the clean working tree immediately after each probe):

| # | R02 §4 Defect Reintroduced | Regression Test | Observed Failure Output on Mutation | Result |
| --- | --- | --- | --- | --- |
| 1 | **F08 / C4:** Focus recovery disabled in `RunBar.tsx` at end of run | `design-system.spec.ts` → `C4 (F08 regression)` | `Error: normal run end should not fall back to BODY \| Expected: not "BODY"` | **DETECTED** |
| 2 | **F18 (ParameterControl):** External `value` prop sync removed (no Reset pressed — uses external `"Apply external η = 0.04"` control) | `design-system.spec.ts` → `F12, F13, F14...` | `Error: expect(locator).toHaveCount(0) failed \| Expected: 0 \| Received: 1` (stale error remained) | **DETECTED** |
| 3 | **F18 (PredictionGate):** External `submitted` prop sync removed | `design-system.spec.ts` → `F12, F13, F14...` | `Error: expect(locator).toBeVisible() failed \| Expected: visible` (`Edit prediction` absent on return to `η = 0.07`) | **DETECTED** |
| 4 | **F21:** `yHalfSpan`-scaled difference-bracket threshold replaced with fixed `0.05` | `packages/ui/test/components.test.tsx` → `scales the difference-bracket threshold with ySpan` | `AssertionError: expected '<section class="tf-chart-frame "...' to contain 'data-diff-bracket'` | **DETECTED** |
| 5 | **F28 / C6:** Bangla fallback metrics & mobile heading row stabilization reverted | `design-system.spec.ts` → `C6 (F28 regression)` | `Error: mobile 360x800 CLS on /bn/workspace/ \| Expected: <= 0.1 \| Received: 0.22476` | **DETECTED** |

*(Six additional direct single-fault mutations for `C1`, `C2`, `C3`, `C5`, `C7`, and `C8` were also executed and all `6 / 6` were detected — `11 / 11` total mutations detected with zero false passes.)*

---

## 3. Bounded Minor Corrections from P03-R02 Section 5

1. **Overflow-safe `ChartFrame` SVG coordinates (`-1e308..1e308`):** Replaced `(v - lo) / (hi - lo)` with half-scaled `safeRatio(v, lo, hi)` in [ChartFrame.tsx](../../packages/ui/src/components/ChartFrame.tsx) so extreme spans produce finite SVG coordinates with zero `NaN` tokens (covered by unit test in [components.test.tsx](../../packages/ui/test/components.test.tsx)).
2. **Lock `Run` while editing a saved prediction:** Wired `onEditingChange` from [PredictionGate.tsx](../../packages/ui/src/components/PredictionGate.tsx) into [GradientDescentSpecimen.tsx](../../packages/ui/src/specimen/GradientDescentSpecimen.tsx) so `Run 20 steps` and `Next step` lock immediately whenever `Edit prediction` is open and unlock again only when saved.
3. **Build validator edge cases ([scripts/check_build.ts](../../scripts/check_build.ts)):**
   - Guarded quote scanning against infinite loops on malformed HTML such as `<p "x">`.
   - Supported HTML5 abrupt comments (`<!-->`, `<!--->`) so scripts behind them are always tokenized and inspected.
   - Stored repeated attributes (`attrList`) so every occurrence of a duplicated attribute is validated.
   - Rejected `/\host` and `https:/host` malformed URLs, protocol-relative `//host` CSS `url(...)` references, and foreign `imagesrcset`, `xlink:href`, `ping`, and `srcdoc` attributes.
   - Rejected duplicate CSP `<meta>` tags and duplicate CSP directives within a single policy.
   - Enforced mandatory `<meta name="robots" content="noindex">` on every specimen route.
4. **Genuine 1-byte binary font mutation in self-test ([scripts/self_test.py](../../scripts/self_test.py)):** Updated `"altered font bytes in the production site (F26)"` to append `"X"` to an existing `.woff2` file (triggering `"font or license digest mismatch"`) rather than deleting the file.
5. **Landscape header button polish ([workspace.css](../../packages/ui/src/styles/workspace.css)):** Added `white-space: nowrap; flex-shrink: 0;` to `.tf-workspace--lab .tf-workspace__bar .tf-btn--compact` after visual inspection of the `640 × 360` screenshot caught `"Concept path"` wrapping slightly outside its compact border.

---

## 4. Visual Inspection of Corrected States

Fresh Chromium screenshots of all six corrected states were captured and visually inspected before delivery:

1. **MathML & Hessian matrix (`C7`, `/en/design-system/` at `1280 × 900`):** Verified crisp STIX Two Math rendering, full-height `52 px` stretchy `[` `]` brackets enclosing the 2×2 Hessian matrix (`41 px` table), stretched parentheses on the partial-derivative fraction, clean summation limits, wide Taylor expansion, JetBrains Mono code, and 11 Bangla conjuncts (`গঞ্জ`, `সঞ্চয়`, etc.).
2. **Empty Draw pad & 13 px labels (`C2`, `C8`, `/en/workspace/` at `1280 × 900`):** Verified untouched Draw mode shows only the Step 0 = 25 diamond, blank dashes (`—`) for Steps 5–20, crisp `13 px` axis labels, and an explicit validation error on `Save prediction`.
3. **Single-run `η = 0.04` no-leak state (`C3`, `/en/workspace/` at `1280 × 900`):** Verified `Show full solution` explains `η = 0.04` monotonically (`1 − 25η = 0`), no `0.6860` text appears, and `ComparisonTable` is replaced by a prompt to predict and run a second preset.
4. **Two-run comparison (`C3`, `/en/workspace/` at `1280 × 900`):** Verified `ComparisonTable` appears only after both `η = 0.04` and `η = 0.07` are predicted and run (`2.4421` vs `0.6860`).
5. **Bangla mobile `360 × 800` (`C6`, `/bn/workspace/`):** Verified Bangla heading (`গ্রেডিয়েন্ট ডিসেন্ট নমুনা`) occupies its own full header row with zero jump on font swap (`CLS = 0.0002`), legible Bangla digits (`০, ১০, ২০, ৩০`), and PredictionGate immediately below the chart.
6. **Landscape `640 × 360` (`C5`, `/en/workspace/`):** Verified `"Concept path"` sits cleanly on one line, the left chart SVG meets `>= 300 × 280 px` with 13 px labels, the sticky `RunBar` remains pinned in the top-right, and focused controls (`η = 0.04`) scroll completely clear below it.

---

## 5. Owner Decision: Manual VoiceOver Verification (`DEFERRED TO P04`)

Per explicit owner decision on **2026-12-16**, the P03 manual human screen-reader check (macOS VoiceOver) is recorded as **`DEFERRED TO P04`** (**NOT `PASSED`**) across:
- [19-IMPLEMENTATION-ROADMAP.md](../planning/19-IMPLEMENTATION-ROADMAP.md)
- [P03-ACCEPTANCE.md](P03-ACCEPTANCE.md)
- [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) (updated with *"When a run ends, focus stays on a control"* and all `C4` focus transitions)
- This remediation record (`P03-C02-REMEDIATION.md`)

Manual human screen-reader testing does not block P03 technical acceptance after Claude's bounded `P03-R03` verification, and remains **mandatory before P04 acceptance and any public release**.

---

## 6. Explicit Mandatory P04 Gates Carried Forward

1. **Long-run downsampling (`>= 5,000` points):** Before P04 displays live runs of 5,000+ steps, `ChartFrame` thinning must preserve per-bucket minimum, maximum, and missing-value gaps rather than taking every second point.
2. **Bangla long-reading cold-load font budget (`<= 400,000 B`):** Loading `Anek Bangla` + `Noto Serif Bengali` + `JetBrains Mono` + `Anek Latin` together currently totals `417,696 B`; P04 must plan font loading/subsetting so the first complete Bangla lesson stays within `<= 400,000 B`.
3. **Manual human VoiceOver verification (`DEFERRED TO P04`, NOT `PASSED`):** Required in English and Bangla before P04 acceptance and public release.
4. **Real-phone measurements (QR-02..QR-04 & CLS), live PL-04 worker wiring, production CSP HTTP headers, and logarithmic axis support (P04/P06).**

---

## 7. Scientific Core Preservation & Validation Suite

- **Scientific packages untouched:** `git diff c6e3b11a8694b5e240cadaa441c4e56509345862 -- packages/kernels packages/runtime reference` is **empty (`0` lines)**.
- **Full local validation suite:** Verified on the final P03-C02 commit via `pnpm check`, `pnpm test`, `pnpm test:reference`, `pnpm test:e2e`, `pnpm build`, `pnpm check:deps`, `pnpm check:secrets`, and `pnpm self-test` (exact counts recorded in [P03-ACCEPTANCE.md](P03-ACCEPTANCE.md)).
