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

## 2. The learning cycle and what a run says about its prediction

The cycle is a pure state machine in `apps/web/src/lib/attempt-machine.ts`. The page, the stage strip, the comparison table and the exported record all read the same attempt, so they cannot disagree.

- **A prediction belongs to a hypothesis** (document 07): surface, start and learning rate, keyed with `hypothesis(...)` from `@tensorfoundry/runtime`. Steps, the seed, repeating a run and loading the same settings from a file keep it. It can be changed until the first step is shown and never afterwards.
- **A result that was seen fixes the hypothesis.** If its result was seen with a prediction, that prediction comes back locked. If it was seen without one (exploration), every later run of it is exploration. Nothing written down after a result can be recorded as a prediction.
- **`mode` is what happened**, not the state of a switch: `prediction` if a prediction was saved before the run, otherwise `exploration`. The exploration switch only decides how the next attempt starts.
- **A finished attempt is a record.** Its snapshot holds every computed row; nothing replaces or removes it. Only its question can still be answered, and a correct answer is final.
- **Exercises and exploration open only through evidence:** some attempt with a prediction, at least two steps (or a run that a number too large for float64 ended sooner) and the true explanation (`isFullCycle`). A start where nothing moves is no exception: one step there opens nothing. There is no stored "unlocked" flag.
- **Reload.** `lesson-state.ts` stores what the learner did (settings, prediction, steps seen, chosen answer, and which hypotheses were seen), never a result or an unlock. On loading, each finished run is computed again and goes through the state machine as the first time, one run per task so that a phone stays responsive. Broken, old, contradictory or incomplete entries are left out. Typed text is not stored. This protects against a wrong state, not against cheating: whoever edits storage can store a correct answer.
- **Records.** Reading a `tf-experiment/1` file changes nothing and shows neither its result nor its prediction. "Try these settings myself" starts a normal attempt with the file's settings; the file's claim is compared only after the learner's own run of the same settings. Client-side code cannot keep an answer secret from someone who reads the file itself.

## 2a. What is true about a run (truth model)

`apps/web/src/lib/truth-model.ts` decides which sentences about a finished run are true; `explanation-engine.ts` only writes them. The prediction choices are judged by their definitions shown next to them, on the **executed steps** only (`stepEvidence`). Step k is the move from point k − 1 to point k, of length η‖∇f(pₖ₋₁)‖; the gradient at the last point belongs to a step that was not taken and is never used for a verdict. "Much shorter": the last step is at most a tenth as long as the first; "zigzag": the x or the y part of the step changes its sign three times in a row; "keeps its size": the last four moves of one coordinate alternate in sign and change size by at most 10⁻⁶ (the reference allows 10⁻⁵, so nothing in between is decided); "longer": the last step is longer than the first, or a number left float64. Within 10⁻⁹ relative of a threshold, and for sign changes too small to tell from rounding, nothing is concluded. A choice is called right only if it is true for these steps, wrong only if it is false, and otherwise "these steps neither confirm nor refute it". The kernel's own `behaviour` in the summary is a diagnostic of the gradient at the last point; it is kept in the exported record and never shown as what the steps did. When the steps became much shorter but a direction at the last point would not shrink at this η (|1 − ηk| ≥ 1), the verdict waits and says why: that is a statement about later steps, so it decides nothing.

| Surface | One step | Sentences (answer when) |
|---|---|---|
| Quadratic | y ← (1 − 25η) y, x ← (1 − η) x | still (∇f = 0); y-idle (y₀ = 0); y-smooth (0 < 1 − 25η < 1); y-once (= 0); y-flip-shrink (−1 < · < 0); y-flip-keep (= −1); y-flip-grow (< −1) |
| Saddle | y ← (1 + η) y, x ← (1 − η) x | still; ridge-in (y₀ = 0); away (y₀ ≠ 0); both-shrink and x-flip are false for every allowed setting and only offered as wrong |
| Two minima | x ← (1 − η(x² − 1)) x | still; ridge (x₀ = 0); then the first step decides: same-side (x keeps its sign), lands (x₁ = 0), jump-keep (x₁ = −x₀), jump-over (\|x₁\| < \|x₀\|), jump-grow |
| Valley | no constant factor | still; then what the last ten steps before \|∂f/∂y\| < 10⁻⁹ did, where a point with \|∂f/∂y\| ≤ 10⁻⁹ lies on the floor and on neither side: floor (some point on the floor: landing on it, leaving it, passing through it or touching it and returning; then "every step crossed" is false, and "one side" or "some crossed" are not offered unless the path clearly refutes them), one-side (every point strictly on the same side), cross-some, cross-shrink or cross-keep (sizes compared with the four digits shown; within 10⁻³ both are accepted as not false); overflow if a number left float64 |

