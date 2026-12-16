# P04 Acceptance Record — Laboratory Shell and First Complete Lesson (`L05`, `PL-04`)

**Phase Status:** **TECHNICAL IMPLEMENTATION COMPLETE — PENDING INDEPENDENT REVIEW (P04-R01) AND HUMAN VERIFICATION (NOT YET ACCEPTED).**

- **Primary Implementer:** Gemini
- **Independent Reviewer:** Claude *(pending `P04-R01`)*
- **Branch:** `feature/p04-first-scientific-laboratory` (targeting `dev`)
- **Accepted `dev` Baseline:** `23b00ae153a01f98fa4b069be26d52a36729b05e`
- **Accepted `main` Baseline:** `d64240c922f9f1e7afe1821cd5ffde89e11bf0e3`

> **Honesty notice:** This record documents verified technical and automated evidence only. Physical-phone measurements, five informal usability sessions, and manual macOS VoiceOver screen-reader testing are explicitly **PENDING HUMAN EXECUTION (NOT PASSED)** and block final P04 acceptance.

---

## 1. Summary of Technical Deliverables

1. **Inherited P03 Regression Closed (First Commit `2c35dbe`):**
   - Fixed `GradientDescentSpecimen.tsx` (`if (key === preset) return;`) so re-selecting the active learning rate while editing a saved prediction keeps `Run` locked; verified 3-browser baseline failure against `23b00ae` and 3-browser pass after correction in `apps/web/test/design-system.spec.ts`.
   - Enforced the identical guard on surface and preset buttons in `GradientDescentLessonLab.tsx`.
2. **Real `PL-04` Web Worker Integration (`52a56a3`, zero duplicated UI math):**
   - Delivered one complete bilingual `L05` / `PL-04` gradient descent lesson at `/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/`.
   - Connected the accepted float64 `@tensorfoundry/kernels` (`PL-04 v1.1.0`) kernel through `@tensorfoundry/runtime` (`Session`) inside a dedicated module Web Worker (`apps/web/src/workers/pl04.worker.ts`).
   - Added live synchronized `ChartFrame` (loss vs. step), `TrajectoryPathChart` (2D `(x, y)` path with stationary markers and table view), `StateInspector` (`Computed` / `গণনাকৃত`), `MathFormula`, class-highlighted `CodeView`, `HintLadder`, completed-run `ComparisonTable`, `tf-experiment/1` JSON export/untrusted import, Free Exploration unlock after 3 distinct predictions, and two interactive `L05` transfer exercises in English and Bangla.
3. **Numerical, Snapshot & Long-Series Guarantees (`26be3d7`):**
   - **Failed-seek snapshot integrity:** Verified in `packages/runtime/test/experiment.test.ts` and `packages/runtime/test/session.test.ts` that failed seeks (out-of-range targets and non-reproducible fallback `init`) preserve existing snapshots, `trace.count`, `trace.bytes`, `trace.spacing`, `rows`, `events`, `streams`, `state`, and `step`.
   - **Near-limit 500-step `PL-04` verification:** Added bit-for-bit Python/TypeScript IEEE-754 float64 regression for narrow valley `(1.05, 1.05)`, `lr = 0.039`, `500` steps (`x = 0.9996814728406178`, `y = 0.999350045962334`, `loss = 5.157492883786744e-8`, within `1.332e-14` of a 60-digit `Decimal` reference), without raising `RANGES.steps` (`[1, 500]`) or weakening any fixture tolerance.
   - **Min/max/gap-preserving downsampling:** Implemented O(N) bucketed min/max/gap-preserving downsampling in `packages/ui/src/format/numbers.ts` (`splitFiniteSegments`), tested independently on `5,001`-point, `10,000`-point (with non-finite gaps), and `20,000`-point trajectories plus rendered `<ChartFrame>` gap separation.
   - **10-step exact parity:** Verified in Chromium, Firefox, and WebKit that seeking to step 10 on the Document 09 quadratic run (`(5, 1)`, `lr = 0.07`) aligns `StateInspector`, Loss `Table view`, and 2D Path `Table view` with exact closed-form kernel values (`x = 2.4199`, `y = 0.0563`, `loss = 2.9676`).
4. **Production Security Headers, Strict CSP & Specimen Isolation (`f26186a`, `d6a3567`):**
   - Generated and verified `apps/web/out/_headers` via `scripts/security_headers.ts` and `scripts/check_build.ts`, served in preview/testing by `scripts/preview_server.ts` (static startup file index; zero user-controlled filesystem paths).
   - Every public route emits `Content-Security-Policy` with exact SHA-256 hashes, zero `'unsafe-inline'`/`'unsafe-eval'`, `worker-src 'self'`, and `frame-ancestors 'none'`, plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, and `Cross-Origin-Resource-Policy: same-origin`.
   - Moved development specimens (`/en/design-system/`, `/bn/design-system/`, `/en/workspace/`, `/bn/workspace/`) out of `apps/web/src/pages/` into `apps/web/test/specimens/`; verified HTTP 404 on production builds and added two planted P04 CI self-test faults in `scripts/self_test.py`.
