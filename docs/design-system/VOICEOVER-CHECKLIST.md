# macOS VoiceOver Manual Accessibility Testing Checklist (P03 → P04)

**Status:** **PENDING HUMAN EXECUTION (NOT PASSED).** On 2026-12-16, the repository owner deferred manual human screen-reader verification from P03 acceptance to the end of P04. In P04, automated `axe-core` WCAG 2.2 AA scans, keyboard traversal, focus preservation, and strict CSP checks pass across Chromium, Firefox, and WebKit on the live bilingual `L05` (`PL-04`) gradient descent lesson (`/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/`) as well as the internal design-system specimens. However, automated tools cannot verify real screen-reader comprehension, Bangla pronunciation, or MathML speech ergonomics. **Never mark this checklist `PASSED` without genuine human execution.** Manual screen-reader verification remains **mandatory before final P04 acceptance and public release**.

## 1. Quick Start Procedure for the Repository Owner (macOS)

1. Build and serve the production static site locally with real HTTP security headers:
   ```bash
   pnpm build
   node scripts/preview_server.ts --host 127.0.0.1 --port 4173 --root apps/web/out
   ```
   *(If also inspecting internal development specimens excluded from production, build them separately with `pnpm --filter @tensorfoundry/web build:specimens` and serve `apps/web/test/specimens/out` on port `4175`.)*
2. Open **Safari** (primary macOS VoiceOver engine) and **Chrome** (secondary check).
3. Enable full Safari keyboard navigation: *Safari → Settings → Advanced → Press Tab to highlight each item on a webpage*.
4. Start VoiceOver with `Cmd + F5` (or Touch ID triple-click). Standard keys: `VO` = `Control + Option`; move next/previous with `VO + Right / Left`; activate with `VO + Space`; open Rotor with `VO + U`.

## 2. Pages & Flows to Verify

### A. Status Page (`http://127.0.0.1:4173/`) and 404 (`/no-such-page/`)
- [ ] Heading level 1 (`TensorFoundry`), development status sentence, and GitHub link announce cleanly without stray elements.
- [ ] On `/no-such-page/`, `Page not found` and `Go to the start page` announce clearly and pressing `Enter` returns to `/`.

### B. English Workspace Specimen (`http://127.0.0.1:4173/en/workspace/`)
- [ ] **Skip link:** First `Tab` reaches *"Skip to main content"*; activating moves focus past the header to `<main>`.
- [ ] **Landmarks (Rotor `VO + U` → Landmarks):** Header, Concept path navigation (explicitly labelled `Illustrative`, with neutral example statuses announced for each step), Main, Run controls region, and Guidance aside are all clearly named and distinguishable.
- [ ] **No early answer disclosure:** Before predicting, preset buttons read neutrally as `η = 0.04`, `η = 0.07`, `η = 0.09`, no behavior classification or final loss is spoken, the Comparison table is absent, and `Show full solution` is locked/absent.
- [ ] **Prediction Gate & Focus Preservation:**
  - [ ] Before predicting, `Run 20 steps` announces as disabled and its `aria-describedby` reason (*"Save your prediction for this η before running."*) is spoken.
  - [ ] Radio choices, `I don't know yet`, confidence select, and `Save prediction` work using keyboard only.
  - [ ] Activating `Save prediction` moves focus cleanly to the saved-prediction state (`Edit prediction` / meaningful control) — focus never drops to `document.body`.
  - [ ] Switching to `Draw` mode exposes numeric `Step 0 … Step 20` inputs; leaving a step field blank announces empty (omitted), never `0`.
  - [ ] Switching to `Type` mode and entering text displays your words beside the chart without claiming a drawn curve exists.
- [ ] **Run Bar, Hypothesis Invalidation & Display Limit:**
  - [ ] Changing `Seed` does **not** re-lock `Run 20 steps`; resetting (`Reset experiment`) does **not** re-lock `Run 20 steps`; switching to `η = 0.09` **does** invalidate the prior prediction and locks `Run 20 steps` until predicted; opening `Edit prediction` locks `Run 20 steps` until saved again.
  - [ ] Activating `Next step` updates `Step 1 / 20`, `Step 2 / 20` cleanly without losing focus.
  - [ ] **When a run ends, focus stays on a control:** verify at normal run completion (step 20), at the `η = 0.09` display limit (step 14), after `Reset experiment`, after `Back` to step 0, after the final `Next step`, after the last `Show next hint`, after `Show full solution` / `Hide hints`, and after `Reset parameter` — focus always stays on an enabled control and never falls back to `document.body`.
  - [ ] Predicting and running `η = 0.09` stops at step 14 and announces the visualization display limit (`10,000`) while the State Inspector reads the actual finite step 14 values (`Loss f(x, y): 6463.2399`), never `—`.
- [ ] **Chart & Step-Keyed Table Alternative:**
  - [ ] Chart `<svg role="img">` reads its title and plain-language summary.
  - [ ] Activating `Table view` switches to a semantic `<table>` where unpredicted steps read `—` (never shifted from later steps).