The decimal thresholds are exact: 0.04 and 0.08 are compared within 10⁻¹² because 25 · 0.04 is not exactly 1 in float64. The sentences on the first three surfaces hold for a run of any length, because the factor follows from the formula; no asymptotic claim is made about the valley.

**Independent reference.** `reference/tf_reference/statements.py` reads every sentence literally ("in every step" looks at 500 steps) on a run with 60 decimal digits, in exact decimal η and start. `reference/generate_fixtures.py` writes `reference/fixtures/pl-04-sentences.json`: 1,112 runs (critical starts × 12 rates × 5 and 60 steps, 100 random runs per surface, and 17 witnesses: every run that an audit found misjudged and each side of the 10 % threshold). `reference/tests/test_statements.py` checks the reference itself on runs worked out by hand. `apps/web/test/unit/truth.test.ts` requires for every run, in both languages: the accepted answer is true, every offered alternative is false, at least three choices, the same choices and answer in English and Bangla, and the prediction verdict agrees with the reference. Runs in the valley where 16 instead of 60 digits change the end point by more than 10⁻⁵ are chaotic: there the page describes its own float64 run, and the reference leaves them out (1 of 1,113). Two further sweeps with 2,500 random runs per surface each (seeds 777 and 778; 10,666 runs kept, 30 left out as chaotic in each) found no wrong explanation and one prediction verdict at the edge of the 10⁻⁵ tolerance for "keeps its size", in a run near the onset of chaos.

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

- Use `writeRecord` and `readRecord` from `@tensorfoundry/runtime`. Every file or pasted text is untrusted: files over `MAX_RECORD_BYTES` (1 MB), duplicate keys, prototype-pollution keys (`__proto__`, `constructor`, `prototype`), unknown fields and out-of-range settings are refused with the name of the field, in the language of the page.
- Reading a record shows its settings only; see section 2. Records of another `kernelVersion` can only be read.

## 6a. Contour lines

`apps/web/src/lib/contour-geometry.ts` solves the level sets instead of interpolating on a grid. On every surface f(x, y) = c is quadratic in y, so for each x the corners of a line are computed from the formula and lie on the level set up to float64 rounding (relative 10⁻¹⁵), at any distance from the origin and through the crossing of two branches at a saddle. The visible domain is the sampled domain: lines are cut where they leave the frame, never moved or clamped.

**Error bound.** Between two corners the page draws a straight piece. Each piece is halved until the middle of the curve is at most `LEVEL_TOLERANCE_PX` = 0.1 px from the chord (at most 12 halvings, starting from 24 pieces spaced by cos so that the square-root ends of a branch are sampled densely). Where the curvature is nearly constant along a piece, the largest distance between chord and curve is the distance at the middle, so the drawn line is within 0.1 px plus the rounding of the path to 0.01 px. This is checked, not only argued: `contour-geometry.test.ts` samples every piece densely and requires at most 0.25 px from the level set for all four surfaces, standard and expanded views, saddle levels just above, at and below 0, and the audit counterexample (−40 on the saddle preset after 150 steps, which the audited version drew at −440). In the browser, `lesson-integrity.spec.ts` reads the drawn paths, converts pixels back with the numbers at the axes, and requires every corner of nine views to be within 0.6 px of its level (the extra half pixel is the uncertainty of reading the scale from rounded labels).

## 7. Checklist Before Opening a Lesson PR

1. Add the route to `ISLAND_PAGES` in `scripts/check_build.ts` and verify gzip JS `<= 300,000 B` (`QR-04`).
2. Add three-browser Playwright tests (gesture, reload, import and keyboard tests for every stage, as in `apps/web/test/lesson-integrity.spec.ts`; `chromium`, `firefox`, `webkit`) verifying live worker computation, exact numerical parity with the accepted kernel at intermediate and final steps, prediction-without-fatigue, HTTP security headers, font budgets, mobile CLS `<= 0.10`, zero overflow (`320`, `360`, `640 px`), no-JS reading fallback, and zero `axe-core` WCAG 2.2 AA violations in light and dark themes.
3. Run the complete validation suite: `pnpm check`, `pnpm test`, `pnpm test:reference`, `pnpm build`, `pnpm test:e2e`, `pnpm check:deps`, `pnpm check:secrets`, and `pnpm self-test`.
