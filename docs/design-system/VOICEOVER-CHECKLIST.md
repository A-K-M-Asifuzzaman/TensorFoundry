# macOS VoiceOver Manual Accessibility Testing Checklist (P03 → P04)

**Status:** **PENDING HUMAN EXECUTION (NOT PASSED).** On 2026-12-16, the repository owner deferred manual human screen-reader verification from P03 acceptance to the end of P04. In P04, automated `axe-core` WCAG 2.2 AA scans, keyboard traversal, focus preservation, and strict CSP checks pass across Chromium, Firefox, and WebKit on the live bilingual `L05` (`PL-04`) gradient descent lesson (`/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/`). However, automated tools cannot verify real screen-reader comprehension, Bangla pronunciation, or MathML speech ergonomics. **Never mark this checklist `PASSED` without genuine human execution.** Manual screen-reader verification remains **mandatory before final P04 acceptance and public release**.

## 1. Quick Start Procedure for the Repository Owner (macOS)

1. Build and serve the **production static site** locally with real HTTP security headers on port `4173`:
   ```bash
   pnpm build
   node scripts/preview_server.ts --host 127.0.0.1 --port 4173 --root apps/web/out
   ```
   Production routes available on `http://127.0.0.1:4173`:
   - `http://127.0.0.1:4173/` (status page)
   - `http://127.0.0.1:4173/en/lessons/gradient-descent/` (live English `L05` / `PL-04` lesson)
   - `http://127.0.0.1:4173/bn/lessons/gradient-descent/` (live Bangla `L05` / `PL-04` lesson)
   - `http://127.0.0.1:4173/no-such-page/` (404 recovery page)
2. *(Optional — internal development specimens excluded from production builds in P04):* If you also want to spot-check the legacy P03 specimens, build them separately and serve on port **`4175`** (they intentionally return HTTP 404 on port `4173`):
   ```bash
   pnpm --filter @tensorfoundry/web build:specimens
   node scripts/preview_server.ts --host 127.0.0.1 --port 4175 --root apps/web/test/specimens/out
   ```
   Specimen routes (port `4175` only): `/en/workspace/`, `/en/design-system/`, `/bn/workspace/`, `/bn/design-system/`.
3. Open **Safari** (primary macOS VoiceOver engine) and **Chrome** (secondary check).
4. Enable full Safari keyboard navigation: *Safari → Settings → Advanced → Press Tab to highlight each item on a webpage*.
5. Start VoiceOver with `Cmd + F5` (or Touch ID triple-click). Standard keys: `VO` = `Control + Option`; move next/previous with `VO + Right / Left`; activate with `VO + Space`; open Rotor with `VO + U`.

## 2. Primary Production Flows to Verify (Port `4173`)

### A. Status Page (`http://127.0.0.1:4173/`) and 404 (`/no-such-page/`)
- [ ] Heading level 1 (`TensorFoundry`), development status sentence, and links announce cleanly without stray elements.
- [ ] On `/no-such-page/`, `Page not found` and `Go to the start page` announce clearly and pressing `Enter` returns to `/`.

### B. Live English L05 / PL-04 Lesson (`http://127.0.0.1:4173/en/lessons/gradient-descent/`)
- [ ] **Skip link & initial reading order:** First `Tab` reaches *"Skip to main content"*; activating moves focus to `<main>`. Loading the page starts cleanly at the top (does not jump down to `Run controls`). VoiceOver reads the heading (`L05 · PL-04 · Gradient descent on surfaces`), `Computed` badge, and collapsible `Lesson brief, testable misconception & Hessian background (MA-05)` `<details>` summary in natural order; expanding it exposes the learning objective (`MA-05`), non-spoiler testable hypothesis, and Hessian derivation.
- [ ] **Landmarks (Rotor `VO + U` → Landmarks):** Header, Concept path navigation (explicitly labelled `Illustrative`), Main, Scientific learning cycle stepper (`1. Predict … 5. Transfer`), Run controls region, and Guidance aside are all clearly named and distinguishable with zero duplicate landmark labels.
- [ ] **No early answer disclosure:** Before predicting, presets read neutrally (`Quadratic · η = 0.07`, `Quadratic · η = 0.04`, `Quadratic · η = 0.085`, `Valley · η = 0.039 (500)`, `Saddle · (5, 0.001)`, `Two minima · (−0.2, 1)`), no final loss or threshold (`0.04`, `0.08`, `1/L`, `2/L`) is spoken even when expanding pre-run hints, transfer exercises are locked, and `Show full solution` is absent.
- [ ] **Prediction Gate, immutability & focus preservation:**
  - [ ] Before predicting, `Run 20 steps` announces as disabled with its reason (*"Save your prediction for this configuration before running."*).
  - [ ] Saving a prediction (`Choose`, `Draw`, `Type`, or `I don't know yet`) moves focus to a meaningful control without dropping to `document.body`.
  - [ ] Opening `Edit prediction` before running re-locks `Run 20 steps`, and re-selecting the active surface/preset keeps `Run` locked.
  - [ ] After running, `Edit prediction` is gone and VoiceOver reads the immutability notice (*"Original prediction is preserved after observing results and cannot be rewritten retroactively."*) plus *"New prediction attempt (resets to step 0)"*.
