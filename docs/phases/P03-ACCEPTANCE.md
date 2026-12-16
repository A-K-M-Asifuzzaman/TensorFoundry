# P03: Design System and Accessibility Foundation — Acceptance Record

**Phase:** P03  
**Primary agent:** Gemini  
**Independent reviewer:** Claude (pending review)  
**Branch:** `feature/p03-design-system` (from accepted `dev` `c6e3b11a8694b5e240cadaa441c4e56509345862`)  
**Accepted `main` baseline:** `540c456590c29a89c053e05c319e201a6b954959`  
**ADRs in force:** ADR-0011 (Accepted, superseding ADR-0001), ADR-0002 (Accepted), ADR-0004 (Accepted).  
**State:** Implementation complete, automated checks green, awaiting independent review by Claude and manual macOS VoiceOver check by the owner.

---

## 1. Mandatory Carry-Over Closures from P02-M01

| Finding | Resolution | Evidence |
| --- | --- | --- |
| **M01-F01** (`scripts/check_build.ts` gaps) | **RESOLVED first** (commit `1767a43`, prior to creating any component or page). Capped `CLIENT_RUNTIME` matches at `<= 1`, extended foreign-origin regex to single/double/unquoted attributes, and added external `<meta http-equiv="refresh">` rejection. | Three new planted negative tests added to `scripts/self_test.py` (`single-quoted file from another site`, `meta refresh redirect to another site`, `duplicate client runtime`); all pass in `pnpm self-test`. |
| **M01-F02** (CSP-compatible syntax highlighting) | **RESOLVED before introducing code blocks.** Disabled Astro's inline-styled Shiki (`markdown: { syntaxHighlight: false }` in `apps/web/astro.config.ts`) and built zero-dependency class-based `tokenizeCode` + `CodeView` in `packages/ui` with zero inline `style` attributes. Enabled `security: { csp: true }` site-wide. | Zero Shiki warnings on `pnpm build`; zero `[style]` elements in DOM across all 4 specimen routes; active CSP blocks unhashed inline `<script>` injection across Chromium, Firefox, and WebKit. |
| **M01-F03** (`main` Dependabot alerts `#1–#3`) | **RESOLVED following accepted P02-M01 release (PR #10).** | Verified via GitHub API on 2026-12-16: `dependabot/alerts?state=open` returns `0`; alerts `#1` (`GHSA-9j36-46c5-8qff`), `#2` (`GHSA-2xp8-p559-r942`), and `#3` (`GHSA-4x64-245j-54h4`) all show `state: "fixed"`, `fixed_at: "2026-12-16T07:58:21Z"`. |

---

## 2. Delivered Artifacts

- **Versioned UI Package (`packages/ui`, `@tensorfoundry/ui`, tokens `v1.0.0`):**
  - CSS variables (`tokens.css`, `fonts-latin.css`, `fonts-bengali.css`, `base.css`, `components.css`, `workspace.css`) adhering strictly to [document 13](../planning/13-DESIGN-SYSTEM.md): exact light/dark palette, Okabe-Ito marks, 8% / 14% ink hover/pressed states, 2 px focus ring with 2 px offset, spacing `4–32 px`, layers `0–50`, `0 px` work surfaces / `4 px` controls, floating shadows on menus/dialogs only, and instant `0 ms` transitions under `prefers-reduced-motion`.
  - Automated WCAG 2.2 AA contrast verifier (`packages/ui/src/tokens/contrast.ts`, `test/contrast.test.ts`) verifying **84 colour/interaction/syntax/mark pairs** across light and dark themes (`0` failures).
  - Deterministic scientific number formatter & nice axis tick engine (`packages/ui/src/format/numbers.ts`, `test/numbers.test.ts`): `undefined`, `null`, `NaN`, and `±Infinity` render as `—` / `±∞` and explicit chart gaps, never `0`.
  - CSP-safe class-based syntax highlighter (`packages/ui/src/code/highlight.ts`, `test/highlight.test.ts`).
  - Native MathML renderer (`MathFormula` + `LinkedMathTerm`) with spoken text alternatives, horizontal scroll box, keyboard-focusable linked terms, and LaTeX copy.
  - All nine required components (`PredictionGate`, `ParameterControl`, `RunBar`, `ChartFrame`, `StateInspector`, `CodeView`, `HintLadder`, `ComparisonTable`, `Notice` + `PythonLoadingNotice` + `EmptyDashboardState`) and the 5-viewport responsive `WorkspaceShell`.
- **Self-Hosted Script-Subsetted Fonts (`apps/web/public/fonts/`):** Five SIL OFL 1.1 variable `.woff2` subsets (`Anek Latin`, `Anek Bangla`, `Noto Serif`, `Noto Serif Bengali`, `JetBrains Mono`). See [FONT-LICENSES.md](../design-system/FONT-LICENSES.md).
- **Bilingual Astro Specimen & Workspace Pages (`apps/web/src/pages/`):**
  - `/en/design-system/` and `/bn/design-system/` — full token, typography, Bangla conjunct, MathML, CSP-safe code, and 9-component state gallery.
  - `/en/workspace/` and `/bn/workspace/` — genuinely interactive Gradient Descent specimen explicitly labelled `Illustrative` / `চিত্রিত উদাহরণ` with fixed illustrative trajectories, prediction ink overlay, difference bracket, greyscale check, linked MathML/Code/Chart terms, and 5 responsive viewports.
  - Status page `/` and `/404.html` remain **zero-JavaScript, zero-stylesheet, zero-font** pages.
- **Preservation of Accepted Scientific Core:** `git diff c6e3b11a8694b5e240cadaa441c4e56509345862 -- packages/kernels packages/runtime reference` is completely empty (`0` lines).
- **Documentation:** [Design system guide](../design-system/README.md), [Font license record](../design-system/FONT-LICENSES.md), and [macOS VoiceOver manual checklist](../design-system/VOICEOVER-CHECKLIST.md).

---

## 3. Measured Asset Budgets

| Route | HTML (gzip) | CSS (gzip) | JS (gzip, QR-04 <= 300,000 B) | Fonts downloaded on first load |
| --- | --- | --- | --- | --- |
| `/` (status) | 698 B | 0 B | **0 B** | 0 B |
| `/en/workspace/` | 6,869 B | 5,455 B | **93,534 B** (31.2% of budget) | Latin subsets only (<= 112,892 B; **0 B** Bengali) |
| `/bn/workspace/` | 7,784 B | 5,455 B | **93,534 B** (31.2% of budget) | Latin + Bengali subsets (Anek Bangla 149,936 B; Noto Serif Bengali 191,564 B when serif renders) |
| `/en/design-system/` | 9,622 B | 5,455 B | **93,534 B** | Latin + Bengali (bilingual type specimen) |
| `/bn/design-system/` | 10,419 B | 5,455 B | **93,534 B** | Latin + Bengali |

---

## 4. Visual Screenshot Inspection & Refinements

Rendered Chromium screenshots were personally inspected across desktop (`1280 × 800`, light/dark/greyscale, EN & BN), portrait mobile (`360 × 800`), landscape mobile (`640 × 360`), and Bangla conjuncts (`ক্ষ, জ্ঞ, ঞ্জ, ত্ত, ন্ত্র, শ্চ, ষ্ক, দ্ধ, স্ট্র, হ্ম`). Four visual defects were identified and fixed before final testing:

1. **Landscape phone (`640 × 360`):** Top bar wrapped onto two rows and guidance spilled below the visual; fixed with a single-row 40 px bar, `display: contents` layout restructuring, and compact chart chrome so the full SVG chart (`>= 300 × 280 px`) and Run bar stay simultaneously visible without clipping.
2. **Chart difference bracket label (`Δ 6.98`):** Dashed prediction curve crossed the digits; added a crisp `var(--tf-panel)` stroke halo (`paint-order: stroke`).
3. **CodeView linked token spacing:** Button padding widened gaps inside monospace Python code; replaced with subtle `1 px` padding and dotted bottom underlines so code remains true monospace.
4. **WCAG 2.5.3 label-in-name & English font leak:** Removed mismatched `aria-label` on the theme toggle button (using visible text + `aria-pressed`) and split `fonts-latin.css` from `fonts-bengali.css` so English lesson pages never fetch the 146 KB Bengali font because of the header language link.

---

## 5. Automated Verification Summary

Exact commands executed on `feature/p03-design-system` (macOS arm64, Node `26.15.0`, pnpm `12.29.0`, uv `0.13.15`, Python `3.14.11`):

- `pnpm check` — exit `0` (Biome, TypeScript 7 + `apps/web` TypeScript 6 `astro check`, boundary purity, Ruff, Mypy, planning validator, light reference).
- `pnpm test` — exit `0` (118 kernel + 280 runtime + **11 UI** + 78 Python unit tests).
- `pnpm test:reference` — exit `0` (7/7 full scientific reference suites, 0 skips).
- `pnpm test:e2e` — exit `0` (354 kernel + 939 runtime + 39 lab-ui + **69 web** tests across Chromium, Firefox, and WebKit, including `axe-core` WCAG 2.2 AA in light & dark themes, EN & BN, active CSP, font isolation, keyboard completion, reduced motion, and all 5 responsive viewports + `320 px` zoom).
- `pnpm build` — exit `0` (`15 files in out/, 0 problems`).
- `pnpm check:deps` — exit `0` (`0` JS/Python vulnerabilities).
- `pnpm check:secrets` — exit `0` (`0` leaks across full Git history).
- `pnpm self-test` — exit `0` (all planted CI faults including the 3 new `M01-F01` faults detected, `0 problems`).

---

## 6. Outstanding Human Acceptance Requirements

- **Manual macOS VoiceOver verification (P03 Definition of Done):** **NOT COMPLETE** — requires human execution by the repository owner using [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md).
- **Real-phone measurements:** Deferred to **P04** per accepted P02-M01 plan.
- **Human contributor trial of kernel guide:** Deferred to **before P06** per accepted P02 plan.
- **Public brand name & repository license:** Pending owner decisions prior to P10 public release.