5. **Performance & Font Budgets (Measured on Static Build + Clean Browser Context):**
   - `/` (status page): `957 B` gzip HTML, `0 B` external JS, `0 B` inline JS, `0 B` CSS, `0 B` fonts.
   - `/en/lessons/gradient-descent/`: `10,268 B` gzip HTML, `6,403 B` gzip CSS, **`118,360 B` gzip total JS** (including React, Astro island runtime, `@tensorfoundry/ui`, `@tensorfoundry/runtime`, `@tensorfoundry/kernels`, and `pl04.worker` — `<= 300,000 B` `QR-04` budget), **`112,892 B` cold-load fonts** (`<= 120,000 B`, `0 B` Bengali).
   - `/bn/lessons/gradient-descent/`: `11,652 B` gzip HTML, `6,403 B` gzip CSS, **`118,360 B` gzip total JS** (`<= 300,000 B`), **`372,840 B` cold-load fonts** (`<= 400,000 B` Bangla long-reading budget, `0 B` Latin UI/Serif webfonts).
   - Desktop-emulated `360 × 800` delayed-font mobile CLS `<= 0.10` on both EN and BN lessons (Chromium Layout Instability API); `scrollY === 0` on initial load.
6. **Visual Inspection (`442dc2c`):**
   - Captured and personally inspected Chromium screenshots across light/dark themes, desktop (`1280 × 800`), and mobile (`360 × 800`) for both English and Bangla lessons. Caught and fixed two real issues during visual review: (a) `RunBar` auto-focusing and scrolling mobile pages down during initial worker boot, and (b) `.tf-btn` transitioning `background-color` without `color`/`border-color` during Light/Dark switches.

---

## 2. Acceptance Matrix (Technical vs. Human Gates)

| Requirement | Category | Status | Evidence |
| --- | --- | --- | --- |
| Inherited P03 prediction-edit regression (`Run` stays locked) | Technical | **PASSED** | Commit `2c35dbe`; 3-browser regression |
| Live `PL-04` Web Worker integration, zero duplicated UI math | Technical | **PASSED** | Commit `52a56a3`; `lesson-gradient-descent.spec.ts` |
| Failed-seek snapshot/metrics/events preservation | Technical | **PASSED** | Commit `26be3d7`; `packages/runtime` unit tests |
| `PL-04` 500-step narrow valley test (without raising `RANGES.steps`) | Technical | **PASSED** | Commit `26be3d7`; Python + TS + 3-browser E2E |
| Min/max/gap-preserving downsampling (`5,000+` points) | Technical | **PASSED** | Commit `26be3d7`; `packages/ui` unit + render tests |
| 10-step exact parity (Inspector + Loss table + 2D Path table) | Technical | **PASSED** | 3-browser E2E (`lesson-gradient-descent.spec.ts`) |
| Bangla long-reading font budget (`<= 400,000 B`) | Technical | **PASSED** | `372,840 B` verified across 3 browsers |
| Strict CSP + actual HTTP security response headers + zero inline styles | Technical | **PASSED** | `apps/web/out/_headers`, `check_build.ts`, 3-browser E2E, `self_test.py` |
| Development specimens excluded from production builds | Technical | **PASSED** | HTTP 404 on port `4173`, `check_build.ts`, `self_test.py` |
| Automated WCAG 2.2 AA (`axe-core`) light/dark EN/BN + overflow + no-JS | Technical | **PASSED** | 3-browser E2E (`lesson-gradient-descent.spec.ts`) |
| Independent audit (`P04-R01` by Claude) | Review | **PENDING** | Awaiting PR review |
| Physical-phone measurements (`QR-02..QR-04`, CLS, MathML, touch) | Human | **PENDING HUMAN EXECUTION (NOT PASSED)** | [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) |
| Five informal usability sessions (`S1`–`S5`) | Human | **PENDING HUMAN EXECUTION (NOT PASSED)** | [P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) |
| Manual macOS VoiceOver testing (deferred from P03) | Human | **PENDING HUMAN EXECUTION (NOT PASSED)** | [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) |

---

## 3. Documentation Deliverables

- [docs/laboratory-development.md](../laboratory-development.md) — Guide to building bilingual interactive laboratories on Astro + `LabSession`.
- [docs/phases/P04-HUMAN-VERIFICATION.md](P04-HUMAN-VERIFICATION.md) — Executable procedures and sign-off records for physical-phone measurements, five informal usability sessions, and macOS VoiceOver testing.
- [docs/design-system/VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) — Updated for live `/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/` (`PENDING HUMAN EXECUTION — NOT PASSED`).
- [CHANGELOG.md](../../CHANGELOG.md) — Updated with P04 additions and fixes.

---

## 4. Verification Commands

All commands below were executed on the final branch commit in an isolated clean clone (`/tmp/tensorfoundry-p04`, Node `26.15.0`, pnpm `12.29.0`, Python `3.13`, uv `0.11.6`):

- `pnpm check` (`biome ci`, `tsc`, `astro check`, `check_boundaries`, `ruff`, `mypy`, `validate_planning`, `test_validate_planning`)
- `pnpm test` (`@tensorfoundry/kernels`, `@tensorfoundry/runtime`, `@tensorfoundry/ui`, `pytest`)
- `pnpm test:reference` (full 7-suite scientific reference verification, zero skips)
- `pnpm build` (production static build + `check_build.ts` + `_headers` generation)
- `pnpm test:e2e` (Chromium, Firefox, WebKit across kernels, runtime, status/404, island, specimens, and live `L05` lesson)
- `pnpm check:deps` (pnpm audit + pip-audit)
- `pnpm check:secrets` (full-history git secret scan)
- `pnpm self-test` (all planted CI failure tests, including P04 specimen-leak and HTTP header faults)