- [ ] **Live Web Worker run, `aria-live` announcement & scrubbing:**
  - [ ] Activating `Run 20 steps` announces completion via the live status region (steps, final loss `0.6860`, observed behaviour) and updates `State inspector` (`1.1712`, `0.0032`, `0.6860`).
  - [ ] Moving `Scrub computed step` to `10` updates the inspector to `2.4199`, `0.0563`, `2.9676` while keeping the `Observe, compare & explain` panel, `Show full solution`, and `Export JSON` available.
- [ ] **Charts & accessible tables:**
  - [ ] Both `Loss vs. step` and `2D path (x, y)` `<svg role="img">` elements read their titles and plain-language summaries, and switch cleanly to semantic `<table>` views via `Table view`.
  - [ ] On the 500-step `Valley · η = 0.039 (500)` run, confirm step `500` appears in the `2D path` table view.
- [ ] **Observe, compare & explain + Transfer exercises:**
  - [ ] The `Observe, compare & explain` panel announces your original prediction, the computed outcome, deterministic comparison feedback, the mechanism question, and the optional reflection field cleanly (never doubled `"Correct. Correct."`).
  - [ ] Transfer exercises and `Free exploration mode` stay locked after a 1-step run or a wrong explanation check, and unlock only after completing a full predicted cycle (`Predict → Run >= 2 steps → Correct Explain`).
- [ ] **Native MathML & linked code:**
  - [ ] The equation region reads BOTH the active surface formula and the gradient-descent update rule via its plain-language spoken alternative; raw LaTeX stays collapsed behind `Show LaTeX` until requested.
  - [ ] Focusing `η: learning rate` previews highlights across equation, code, and chart; pressing `Enter` pins it; pressing `Escape` clears it; `Copy LaTeX` announces `"Copied"`.
  - [ ] `Reference step (Python)` announces the read-only code cleanly and highlights the active algorithm line per surface.
- [ ] **Experiment record import/export (`tf-experiment/1`):**
  - [ ] Exporting JSON does **not** dump raw JSON into an `aria-live` `<output>` region.
  - [ ] Submitting malformed or duplicate-key JSON announces an immediate error alert; importing a valid record announces that its stored summary stays hidden until you predict and recompute, and displays it as an unverified claim afterward.
- [ ] **Tablet Modal Drawer (`768 px`) & Mobile Portrait (`360 × 800`):**
  - [ ] At `768 px`, `Concept path` opens a native modal `<dialog>`, moves focus into the dialog, closes on `Escape`, and restores focus to the trigger.
  - [ ] At `360 × 800`, stepping forward (`Tab`) and backward (`Shift + Tab`) keeps every focused control visible and unobscured.

### C. Live Bangla L05 / PL-04 Lesson (`http://127.0.0.1:4173/bn/lessons/gradient-descent/`)
- [ ] Verify `<html lang="bn">` switches VoiceOver to a Bengali voice (if installed in *System Settings → Accessibility → Spoken Content → System Voice*) or reads Bengali prose cleanly without Latin fallback codes.
- [ ] Confirm `হিসাবকৃত`, `পূর্ব-হিসাবকৃত`, `অনুমানের কালি`, `অনুমান সংরক্ষণ`, `পর্যবেক্ষণ, তুলনা ও ব্যাখ্যা`, `প্রয়োগমূলক অনুশীলন`, `ধাপ ২০ / ২০`, `০.৬৮৬০`, `আলোক` / `অন্ধকার`, and localized runtime/import errors read naturally with zero untranslated English labels.
- [ ] Confirm both MathML equations (surface formula + update rule) read their natural Bangla spoken alternative.
- [ ] Confirm the `English` switch link carries `lang="en"` and navigates cleanly to `/en/lessons/gradient-descent/`.

### D. Optional Internal P03 Specimens (`http://127.0.0.1:4175`, only after `build:specimens`)
- [ ] If inspecting `/en/design-system/` or `/bn/design-system/` on port `4175`, spot-check the extended MathML examples (partial derivative, Hessian matrix, Taylor expansion) and `Loading Python runtime` / `Continue without Python` status announcements.

## 3. Human Execution Sign-Off Record

| Field | Value |
| --- | --- |
| Status | **PENDING HUMAN EXECUTION — NOT PASSED (mandatory before final P04 acceptance and public release)** |
| Tester | *(Owner / human reviewer name or handle)* |
| Date | *(YYYY-MM-DD)* |
| macOS & Safari / Chrome versions | *(Record exact versions)* |
| Bengali VoiceOver voice installed? | *(Yes / No — record voice name)* |
| Defects found | *(None / list exact findings)* |
| Sign-off | *(Pending)* |
