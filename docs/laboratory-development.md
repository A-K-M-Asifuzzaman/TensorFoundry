# Laboratory Development Guide (P04)

This guide explains how to build a live, bilingual interactive laboratory page on TensorFoundry using Astro, `@tensorfoundry/kernels`, `@tensorfoundry/runtime`, and `@tensorfoundry/ui`. It builds directly on [kernel-development.md](kernel-development.md), [astro-integration.md](astro-integration.md), and [design-system/README.md](design-system/README.md).

## 1. Architecture and Non-Negotiable Boundaries

Every public laboratory lesson follows a strict four-layer split:

1. **Static lesson prose (Astro):** Lesson headings, learning objectives, common misconceptions, reading paragraphs, and expandable derivations live in static `.astro` pages (`apps/web/src/pages/en/lessons/<slug>.astro` and `apps/web/src/pages/bn/lessons/<slug>.astro`). This content renders with zero JavaScript and zero client hydration delay.
2. **One interactive React island (`client:load`):** A single React component (for example `apps/web/src/components/GradientDescentLessonLab.tsx`) mounts the workspace shell, controls, prediction gate, charts, inspector, and transfer exercises. Keep one island per lesson page to avoid duplicated React state or cross-island sync bugs.
3. **Isolated module Web Worker (`apps/web/src/workers/<lab>.worker.ts`):** Register the accepted `@tensorfoundry/kernels` kernel inside a one-line worker entrypoint using `serve([kernel])` from `@tensorfoundry/runtime/worker`. Instantiate the worker using a single-expression bundler-recognized factory:
   ```ts
   function createPl04Worker(): WorkerLike {
     return new Worker(new URL("../workers/pl04.worker.ts", import.meta.url), { type: "module" });
   }
   ```
4. **Pure numerical kernel (`packages/kernels`):** Never duplicate numerical formulas, update rules, or convergence classification in `apps/web/` or `packages/ui/`. Every displayed metric, trajectory coordinate, and run summary must come from `@tensorfoundry/runtime`'s `Session` over the Web Worker and carry an explicit provenance badge (`Computed` / `গণনাকৃত`).

## 2. Prediction-Without-Fatigue and Honest Disclosure

Every interactive laboratory enforces the learning contract from [07-LABORATORY-ENGINE.md](planning/07-LABORATORY-ENGINE.md):

- **Hypothesis keying:** Compute the active hypothesis key using `hypothesis(...)` from `@tensorfoundry/runtime` over the scientifically meaningful parameters (for `PL-04`: `surface`, `x0`, `y0`, `lr`). Exclude `steps` and `seed` from the hypothesis key so changing the seed, adjusting step count, or pressing `Reset experiment` does not force a repeated prediction.
- **No early answer leaks (R1):** Outcomes, behaviour classifications, `ComparisonTable` entries, and `HintLadder` full solutions remain locked until a predicted run reaches a genuine terminal state (`completed`, `limited`, `failed`, or `stopped`). Starting a run or single-stepping must never reveal final outcomes.
- **Draft isolation (R2) and edit lock:** Keep unsaved prediction drafts strictly scoped to the active `hypothesisKey`. While editing a saved prediction, keep `Run` locked; re-clicking the already-active surface or preset must be a no-op and must never unlock `Run`.
- **Free exploration:** After a learner records predictions for at least three distinct hypotheses, expose the optional `Free exploration` toggle and persist only non-PII lesson flags via `apps/web/src/lib/lesson-state.ts`.

## 3. Long-Run Visualization, Downsampling, and Accessibility

- **Min/max/gap-preserving downsampling:** `ChartFrame` uses `splitFiniteSegments` from `@tensorfoundry/ui`, which runs in O(N) time, splits non-finite (`NaN`/`Infinity`/`null`) gaps into separate `<path>` segments, and preserves per-bucket minima, maxima, and endpoints for series exceeding 1,000 points. Never interpolate across missing values or coerce missing values to zero.
- **Accessible alternatives:** Every visualization must pair its pixel-true SVG (`>= 13 CSS px` labels, `ResizeObserver`-measured dimensions) with a semantic `Table view` showing step-keyed values and CSV export with explicit provenance.
- **Focus stability on worker initialization:** Do not map `SessionView.status === "initializing"` to `RunBar`'s `"running"` state. Mapping initialization to `"running"` flashes the `Pause` button and triggers focus recovery on initial load, which scrolls mobile readers past the lesson introduction.

