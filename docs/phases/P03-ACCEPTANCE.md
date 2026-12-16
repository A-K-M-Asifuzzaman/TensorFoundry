# P03: Design System and Accessibility Foundation — Acceptance Record

**Phase:** P03  
**Primary agent:** Gemini  
**Independent reviewer:** Claude (`P03-R01`: `ACCEPT WITH CONDITIONS` [56/100]; `P03-R02`: `ACCEPT WITH CONDITIONS` [71/100]; `P03-R03`: `ACCEPT WITH CONDITIONS` [76/100] with `R1` & `R2`; final check of `P03-C03`: **`ACCEPT`**, see [P03-FINAL-INDEPENDENT-ACCEPTANCE.md](P03-FINAL-INDEPENDENT-ACCEPTANCE.md))  
**Branch:** `feature/p03-design-system` (from accepted `dev` `c6e3b11a8694b5e240cadaa441c4e56509345862`)  
**Accepted `main` baseline:** `540c456590c29a89c053e05c319e201a6b954959`  
**ADRs in force:** ADR-0011 (Accepted, superseding ADR-0001), ADR-0002 (Accepted), ADR-0004 (Accepted).  
**Manual VoiceOver status:** **`DEFERRED TO P04 BY OWNER DECISION` (`NOT PASSED`)** — mandatory before P04 acceptance and any public release.  
**State: ACCEPTED on 2026-12-16.** The independent reviewer accepted commit `7a43b0e5d1495205ac4fb7df164a98a29695fe6b`, and the owner approved P03 and its merge into `dev`.

---

## Acceptance by the owner

Decided by the repository owner on 2026-12-16:

