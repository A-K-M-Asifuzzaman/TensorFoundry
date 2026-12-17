# P04 Acceptance Record — Laboratory Shell and First Complete Lesson (`L05`, `PL-04`)

**Phase Status:** **P04-C02 TECHNICAL REMEDIATION COMPLETE — PENDING P04-R03 AND HUMAN VERIFICATION — NOT FINALLY ACCEPTED.**

- **Primary Implementer:** Gemini
- **Independent Reviewer:** Claude (`P04-R01` `ACCEPT WITH CONDITIONS`, Design `67/100`; `P04-R02` `ACCEPT WITH CONDITIONS`, Design `68/100`; `P04-R03` targeted re-audit pending)
- **Branch:** `feature/p04-first-scientific-laboratory` (targeting `dev`)
- **Accepted `dev` Baseline:** `23b00ae153a01f98fa4b069be26d52a36729b05e`
- **Accepted `main` Baseline:** `d64240c922f9f1e7afe1821cd5ffde89e11bf0e3`
- **Remediation Records:** [P04-C01-REMEDIATION.md](P04-C01-REMEDIATION.md) · [P04-C02-REMEDIATION.md](P04-C02-REMEDIATION.md)

> **Honesty notice:** This record documents verified technical and automated evidence only. Physical-phone measurements (`PL-04`), five informal usability sessions, and manual macOS VoiceOver screen-reader testing are explicitly **PENDING HUMAN EXECUTION (NOT PASSED)** and block final P04 acceptance.
>
> **Owner decision on deferred kernel benchmarks:** Measuring `PL-04` on a physical phone remains mandatory for P04. Because `PL-06`, `PL-22`, and `PL-24` do not yet exist in P04, the owner moved their physical-phone timing requirements to their respective implementation phases (`PL-06` → `P06`, `PL-22` → `P07`, `PL-24` → `P08`) with the original `10 s` threshold preserved unchanged ([19-IMPLEMENTATION-ROADMAP.md](../planning/19-IMPLEMENTATION-ROADMAP.md)).

---

## 1. Summary of Technical Deliverables (P04 + P04-C01 Remediation)

1. **Inherited P03 Regression Closed (First Commit `2c35dbe`):**
   - Fixed `GradientDescentSpecimen.tsx` (`if (key === preset) return;`) so re-selecting the active learning rate while editing a saved prediction keeps `Run` locked; verified 3-browser baseline failure against `23b00ae` and 3-browser pass in `apps/web/test/design-system.spec.ts`.
   - Enforced the identical guard on surface and preset buttons in `GradientDescentLessonLab.tsx`.
2. **Real `PL-04` Web Worker Integration & Complete Learning Cycle (`a30b43c`, `6888bad`, `56058d9`, `ee2885e`):**
   - Delivered one complete bilingual `L05` / `PL-04` gradient descent lesson at `/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/` using the accepted float64 `@tensorfoundry/kernels` (`PL-04 v1.1.0`) kernel through `@tensorfoundry/runtime` (`Session` + `Gate`) inside a dedicated module Web Worker (`apps/web/src/workers/pl04.worker.ts`), with zero duplicated UI math.
   - Completed the full **Predict → Experiment → Observe → Compare → Explain → Transfer** cycle (`A4`), immutable pre-observation predictions (`A3`), non-spoiler default landing + run-scoped solutions (`A2`), kernel-verified `Precomputed` Exercise 2 log (`A1`, enforced by `scripts/verify_lesson_examples.py`), six corrected scientific claims (`A6`), worker failure fallback & retry recovery (`B1`), historical seek-back retention (`B2`), full-cycle-gated Free Exploration (`B3`), kernel-derived 2D level-set contours + `-∇f` arrow + named legend (`B5g`), native MathML surface & update equations (`B5c`), and event-driven per-surface code highlighting (`B6`).