- [ ] **MathML & Linked Code:**
  - [ ] Equation region reads the plain-language spoken alternative clearly (`x at step t plus 1 equals x at step t minus eta times the gradient of f at x at step t`).
  - [ ] Focusing `η: learning rate` previews highlights across equation, code, and chart; pressing `Enter` pins it (`aria-pressed="true"` — does not undo focus preview); pressing `Escape` clears it.
  - [ ] `Copy LaTeX` announces `"Copied"`.
- [ ] **Hint Ladder & Comparison Table (unlocked after running):**
  - [ ] `Show next hint` and `Show full solution` reveal content in logical order; `Comparison table` reads `2.4421` for `η = 0.04` and `0.6860` for `η = 0.07`.
- [ ] **Tablet Modal Drawer (`768 px` width):** Opening `Concept path` opens a native modal `<dialog>`, moves focus directly onto `Close concept path`, prevents background interaction while open, closes on `Escape`, and returns focus to the `Concept path` trigger button.
- [ ] **Mobile Portrait (`360 × 800`):** Stepping forward (`Tab`) and backward (`Shift + Tab`) through controls keeps the focused control visible below the pinned chart.

### C. English Design System Specimen (`http://127.0.0.1:4173/en/design-system/`)
- [ ] Theme switcher exposes two explicit buttons (`Light`, `Dark`) with accurate `aria-pressed` state.
- [ ] Invalid parameter control announces `[×]` error alert (`aria-invalid="true"`); activating `Reset parameter` clears both draft and error.
- [ ] Extended MathML examples (partial derivative with fraction, summation with mean squared error + 2×2 Hessian matrix, wide second-order Taylor expansion) each read their plain-language English spoken alternative cleanly.
- [ ] `Loading Python runtime` announces progress and `Continue without Python` dismisses it with a confirmation status notice.
- [ ] `State inspector` announces `—` (missing) cleanly for `optional_metric` and never says `0`.

### D. Bangla Workspace & Design System (`/bn/workspace/` and `/bn/design-system/`)
- [ ] Verify `<html lang="bn">` switches VoiceOver to a Bengali voice (if installed in *System Settings → Accessibility → Spoken Content → System Voice*) or announces Bengali text cleanly without reading Latin fallback codes.
- [ ] Confirm `চিত্রিত উদাহরণ`, `অনুমানের কালি`, `অনুমান সংরক্ষণ করুন`, `পরীক্ষা পুনরায় শুরু`, `প্যারামিটার পূর্বাবস্থায় নিন`, `পরবর্তী ধাপ`, `ধাপ ১ / ২০`, and `আলোক` / `অন্ধকার` read naturally with zero untranslated English labels.
- [ ] Confirm the language switch links (`English` / `বাংলা`) carry `lang="en"` / `lang="bn"` and navigate cleanly via plain links.
- [ ] On `/bn/design-system/`, confirm all four MathML spoken alternatives (update step, partial derivative fraction, summation + Hessian matrix, and wide Taylor expansion) read in natural Bangla.

### E. Live Bilingual L05 / PL-04 Lesson (`/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/`)
- [ ] **Initial focus & reading order:** Loading `/en/lessons/gradient-descent/` starts cleanly at the top (does not jump down to `Run controls`); VoiceOver reads the heading (`L05 · PL-04 · Gradient descent on surfaces`), `Computed` badge, learning objective (`MA-05`), misconception callout, reading prose, and expandable Hessian derivation `<details>` in natural order.
- [ ] **Live Web Worker run & scrub:** After saving a prediction and activating `Run 20 steps`, `Step 20 / 20` and the `State inspector` announce the live computed values (`1.1712`, `0.0032`, `0.6860`). Moving the `Scrub computed step` slider to `10` announces `10` and updates both the inspector and chart tables cleanly.
- [ ] **2D path chart & table alternative:** The `2D path (x, y)` chart reads its plain-language summary and switches to a semantic `(Step, x, y)` table via `Table view`.
- [ ] **Prediction edit lock & Free exploration:** Opening `Edit prediction` locks `Run 20 steps`; re-selecting the active surface or preset keeps `Run` locked; after 3 distinct predictions, the `Free exploration mode` checkbox is reachable and clearly described.
- [ ] **Experiment record import alerts (`tf-experiment/1`):** Submitting malformed or duplicate-key JSON announces an immediate `alert` error; loading a valid record announces that its stored summary remains hidden until predicted and recomputed.
- [ ] **Transfer exercises:** Both `L05` transfer `<fieldset>` questions announce their `<legend>` prompts, radio choices, `Check answer`, and result notice cleanly.
- [ ] **Bangla live lesson (`/bn/lessons/gradient-descent/`):** Verify `<html lang="bn">`, Bengali numerals (`ধাপ ২০ / ২০`, `০.৬৮৬০`), Bangla callouts, Bangla transfer exercises, and the `English` switch link announce cleanly without untranslated English control labels.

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
