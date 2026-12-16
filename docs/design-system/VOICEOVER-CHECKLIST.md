# macOS VoiceOver Manual Accessibility Testing Checklist (P03)

**Status:** **PENDING HUMAN EXECUTION.** Automated `axe-core` WCAG 2.2 AA scans passed in Chromium, Firefox, and WebKit, but automated tools cannot verify screen-reader comprehension, Bangla pronunciation, or MathML speech quality. Do **not** mark the manual screen-reader requirement complete until a person completes this checklist and records the results below.

## 1. Setup on macOS

1. Build and serve the static site locally:
   ```bash
   pnpm build
   pnpm --filter @tensorfoundry/web exec astro preview --host 127.0.0.1 --port 4173
   ```
2. Open **Safari** (primary macOS VoiceOver engine) and **Chrome** (secondary check).
3. Enable Safari keyboard navigation for all controls: *Safari → Settings → Advanced → Press Tab to highlight each item on a webpage*.
4. Start VoiceOver with `Cmd + F5` (or Touch ID triple-click). Standard navigation: `VO` = `Control + Option`; move next/previous with `VO + Right / Left`, activate with `VO + Space`, open Rotor with `VO + U`.

## 2. Pages & Flows to Verify

### A. Status Page (`http://127.0.0.1:4173/`) and 404 (`/no-such-page/`)
- [ ] Heading level 1 (`TensorFoundry`), development status sentence, and GitHub link announce cleanly without stray elements.
- [ ] On `/no-such-page/`, `Page not found` and `Go to the start page` announce clearly and pressing `Enter` returns to `/`.

### B. English Workspace Specimen (`http://127.0.0.1:4173/en/workspace/`)
- [ ] **Skip link:** First `Tab` reaches *"Skip to main content"*; activating jumps focus past the header to `<main>`.
- [ ] **Landmarks (Rotor `VO + U` → Landmarks):** Header, Concept path navigation, Main, Run controls region, and Guidance aside are all clearly named and distinguishable.
- [ ] **Provenance honesty:** The `Illustrative` badge and the illustrative specimen notice are clearly announced before running.
- [ ] **Prediction Gate:**
  - [ ] Before predicting, `Run 20 steps` announces as disabled and its `aria-describedby` reason (*"Record your prediction before running the steps."*) is spoken.
  - [ ] Radio choices, `I don't know yet`, confidence select, and `Compare with my prediction` work using keyboard only.
  - [ ] Switching to `Draw` mode exposes numeric `Step 0 … Step 20` inputs so a non-pointer user can author a prediction curve cleanly.
- [ ] **Run Bar & State Updates:**
  - [ ] Activating `Next step` updates the live region (`Step 1 / 20`, `Step 2 / 20`) without stealing focus.
  - [ ] Switching preset to `Divergent (η = 0.09)` and stepping until divergence announces the alert explaining why it diverged and that the last finite state is shown.
- [ ] **Chart & Table Alternative:**
  - [ ] Chart `<svg role="img">` reads its title and plain-language summary (including ochre dashed prediction vs. blue solid trajectory).
  - [ ] Activating `Table view` switches to a semantic `<table>` with column headers readable via `VO + Option + Arrows`.
- [ ] **MathML & Linked Code:**
  - [ ] Equation region reads the plain-language spoken alternative clearly (`x at step t plus 1 equals ...`) without garbled symbol soup.
  - [ ] Focusing `η: learning rate` announces pressed/highlighted state and highlights linked `eta` tokens in `CodeView`.
  - [ ] `Copy LaTeX` announces `"Copied"`.
- [ ] **Hint Ladder & Comparison Table:**
  - [ ] `Show next hint` and `Show full solution` reveal content in logical reading order.
  - [ ] `Show 2 equal settings` announces expanded/collapsed state (`aria-expanded`).
- [ ] **Tablet Drawer (`768 px` width):** Opening `Concept path` moves into the modal dialog (`role="dialog"`), and pressing `Escape` closes it cleanly.

### C. English Design System Specimen (`http://127.0.0.1:4173/en/design-system/`)
- [ ] Invalid parameter control announces its `[×]` error message as an alert (`aria-invalid="true"`).
- [ ] Disabled parameter control announces its nearby reason text.
- [ ] `Loading Python runtime` announces progress and `Continue without Python` dismisses it with a confirmation status notice.
- [ ] `State inspector` announces `—` (missing) cleanly for `optional_metric` and never says `0`.
- [ ] Toggling `Dark theme` preserves focus and updates the button name to `Light theme` (`aria-pressed="true"`).

### D. Bangla Workspace & Design System (`/bn/workspace/` and `/bn/design-system/`)
- [ ] Verify `<html lang="bn">` switches VoiceOver to a Bengali voice (if installed in *System Settings → Accessibility → Spoken Content → System Voice*) or announces Bengali text cleanly without reading Latin fallback codes.
- [ ] Confirm `চিত্রিত উদাহরণ`, `অনুমানের কালি`, `আমার অনুমানের সাথে তুলনা করুন`, `পরবর্তী ধাপ`, and `ধাপ ১ / ২০` read naturally.
- [ ] Confirm the English/Bangla language switch links (`English` / `বাংলা`) carry `lang="en"` / `lang="bn"` and navigate cleanly via plain links.
- [ ] On `/bn/design-system/`, confirm the MathML spoken alternative reads in Bangla (`এক্স টি প্লাস ওয়ান সমান...` / `থিটা টি প্লাস ওয়ান সমান...`) rather than falling back to untranslated English.

## 3. Human Execution Sign-Off Record

| Field | Value |
| --- | --- |
| Status | **PENDING — Not yet executed by a human** |
| Tester | *(Owner / human reviewer name or handle)* |
| Date | *(YYYY-MM-DD)* |
| macOS & Safari / Chrome versions | *(Record exact versions)* |
| Bengali VoiceOver voice installed? | *(Yes / No — record voice name)* |
| Defects found | *(None / list exact findings)* |
| Sign-off | *(Pending)* |