3. **Numerical, Snapshot & Long-Series Guarantees (`26be3d7`, `56058d9`):**
   - **Failed-seek snapshot integrity:** Verified in `packages/runtime/test/experiment.test.ts` and `packages/runtime/test/session.test.ts`.
   - **Near-limit 500-step `PL-04` verification:** Bit-for-bit Python/TypeScript IEEE-754 float64 regression for narrow valley `(1.05, 1.05)`, `lr = 0.039`, `500` steps (`x = 0.9996814728406178`, `y = 0.999350045962334`, `loss = 5.157492883786744e-8`, within `1.332e-14` of a 60-digit `Decimal` reference), preserving `RANGES.steps` (`[1, 500]`) and all fixture tolerances; step `500` guaranteed in accessible 2D path table (`C1`).
   - **Min/max/gap-preserving downsampling (`C7` closed):** Verified on `5,001`, `10,000` (sparse and every-4th-missing dense gaps preserving all 2,500 peaks), and `20,000` (5,000 runs fitting strictly within `<= 5,000` points while preserving all 5,000 peaks) trajectories.
   - **12/12 Mutation-Verified Regression Suite (`A9`):** Verified all ten planted defects from `P04-R01` (`A9a`–`A9j`) plus `A1` and `A8` fail our automated tests for the exact intended reason.
4. **Production Security Headers, Strict CSP & Specimen Isolation (`4433f59`):**
   - `apps/web/out/_headers` generated and verified via `scripts/security_headers.ts`, `scripts/check_build.ts`, and `scripts/preview_server.ts`.
   - Strict CSP with exact SHA-256 hashes, zero `'unsafe-inline'`/`'unsafe-eval'`, `worker-src 'self'`, `frame-ancestors 'none'`, plus `nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`, `COOP`, and `CORP`.
   - Development specimens moved to `apps/web/test/specimens/`; HTTP 404 verified on production builds and guarded by `scripts/self_test.py`.
5. **Performance, CLS, Contrast & Font Budgets (Verified on Static Build + Clean Browser Contexts in P04-C02):**
   - `/` (status page): `957 B` gzip HTML, `0 B` external JS, `0 B` inline JS, `0 B` CSS, `0 B` fonts.
   - `/en/lessons/gradient-descent/`: `15,005 B` gzip HTML, `8,008 B` gzip CSS, **`137,641 B` gzip total JS** (`<= 300,000 B` `QR-04` budget), **`112,892 B` cold-load fonts** (`<= 120,000 B`, `0 B` Bengali).
   - `/bn/lessons/gradient-descent/`: `16,163 B` gzip HTML, `8,008 B` gzip CSS, **`137,641 B` gzip total JS** (`<= 300,000 B`), **`372,840 B` cold-load fonts** (`<= 400,000 B` Bangla long-reading budget, `0 B` Latin UI/Serif webfonts).
   - **56-load delayed-font CLS sweep (`M4 / A7`):** Worst EN CLS = **`0.0086`** and worst BN CLS = **`0.0365`** across 28 widths (`320..1920 px`, 250 ms delayed fonts, `0` exceedances above `0.10`, `0 px` horizontal overflow).
   - **Dark/Light contrast (`A8` & `R1`):** 2D path axis titles `>= 4.5:1` and primary contour lines `>= 2.8:1` (`6.1:1` light / `7.1:1` dark) verified in both themes across Chromium, Firefox, and WebKit.
   - **25/25 Mutation-Verified Invariant Suite (`R10` / Workstream F):** All 12 original (`G1`–`G12`) + all 13 independent `P04-R02` (`R1`–`R13`) mutations killed (`25/25`, up from `2/13`).
6. **Visual Inspection & Committed Theme Screenshots (`C10` / Workstream G):**
   - Personally inspected Chromium screenshots across desktop (`1280 × 800` light/dark EN & BN, initial & completed), tablet (`768 × 1024`), mobile portrait (`360 × 800`), and landscape (`640 × 360`). Committed updated screenshots in [docs/phases/screenshots/](screenshots/).

---

## 2. Acceptance Matrix (Technical vs. Human Gates)