## 4. Bilingual Layouts and Cold-Load Font Budgets

Use the script-isolated lesson layouts in `apps/web/src/layouts/`:

- **English lessons (`EnglishLessonLayout.astro`):** Loads `fonts-latin.css` (`Anek Latin`, `Noto Serif`, `JetBrains Mono`) = **112,892 bytes** (`<= 120,000 B` budget, zero Bengali fonts requested).
- **Bangla lessons (`BanglaLessonLayout.astro`):** Loads `fonts-bengali.css` + `fonts-mono.css` (`Anek Bangla`, `Noto Serif Bengali`, `JetBrains Mono`) = **372,840 bytes** (`<= 400,000 B` Bangla long-reading budget, zero Latin UI/Serif webfonts requested via `:root:lang(bn)` in `packages/ui/src/styles/tokens.css`).
- **Metric-adjusted fallbacks:** Both scripts include calibrated `@font-face` fallbacks so delayed-font mobile (`360 × 800`) CLS stays `<= 0.10`.

## 5. Production Security, CSP, and Specimen Isolation

- **Strict CSP and HTTP security headers:** `pnpm build` runs `scripts/check_build.ts`, which verifies every built HTML page and generates `apps/web/out/_headers` via `scripts/security_headers.ts`. Every public route receives `Content-Security-Policy` with exact SHA-256 script/style hashes, zero `'unsafe-inline'`/`'unsafe-eval'`, `worker-src 'self'`, and `frame-ancestors 'none'`, alongside `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, and `Cross-Origin-Resource-Policy: same-origin`.
- **Zero inline styles:** All syntax highlighting (`CodeView`) and chart elements use CSS classes (`tf-tok-*`). Never emit inline `style="..."` attributes in production HTML or React components.
- **Local preview with real headers:** Always preview and test `apps/web/out` through `node scripts/preview_server.ts --root apps/web/out --port 4173` (never only `astro preview`) so HTTP response headers and `/_headers` blocking match production.
- **Unfinished specimens stay out of `apps/web/src/pages/`:** Internal design-system and workspace specimens live in `apps/web/test/specimens/` and are built separately (`pnpm --filter @tensorfoundry/web build:specimens`). `scripts/check_build.ts` fails the build if any specimen prefix appears under `apps/web/out/`.

## 6. Experiment Record Export and Untrusted Import (`tf-experiment/1`)

- Use `writeRecord` and `importRecord` from `@tensorfoundry/runtime` for JSON export and import.
- Treat every imported file or pasted JSON string as untrusted: reject files exceeding `MAX_RECORD_BYTES` (1 MB), duplicate JSON keys, prototype-pollution keys (`__proto__`, `constructor`, `prototype`), and out-of-range parameters.
- Never display an imported record's `result.summary` until the learner records a prediction and recomputes the run locally. Records targeting another `kernelVersion` must be shown read-only without executing.

## 7. Checklist Before Opening a Lesson PR

1. Add the route to `ISLAND_PAGES` in `scripts/check_build.ts` and verify gzip JS `<= 300,000 B` (`QR-04`).
2. Add three-browser Playwright tests (`chromium`, `firefox`, `webkit`) verifying live worker computation, exact numerical parity with the accepted kernel at intermediate and final steps, prediction-without-fatigue, HTTP security headers, font budgets, mobile CLS `<= 0.10`, zero overflow (`320`, `360`, `640 px`), no-JS reading fallback, and zero `axe-core` WCAG 2.2 AA violations in light and dark themes.
3. Run the complete validation suite: `pnpm check`, `pnpm test`, `pnpm test:reference`, `pnpm build`, `pnpm test:e2e`, `pnpm check:deps`, `pnpm check:secrets`, and `pnpm self-test`.