| Decision | Meaning |
| --- | --- |
| P03 is accepted | Pull request [#11](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/11) may be merged into `dev`, and `dev` released to `main` in a pull request of its own, each after its required checks |
| Accepted implementation | `7a43b0e5d1495205ac4fb7df164a98a29695fe6b`. Later commits of this branch change only documents |
| Independent evidence | [Final acceptance](P03-FINAL-INDEPENDENT-ACCEPTANCE.md), [posted review](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/11#issuecomment-7779018026), and [CI run 49840354922](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/49840354922) of the accepted commit, with all 10 jobs passed |
| Independent design assessment | **76 of 100** (P03-R03), kept as given |
| Manual VoiceOver test | **Deferred to P04. Not passed.** Mandatory before P04 is accepted and before any public release |
| One open defect, not blocking | While a saved prediction is being edited, "Run" is locked. Selecting the learning rate that is already selected wrongly unlocks it, with the form still open (`GradientDescentSpecimen.tsx:359`). Found in the final check. **Its correction is the first commit of P04, with a mandatory regression test** |

The rest of this page is the author's record that was reviewed. Added since then: the open defect in section 5.

---

## 1. Mandatory Carry-Over Closures from P02-M01 & P03-C01 Remediation

| Finding / Milestone | Resolution | Evidence |
| --- | --- | --- |
| **M01-F01** (`scripts/check_build.ts` gaps) | **RESOLVED first** (commit `1767a43`) and further strengthened in P03-C01 (`F01`, `F26`) by replacing HTML tag regexes with a deterministic character-by-character HTML tokenizer, entity decoder, full attribute/URL/CSS/JS scanner, CSP directive verifier, and SHA-256 verification of all `.woff2` & `OFL.txt` files. | `pnpm self-test` rejects all 84 planted CI faults (`0 problems`); remote `codeql` passes with 0 alerts. |
| **M01-F02** (CSP-compatible syntax highlighting) | **RESOLVED before introducing code blocks.** Disabled Astro's inline-styled Shiki (`markdown: { syntaxHighlight: false }`) and built zero-dependency class-based `tokenizeCode` + `CodeView` (`JetBrains Mono`) with zero inline `style` attributes. Enforced full 8-directive strict CSP (`F25`). | Zero Shiki warnings; zero `[style]` elements across all 4 specimen routes; active CSP blocks inline `<script>` injection in Chromium, Firefox, and WebKit. |
| **M01-F03** (`main` Dependabot alerts `#1–#3`) | **RESOLVED following accepted P02-M01 release (PR #10).** | Verified via GitHub API: `dependabot/alerts?state=open` returns `0`; alerts `#1–#3` fixed on `2026-12-16T07:58:21Z`. |
| **P03-C01 (`F01–F34`)** | All 11 blockers (`F01–F11`), 8 majors (`F12–F19`), and 15 minors/notes (`F20–F34`) remediated at root cause with regression tests proven to fail on audited baseline `bffd226`. | Complete findings register and before/after evidence in [P03-C01-REMEDIATION.md](P03-C01-REMEDIATION.md). |
| **P03-C02 (`C1–C8` & R02 §4)** | All eight `P03-R02` findings (`C1–C8`), all five missing Section 4 regression tests (proven by single-fault mutation testing), and bounded Section 5 build-check / overflow / edit-lock / self-test polish completed. | Complete closure register, mutation proofs, and visual inspection summary in [P03-C02-REMEDIATION.md](P03-C02-REMEDIATION.md). |
| **P03-C03 (`R1`, `R2`, draw-pad sizing)** | Closed the final two `P03-R03` findings (`R1`: reveal final outcomes and comparison rows only after run completion / display limit; `R2`: isolate unsaved drafts across all hypothesis switches and hydrate `Edit prediction` from saved state), fixed wide-screen draw-pad stretching (`480 × 180 px`, `13.0 px` labels), and corrected documentation (`71/100` for R02, `76/100` for R03, P04 roadmap conditions). | Baseline-failure vs corrected-pass evidence in [P03-C03-CLOSURE.md](P03-C03-CLOSURE.md). |

---

## 2. Delivered Artifacts

- **Versioned UI Package (`packages/ui`, `@tensorfoundry/ui`, tokens `v1.0.0`):**
  - CSS variables (`tokens.css`, `fonts-latin.css`, `fonts-bengali.css`, `base.css`, `components.css`, `workspace.css`) with native `@media (prefers-color-scheme: dark)` no-JS/no-flash support (`F27`), metric-adjusted `@font-face` fallbacks (`F28`), `--tf-font-math` fallback stack (`F34`), `scroll-padding-top: 48dvh` anti-occlusion (`F09`), and instant `0 ms` transitions under `prefers-reduced-motion`.
  - Automated WCAG 2.2 AA contrast verifier (`packages/ui/src/tokens/contrast.ts`, `test/contrast.test.ts`) verifying **96 colour/interaction/syntax/active-code-line/mark pairs** across light and dark themes (`0` failures) **plus** automated hex parity against `tokens.css` (`:root`, `[data-theme="dark"]`, and `prefers-color-scheme: dark`).
  - Deterministic scientific number formatter & bounded axis engine (`packages/ui/src/format/numbers.ts`, `test/numbers.test.ts`): step-aware tick formatting, overflow-safe bounds (`±1e308`), loop-based extent, `MAX_PLOT_POINTS = 5000`, and explicit gaps for non-finite values. Linear axes only in P03; logarithmic axes deferred to P04/P06.
  - CSP-safe class-based syntax highlighter (`packages/ui/src/code/highlight.ts`) rendered in `JetBrains Mono` (`F12`).
  - Native MathML renderer (`MathFormula` + `LinkedMathTerm` + `useLinkedTerm`) covering fractions, partial derivatives, superscripts/subscripts, summations, 2×2 matrices, and wide scrolling equations with EN/BN spoken alternatives and separated preview vs pin linking (`F14`, `F30`).
  - All nine required components (`PredictionGate`, `ParameterControl`, `RunBar`, `ChartFrame`, `StateInspector`, `CodeView`, `HintLadder`, `ComparisonTable`, `Notice` + `PythonLoadingNotice` + `EmptyDashboardState`), two-button `ThemeSwitcher`, and 5-viewport `WorkspaceShell` with native `<dialog>.showModal()` drawer (`F08`).
- **Self-Hosted Script-Subsetted Fonts & SIL OFL 1.1 Licenses (`apps/web/public/fonts/`):** Five variable `.woff2` subsets (`Anek Latin`, `Anek Bangla`, `Noto Serif`, `Noto Serif Bengali`, `JetBrains Mono`) accompanied by all five complete upstream `*-OFL.txt` license files, verified by SHA-256 on every build and `fontTools` `cmap` inspection. See [FONT-LICENSES.md](../design-system/FONT-LICENSES.md).
- **Bilingual Astro Development Specimen Routes (`apps/web/src/pages/`, `noindex, nofollow`):**
  - `/en/design-system/` and `/bn/design-system/` — full token, typography, 11 validated Bangla conjuncts (`গঞ্জ`, `সঞ্চয়`, etc.), extended MathML, CSP-safe code, and 9-component state gallery.
  - `/en/workspace/` and `/bn/workspace/` — interactive Gradient Descent specimen backed by validated reference fixtures (`illustrative-gd.json` generated from `reference/tf_reference/gradient_descent.py`), with truthful prediction ink, neutral presets (`η = 0.04 / 0.07 / 0.09`), step-keyed tables/CSV, display-limit finite state retention at step 14, and verified `2.4421` / `0.6860` comparison values.
  - Status page `/` and `/404.html` remain **zero-JavaScript, zero-stylesheet, zero-font** pages.
- **Preservation of Accepted Scientific Core:** `git diff c6e3b11a8694b5e240cadaa441c4e56509345862 -- packages/kernels packages/runtime reference` is completely empty (`0` lines).
- **Documentation:** [Design system guide](../design-system/README.md), [Font license record](../design-system/FONT-LICENSES.md), [macOS VoiceOver manual checklist](../design-system/VOICEOVER-CHECKLIST.md) (`DEFERRED TO P04`), [P03-C01 remediation record](P03-C01-REMEDIATION.md), [P03-C02 remediation record](P03-C02-REMEDIATION.md), and [P03-C03 closure record](P03-C03-CLOSURE.md).

---

## 3. Measured Asset, Font & CLS Budgets (`F28`, `F33`)

| Route | HTML (gzip) | CSS (gzip) | JS (gzip, QR-04 `<= 300,000 B`) | Requested Font Bytes (Owner Budget) | Measured Desktop / Mobile `360 × 800` Delayed-Font CLS (`<= 0.10`) |
| --- | --- | --- | --- | --- | --- |
| `/` (status) | 758 B | 0 B | **0 B** | **0 B** (`0 B`) | `0.0000` / `0.0000` |
| `/en/workspace/` | 6,989 B | 6,370 B | **102,043 B** (34.0%) | **76,196 B** (`<= 120,000 B`; **0 B** Bengali) | `0.0314` / **`0.0028`** |
| `/bn/workspace/` | 8,025 B | 6,370 B | **102,043 B** (34.0%) | **226,132 B** (`<= 250,000 B`) | `0.0155` / **`0.0002`** (down from `0.2248`) |
| `/en/design-system/` | 11,011 B | 6,370 B | **102,043 B** (34.0%) | **454,392 B** (`<= 460,000 B`) | `0.0164` / **`0.0134`** |
| `/bn/design-system/` | 11,989 B | 6,370 B | **102,043 B** (34.0%) | **454,392 B** (`<= 460,000 B`) | `0.0344` / **`0.0154`** |

Bangla long-reading lesson cold-load font budget (`<= 400,000 B`; note loading UI + reading + mono subsets together totals `417,696 B`) is carried into **P04** as a mandatory planning and measurement gate when the first complete Bangla lesson route is built.

---

## 4. Automated Verification Summary

Exact commands executed on `feature/p03-design-system` (macOS arm64, Node `26.15.0`, pnpm `12.29.0`, uv `0.13.15`, Python `3.14.11`):

- `pnpm check` — exit `0` (Biome, TypeScript 7 + `apps/web` TypeScript 6 `astro check`, boundary purity, Ruff, Mypy, planning validator, light reference).
- `pnpm test` — exit `0` (118 kernel + 280 runtime + **27 UI** + 78 Python unit & rendered-component tests).
- `pnpm test:reference` — exit `0` (7/7 full scientific reference suites, 0 skips).
- `pnpm test:e2e` — exit `0` (354 kernel + 939 runtime + 39 lab-ui + **120 web** tests across Chromium, Firefox, and WebKit, including `axe-core` WCAG 2.2 AA in light & dark themes, desktop & mobile `360 × 800`, EN & BN, active 8-directive CSP, F02–F33, `C1–C8`, `R1`, and `R2` browser regressions, actual SVG pixel/label sizing on both chart and draw pad including `1024 × 768` & `1280 × 800`, `640 × 360` & `640 × 400` reverse-focus landscape geometry, `200%` zoom, native `<dialog>` focus trap, RunBar/HintLadder/ParameterControl focus preservation, no-JS dark theme, delayed-font mobile CLS, and font budgets).
- `pnpm build` — exit `0` (`20 files in out/, 0 problems`).
- `pnpm check:deps` — exit `0` (`0` JS/Python vulnerabilities).
- `pnpm check:secrets` — exit `0` (`0` leaks across full Git history).
- `pnpm self-test` — exit `0` (all **84** planted CI faults detected, `0 problems`).

---

## 5. Outstanding Human & Later-Phase Acceptance Requirements

- **"Run" unlocks during an open edit:** correct it in the **first commit of P04**, with a regression test that fails on `7a43b0e` ([condition in the roadmap](../planning/19-IMPLEMENTATION-ROADMAP.md#conditions-from-the-audits)).
- **Manual macOS VoiceOver verification:** **`DEFERRED TO P04 BY OWNER DECISION` (`NOT PASSED`)** — explicitly authorized by the repository owner on 2026-12-16 so P03 technical acceptance is not blocked while awaiting human execution; remains **mandatory before P04 acceptance and any public release** using [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md).
- **Long-run chart downsampling (`>= 5,000` points):** Mandatory in **P04** before live 5,000-step trajectories are plotted (preserve min, max, and missing-value gaps per bucket).
- **Bangla long-reading font budget (`<= 400,000 B`), real-phone measurements, live PL-04 worker wiring, and production CSP HTTP headers / specimen route publication decision:** Mandatory in **P04** (and production release gate in **P10**).
- **Qualified native-Bangla typographic & linguistic review:** Deferred to **P05**.
- **Human contributor trial of kernel guide:** Deferred to **before P06** per accepted P02 plan.
- **Logarithmic chart axis support:** Deferred to **P04/P06** when log-scale loss laboratories are built.
- **Public brand name & repository license:** Pending owner decisions prior to P10 public release.
