# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions will follow Semantic Versioning from the first release.

## [Unreleased]

### Added
- P04-C01 remediation (`docs/phases/P04-C01-REMEDIATION.md`): full Predict → Experiment → Observe → Compare → Explain → Transfer learning cycle (`A4`), immutable pre-observation predictions wired to `@tensorfoundry/runtime` `Gate` (`A3`), kernel-verified `Precomputed` Exercise 2 log enforced by `scripts/verify_lesson_examples.py` (`A1`), kernel-derived 2D level-set contours + `-∇f` arrow + named legend (`B5g`), native MathML surface equations (`B5c`), event-driven per-surface code highlighting (`B6`), worker-loss precomputed fallback & recovery (`B1`), historical seek-back retention (`B2`), full-cycle-gated Free Exploration (`B3`), dense-gap peak-preserving downsampling (`C7`), 57-test three-browser `lesson-gradient-descent.spec.ts` suite with 12/12 mutation proofs (`A9`, `N1`), and verified light/dark theme screenshots (`C10`).
- P04 live bilingual laboratory lesson (`L05`, `PL-04` gradient descent on surfaces) at `/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/`, pairing static Astro reading prose with one hydrated React island (`GradientDescentLessonLab`) connected to the accepted float64 `@tensorfoundry/kernels` `PL-04` kernel through `@tensorfoundry/runtime` (`Session`) inside a dedicated module Web Worker (`pl04.worker.ts`) with zero algorithm duplication in the UI.
- Live synchronized 2D `(x, y)` trajectory chart (`TrajectoryPathChart`) with stationary-point markers and accessible table view, live seek scrubbing, `tf-experiment/1` JSON export and untrusted import validation (keeping imported summaries hidden until predicted), Free Exploration unlock after 3 distinct predictions, and two interactive `L05` transfer exercises in English and Bangla.
- Production HTTP security response header generator and static preview server (`scripts/security_headers.ts`, `scripts/preview_server.ts`, built `apps/web/out/_headers`) emitting per-route hashed `Content-Security-Policy` with `frame-ancestors 'none'` and six companion security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`), plus isolation of internal development specimens (`apps/web/test/specimens/`) out of production builds (`apps/web/out/`).
- Bangla long-reading font split (`packages/ui/src/styles/fonts-mono.css`, `:root:lang(bn)`, `EnglishLessonLayout.astro`, `BanglaLessonLayout.astro`) keeping cold-load Bangla font transfer at `372,840 B <= 400,000 B` (and English at `112,892 B <= 120,000 B`) with zero cross-script webfont waste.
- Min/max/gap-preserving O(N) trajectory downsampling in `packages/ui/src/format/numbers.ts` (`splitFiniteSegments`), tested on `5,001`-point, `10,000`-point, and `20,000`-point series with non-finite gaps.
- Bit-for-bit IEEE-754 float64 500-step `PL-04` narrow valley reference test (`(1.05, 1.05)`, `lr = 0.039`, `500` steps) verified against a 60-digit `Decimal` reference without raising `RANGES.steps`, plus targeted failed-seek snapshot/metrics/events preservation regression tests in `packages/runtime`.
- Laboratory development guide (`docs/laboratory-development.md`), P04 human verification procedures (`docs/phases/P04-HUMAN-VERIFICATION.md` for physical-phone measurements, five informal usability sessions, and macOS VoiceOver testing — all explicitly `PENDING HUMAN EXECUTION`), updated `docs/design-system/VOICEOVER-CHECKLIST.md`, and `docs/phases/P04-ACCEPTANCE.md`.
- P03 design system package (`packages/ui`, `@tensorfoundry/ui`, tokens `v1.0.0`): light/dark colour and interaction tokens with automated WCAG 2.2 AA contrast audit, deterministic scientific number/axis tick formatting (never plotting `undefined` as zero), CSP-compatible class-based syntax highlighting (`M01-F02`), native MathML renderer with linked terms and LaTeX copy, all nine laboratory components, and the five-viewport responsive workspace shell.
- Five self-hosted SIL OFL 1.1 variable `.woff2` font subsets (`Anek Latin`, `Anek Bangla`, `Noto Serif`, `Noto Serif Bengali`, `JetBrains Mono`) split by script (`fonts-latin.css` and `fonts-bengali.css`) so English lesson pages never download Bengali fonts.
- Bilingual Astro specimen and interactive gradient descent pages (`/en/design-system/`, `/bn/design-system/`, `/en/workspace/`, `/bn/workspace/`, clearly labelled `Illustrative` / `চিত্রিত উদাহরণ`) running under strict Astro CSP (`security.csp: true`, `markdown.syntaxHighlight: false`) with three-engine Playwright and `axe-core` WCAG 2.2 AA tests.
- Design system guide (`docs/design-system/README.md`), font license record (`docs/design-system/FONT-LICENSES.md`), macOS VoiceOver human testing checklist (`docs/design-system/VOICEOVER-CHECKLIST.md`), and P03 acceptance record (`docs/phases/P03-ACCEPTANCE.md`).
- Guide for building lessons and laboratories on Astro, and ADR-0011.
- Browser tests of a laboratory as an Astro island with its worker, under a Content Security Policy.
- Laboratory runtime: experiments run in a Web Worker and can be paused, stepped, cancelled and sent back to any step, with exact replay of the random numbers.
- First laboratory algorithm, PL-04 gradient descent, with a separate Python reference and a plain test page.
- Experiment records (`tf-experiment/1`) that can be exported and imported.
- Guide to writing a kernel.
- Comparison of the same laboratory page in Next.js and in Astro with React. The owner chose Astro; the move is the separate phase P02-M01.
- CI job `reference` with NumPy, SciPy and scikit-learn, and a check that kernels use no clock, network, page or other randomness.
- Repository governance: contribution, security and agent rules, pull request template, editor and ignore settings.
- P00 planning set: product, research, curriculum, laboratory, architecture, security, evaluation, pilot and roadmap documents.
- Architecture decision records 0001 to 0010.
- Planning scripts: a validator, 27 deliberate errors that it must reject, and regression tests for the published reference code.
- P01 workspace: pnpm and uv projects with every tool pinned, format, lint and type checks, and a development guide.
- Random generator (xoshiro128\*\* seeded by splitmix32) in TypeScript and Python. Both give the published digests; TypeScript also in Chromium, Firefox and WebKit.
- A static status page with browser, keyboard and accessibility tests, a check of the exported files and a size report.
- CI with eight jobs and one required check, `gate`, and a self-test that plants 28 faults.
- Planning validator: P03, P05 and P10 must come before P17, and identifiers in planning documents and ADRs must have the expected form. 12 more deliberate errors.

### Changed
- P03 accepted after the final independent check of commit `7a43b0e`, with a design assessment of 76 of 100. The manual VoiceOver test has not passed; the owner deferred it to P04. One small defect stays open as the first commit of P04: while a prediction is being edited, selecting the learning rate that is already selected unlocks "Run".
- P02-M01 accepted after the independent audit P02-M01-R01. ADR-0011 (Astro) is accepted and supersedes ADR-0001 (Next.js). Three gaps in the check of the built site are the first work of P03.
- The site is built with Astro instead of Next.js (P02-M01). Its page loads no JavaScript; before, 136,767 bytes with gzip.
- The comparison of the frameworks is archived outside the workspace.
- P02 accepted after the final independent audit P02-R02. The trial of the kernel guide by a person, which P02 had asked for, has not happened; the owner moved it to before the first laboratory of P06.
- PL-04 is version 1.1.0. It describes what the steps did and no longer says that a run converges. Records of version 1.0.0 can still be read, but not run again.
- The values of an imported experiment stay hidden until the learner has made a prediction.
- The kernel guide has a complete example that the tests run, and answers the questions of an independent contributor.
- P01 accepted after the independent audit P01-R01. Two major findings are corrected at the start of P02.
- Next.js is kept provisionally. The owner decides between Next.js and Astro at the end of P02, before P03.
- The planning scripts are formatted and typed, and run with the pinned Python. Their results did not change.
- The validator's scope check now admits the folders of P01 and still refuses later ones.
- ADR-0001, ADR-0002 and ADR-0004 accepted by the owner. The other seven stay Proposed.
- Final independent audit of P00 recorded: accepted, with conditions for P01, P02, P07, P09, P11 and P16.
- Roadmap: P07 is required before the assessment engine and the pilot; P08 is required for the full pilot only; each lesson, laboratory and exercise has one owning phase.
- The reduced pilot is 20 lessons and 15 laboratories, because Tracks 1 and 4 alone lacked two prerequisites.
- Recommended pilot design: a randomized waiting list, with one group as the fallback. Not yet decided.
- Sandbox on a separate site, snapshot-based group views, and request and session rules.

### Fixed
- Inherited P03 prediction-editing regression (`2c35dbe`): re-selecting the already-selected learning rate while editing a saved prediction in `GradientDescentSpecimen` (and live `GradientDescentLessonLab`) no longer unlocks `Run`, covered by three-browser regression tests.
- Prevented `RunBar` from auto-focusing and scrolling mobile readers past the lesson introduction during initial Web Worker initialization (`mapSessionStatus` no longer maps `"initializing"` to `"running"`), calibrated `Noto Serif Bengali Fallback` metrics (`CLS <= 0.10` on `360 × 800` mobile with delayed fonts), and synchronized `.tf-btn` color/background/border theme transitions.
- P03-C03 closure (`R1`, `R2`, wide draw-pad sizing): gated `ComparisonTable` rows and `HintLadder` full solutions strictly on experiment completion (step 20) or documented display limit (step 14) rather than starting or single-stepping (`R1`); cleared all unsaved prediction drafts on every hypothesis switch and hydrated `Edit prediction` strictly from the active hypothesis's saved submission (`R2`); fixed wide-screen `.tf-draw-svg` stretching (`align-self: flex-start`, `outline` instead of `border`, capped at `480 × 180 px` with exact `13.0 px` labels across `320..1600 px`); corrected P03-R02 score (`71/100`), recorded P03-R03 score (`76/100`), and added production CSP response headers and specimen publication restrictions to the P04 roadmap conditions table.
- P03-C02 remediation (`C1–C8` & R02 §4/§5): fixed exact axis tick precision across 3,744 range combinations (`C1`), empty untouched Draw-pad validation and synchronous `PredictionGate` hypothesis resets (`C2`), per-`η` full solutions and two-predicted-run `ComparisonTable` gating (`C3`), disabled-control focus recovery in `RunBar`, `HintLadder`, and `ParameterControl` across all 8 state transitions (`C4`), `640 × 360` / `640 × 400` reverse-focus clearance (`C5`), Bangla mobile `360 × 800` delayed-font CLS (`0.2248` → `0.0002`, `C6`), direct `<math>` font styling (`52 px` stretchy Hessian brackets) and keyboard-focusable equation/code scroll regions (`C7`), pixel-true `>= 13 px` Draw-pad labels (`C8`), overflow-safe `±1e308` SVG scaling, `Run` lock while editing a saved prediction, HTML tokenizer/URL/CSP/`noindex` edge cases in `scripts/check_build.ts`, and genuine 1-byte `.woff2` mutation in `scripts/self_test.py`. Recorded owner deferral of manual VoiceOver testing as `DEFERRED TO P04` (not passed).
- P03-C01 remediation (`F01–F34`): replaced HTML tag regexes in `scripts/check_build.ts` with a character-by-character HTML tokenizer, entity decoder, full attribute/URL/CSS/JS scanner, CSP verifier, and `.woff2`/`OFL.txt` SHA-256 verification (closing CodeQL `js/bad-tag-filter` and output-check bypasses); bundled all five upstream SIL OFL 1.1 font license files; hardened Astro CSP to 8 threat-model directives; fixed step-keyed chart tables/CSV exports with truthful provenance; removed invented prediction curves for text/choice predictions; removed pre-run answer leaks and keyed predictions by hypothesis (`η`) rather than seed; retained finite step 14 state at the visualization display limit; fixed mobile horizontal overflow, 200% browser zoom, native `<dialog>` modal drawer focus trapping, reverse-Tab sticky chart occlusion, pixel-true `>= 13 px` chart labels, `2.4421` printed loss from reference-validated fixtures, `JetBrains Mono` code rendering, direct equation-code-chart linking, exact plot-area draw mapping, controlled component sync, no-JS `prefers-color-scheme: dark`, metric-adjusted font fallbacks (`CLS <= 0.034`), Bangla conjunct (`গঞ্জ`/`সঞ্চয়`) and ARIA localization, expanded MathML, and `noindex` specimen metadata.
- Hardened `scripts/check_build.ts` and `scripts/self_test.py` against duplicate client runtime files, single-quoted foreign-origin URLs, and external `<meta http-equiv="refresh">` redirects (`M01-F01`), and verified Dependabot alerts `#1–#3` resolved on `main` (`M01-F03`).
- Packages in a folder above the repository can no longer enter the build of the site (audit finding P02-F05).
- Three moderate advisories in `css-what`, a package that Astro uses while building, are closed by version 8.1.0.
- Audit P02-R01: every message of a worker is checked completely before any part is used; answers to older requests and replaced workers change nothing; a damaged message keeps the last valid step.
- Audit P02-R01: a record in which a name appears twice, or has a meaning in JavaScript, is refused.
- Audit P02-R01: small steps near a saddle point or above the stable step size are no longer called convergence.
- Audit P02-R01: the trace limit covers snapshots and metrics together, and shown events are copies.
- The secret scan fails in a shallow clone. Skipped reference tests are no longer shown as passed. Focused or skipped tests and Python outside the checked folders are refused (audit P01-R01).
- The published A\* search now reopens a state when a cheaper path is found.
- Experiment snapshots include the state of the random generator.
- XOR training failure is described as a plateau, not a local minimum.