| Requirement | Category | Status | Evidence |
| --- | --- | --- | --- |
| Inherited P03 prediction-edit regression (`Run` stays locked) | Technical | **PASSED** | Commit `2c35dbe`; 3-browser regression |
| Live `PL-04` Web Worker integration, zero duplicated UI math | Technical | **PASSED** | `a30b43c`, `6888bad`; `lesson-gradient-descent.spec.ts` |
| `P04-R01` & `P04-R02` blockers (`M1`–`M5`, `R1`–`R11`, `A1`–`A9`, `B1`–`B6`, `C1`–`C10`, `N1`) | Technical | **PASSED (awaiting `P04-R03`)** | [P04-C02-REMEDIATION.md](P04-C02-REMEDIATION.md); 25/25 mutation proofs; 21/21 web unit + 60/60 3-browser E2E |
| Failed-seek snapshot/metrics/events preservation | Technical | **PASSED** | Commit `26be3d7`; `packages/runtime` unit tests |
| `PL-04` 500-step narrow valley test (without raising `RANGES.steps`) | Technical | **PASSED** | Commit `26be3d7`; Python + TS + 3-browser E2E |
| Min/max/gap-preserving downsampling (`5,000+` points, including dense gaps `C7`) | Technical | **PASSED** | `26be3d7`, `56058d9`; `packages/ui` unit + render tests |
| Bangla long-reading font budget (`<= 400,000 B`) | Technical | **PASSED** | `372,840 B` verified across 3 browsers |
| Strict CSP + actual HTTP security response headers + zero inline styles | Technical | **PASSED** | `apps/web/out/_headers`, `check_build.ts`, 3-browser E2E, `self_test.py` |
| Development specimens excluded from production builds | Technical | **PASSED** | HTTP 404 on port `4173`, `check_build.ts`, `self_test.py` |
| Automated WCAG 2.2 AA & best-practice (`axe-core`: `0` violations, `0` `landmark-unique`) + focus (`N1`) + CLS (`M4`) | Technical | **PASSED** | 60/60 3-browser `lesson-gradient-descent.spec.ts` |
| Targeted independent re-audit (`P04-R03` by Claude) | Review | **PENDING** | Handed back on PR #13 |
| Physical-phone measurements (`PL-04`: `QR-02`, `QR-03`, `QR-04`, CLS, MathML, touch) | Human | **PENDING HUMAN EXECUTION (NOT PASSED)** | [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) |
| Five informal usability sessions (`S1`–`S5`) | Human | **PENDING HUMAN EXECUTION (NOT PASSED)** | [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) |
| Manual macOS VoiceOver testing (deferred from P03) | Human | **PENDING HUMAN EXECUTION (NOT PASSED)** | [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) |

---

## 3. Documentation Deliverables

- [docs/phases/P04-C01-REMEDIATION.md](P04-C01-REMEDIATION.md) — Complete P04-C01 findings register (`A1`–`A9`, `B1`–`B6`, `N1`, `C1`–`C10`), mutation proofs, measurements, and `P04-R02` handoff.
- [docs/laboratory-development.md](../laboratory-development.md) — Guide to building bilingual interactive laboratories on Astro + `LabSession`.
- [docs/phases/P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) — Corrected `QR-02` (`p95 < 100 ms`) & `QR-03` (`<= 50 ms`) physical-phone procedure, five informal usability sessions, and VoiceOver sign-off record.
- [docs/design-system/VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) — Corrected production port `4173` URLs (`C9`) and live bilingual `L05` checklist (`PENDING HUMAN EXECUTION — NOT PASSED`).
- [docs/phases/screenshots/](screenshots/) — Verified light and dark English/Bangla screenshots (`C10`).
- [CHANGELOG.md](../../CHANGELOG.md) — Updated with P04 and P04-C01 entries.

---

## 4. Verification Commands

All commands below were executed on the final branch commit in an isolated clean clone (`/tmp/tensorfoundry-p04`, Node `26.15.0`, pnpm `12.29.0`, Python `3.14.11`, uv `0.13.15` — fixes `C8`):

- `pnpm check` (`biome ci`, `tsc`, `astro check`, `check_boundaries`, `ruff`, `mypy`, `validate_planning`, `test_validate_planning`, `test_reference`, `verify_lesson_examples`)
- `pnpm test` (`@tensorfoundry/kernels`, `@tensorfoundry/runtime`, `@tensorfoundry/ui`, `pytest`)
- `pnpm test:reference` (full 7-suite scientific reference verification, zero skips)
- `pnpm build` (production static build + `check_build.ts` + `_headers` generation)
- `pnpm test:e2e` (Chromium, Firefox, WebKit across kernels, runtime, status/404, island, specimens, and live `L05` lesson)
- `pnpm check:deps` (`pnpm audit` + `uv audit` — fixes `C8`)
- `pnpm check:secrets` (full-history git secret scan)
- `pnpm self-test` (all planted CI failure tests, including P04 specimen-leak and HTTP header faults)
