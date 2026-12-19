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

Texts below are those of P04-C03. If what VoiceOver says differs in meaning, record it as a defect.

- [ ] **Start and reading order:** the first `Tab` reaches *"Skip to main content"*. The page starts at the top. VoiceOver reads the heading *"Gradient descent on surfaces"*, then the folded *"About this lesson: goal, question, method"*. Opening it gives goal, misconception and method, and no numbers that answer the question.
- [ ] **Landmarks (Rotor `VO + U`):** header, concept path, main, *"Steps of this lesson"* and the guidance column are named, with no two landmarks of the same name.
- [ ] **Steps of this lesson:** the five steps *Predict, Run, Observe, Explain, Transfer* are reached with `Tab` at every window size; completed ones say *"Completed"*, unopened ones *"not open yet"*. `Enter` on a step moves to its part of the page and VoiceOver reads it.
- [ ] **No early answer:** before a prediction, the examples read neutrally (*"Quadratic · η = 0.07"*, *"Valley · η = 0.039 (500)"*, *"Saddle · (5, 0.001)"*, *"Two minima · (−0.2, 1)"*), the two pre-run hints give no limit such as 0.04, 0.08 or 2/L, the exercises are not open and there is no full solution. The theory at the end of the page says *"read it after your first run"*; opening it early is the learner's choice.
- [ ] **Prediction:**
  - [ ] Before saving, the run button says it is unavailable and why: *"Save a prediction first. Then you can run."*
  - [ ] After saving (choose, draw, type or *"I don't know yet"*), focus lands on a useful control, never on the page body.
  - [ ] After the first step is shown, the prediction cannot be edited, and VoiceOver reads *"You have seen a result for this surface, start and learning rate, so this prediction stays. For a new one, change one of them."* and the button *"Go to the settings"*.
- [ ] **Run and looking back:**
  - [ ] After *Run*, the status region announces *"Run finished: 20 steps, final loss 0.6860."* and what the steps did. The values table reads x 1.1712, y 0.0032, loss 0.6860.
  - [ ] Setting *"Look at step"* to 10 shows 2.4199, 0.0563, 2.9676 and keeps the explanation and export.
- [ ] **The chart changes nothing by itself:** activating the path chart, or swiping on it, starts nothing and removes nothing. *"Move start point"* opens a ring that says *"Start point. Arrow keys move it, Enter uses it, Escape cancels."*; arrow keys move it, `Escape` returns focus to *"Move start point"* with nothing changed, and *"Use this start"* starts a new attempt while *"Your runs"* still lists the finished one.
- [ ] **Charts and tables:** *"Path (x, y)"* and *"Loss by step"* read their titles and summaries; *"Table view"* gives a real table. On *"Valley · η = 0.039 (500)"* the last row is step 500.
- [ ] **Compare and explain:** VoiceOver reads the result, *"Your prediction and the result"*, the question and its choices, and after *"Check explanation"* one verdict (never twice). A wrong choice gets a hint, not the answer. Exercises and *"Free exploration"* open only after a predicted run of at least two steps with the correct explanation, also after reloading the page.
- [ ] **Formula and code:** the equation reads the surface and the update rule in words; `Show LaTeX` reveals the source on request; focusing *"η: learning rate"* highlights it in formula, code and chart; `Copy LaTeX` announces *"Copied"*; the Python step is read-only and the highlighted line follows the step.
- [ ] **Records (`tf-experiment/1`):** *"Export this run (JSON)"* saves a file and puts no JSON into a live region. *"Read record"* on a file announces its settings and that its result and prediction are not shown; nothing else on the page changes. *"Try these settings myself"* announces *"The settings of the record are loaded. Your own prediction comes first, then your run."* A broken file gives one error alert that names the field.
- [ ] **Sizes:** at 768 px the concept path opens as a dialog, takes focus, closes with `Escape` and returns focus. At 360 × 800 and with the phone held sideways (640 × 360), `Tab` and `Shift + Tab` never put focus under the pinned run bar.

### C. Live Bangla L05 / PL-04 Lesson (`http://127.0.0.1:4173/bn/lessons/gradient-descent/`)
- [ ] Verify `<html lang="bn">` switches VoiceOver to a Bengali voice (if installed in *System Settings → Accessibility → Spoken Content → System Voice*) or reads Bengali prose cleanly without Latin fallback codes.
- [ ] Confirm `হিসাবকৃত`, `পূর্ব-হিসাবকৃত`, `আপনার অনুমান`, `তুলনা ও ব্যাখ্যা`, `এই পাঠের ধাপ`, `শুরুর বিন্দু সরান`, `আপনার রানগুলো`, `ধাপ ২০ / ২০`, `০.৬৮৬০`, `আলোক` / `অন্ধকার`, and the import errors (also for a record of another kernel version) read naturally, with English only in technical names such as `PL-04` and field paths.
- [ ] Repeat the B items *Prediction*, *The chart changes nothing by itself* and *Records* in Bangla.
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
