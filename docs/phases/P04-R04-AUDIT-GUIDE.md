# P04-R04: Guide for the independent audit of P04-C03

For Codex, the independent auditor. Written by the implementer, so it says where to look and how to reproduce, not what to conclude. Every claim in [P04-C03-REMEDIATION.md](P04-C03-REMEDIATION.md) is the author's and needs your own evidence.

## Setup

```sh
git clone https://github.com/A-K-M-Asifuzzaman/TensorFoundry && cd TensorFoundry
git checkout <the SHA named in the PR #13 handoff comment>
pnpm install --frozen-lockfile && uv sync --locked
pnpm check && pnpm test && pnpm test:reference && pnpm build && pnpm test:e2e
```

Compare with the baseline `2887bf73ecbe3aff500cd5f4f862008b637e9b08`. `packages/kernels`, `packages/runtime` and `reference/tf_reference/gradient_descent.py` are unchanged against it; `reference/tf_reference/statements.py` and its fixture are new.

## Where each blocker category was changed

| Category | Code | Tests the author wrote |
| --- | --- | --- |
| Grading and explanations | `apps/web/src/lib/truth-model.ts`, `explanation-engine.ts` | `reference/tf_reference/statements.py`, `reference/fixtures/pl-04-sentences.json`, `apps/web/test/unit/truth.test.ts`, `lesson-integrity.spec.ts` 1 |
| Contours | `apps/web/src/lib/contour-geometry.ts` (`levelBranch`, `traceLevel`) | `apps/web/test/unit/contour-geometry.test.ts`, `lesson-integrity.spec.ts` 2 |
| Provenance | `apps/web/src/lib/attempt-machine.ts` | `apps/web/test/unit/attempt-machine.test.ts` (model-based), `lesson-integrity.spec.ts` 4 |
| Chart interaction | `apps/web/src/components/TrajectoryPathChart.tsx` (move mode) | `lesson-integrity.spec.ts` 3 |
| Reload | `apps/web/src/lib/lesson-state.ts`, `apps/web/public/lesson-saved.js` | `apps/web/test/unit/lesson-state.test.ts`, `lesson-integrity.spec.ts` 5 |
| Import | `apps/web/src/components/RecordPanel.tsx` | `lesson-integrity.spec.ts` 6 |
| Keyboard stages | `GradientDescentLessonLab.tsx` (stage strip), `packages/ui/src/styles/workspace.css` | `lesson-integrity.spec.ts` 7 |

## What the author's evidence does not cover

- No physical phone, no iPhone, no VoiceOver, no learner, no qualified Bangla reader. WebKit in Playwright is not Safari on iOS.
- Real touch input was sent only to Chromium (CDP). Firefox and WebKit received synthetic pointer and click events.
- The valley sentences describe the float64 run that the page computed. One fixture run and 30 random runs per 10,666 were left out as chaotic (16 and 60 digits disagree by more than 10⁻⁵).
- A learner can open the theory, or edit `localStorage`, before predicting. The page avoids showing answers; it does not keep secrets.
- Portrait phones do not pin the chart. That departs from document 13 and is proposed as ADR-0012, not decided.
- The Bangla claim check (`explanation-engine.test.ts`, "English and Bangla make the same claims") compares fixed phrases per claim. It catches exchanged or inverted claims, not poor or ambiguous wording.
- Mutation results are the author's ([remediation section 9](P04-C03-REMEDIATION.md#9-known-mutations)). New holdout mutations were deliberately not written by the author, so that yours are unseen.

## Test changes to examine critically

These changed how a test looks, not what the page does. Each is the author's judgement:

| Change | Why | What to check |
| --- | --- | --- |
| `Lab.settled()` (`apps/web/test/lesson.ts`): readings after an action wait until two reads 300 ms apart agree | a change that an action makes a little later must still be seen | that the reading before an action is direct (it is, since e260abc), so that a real delay in saving cannot hide |
| axe at 640 × 360 runs on the page with the pinned run bar hidden, then on the bar alone (5f80178) | which control lies under the pinned bar depends on the scroll position only | that no target is left out; that N1 covers controls under the bar |
| N1 skips "Concept path" where it is `display: none` (from 1280 px, where it is a side panel) | | |
| `TF_E2E_PORT` moves the three test servers (default 4173) | two checkouts can test at the same time | the default is unchanged in CI |
| Time limit of the CI job `self-test` raised from 20 to 40 minutes | two of its cases run the whole browser suite, about 11 minutes each on the runner since P04-C03 | that every case still runs the real gate command |

## Suggested reproductions

1. The baseline cases of remediation section 2, on the new SHA, in three engines.
2. Your own oracle for the explanation sentences, or `statements.py` read critically: is each truth condition the literal meaning of its sentence in both languages?
3. Contour corners against the formula at zoomed and odd views, the saddle −40 counterexample and the two-minima separatrix.
4. Gestures on a finished run: tap, double tap, long press, drag, vertical and horizontal swipes starting in the chart, pinch, pointer cancel, and the same during a run.
5. Reload, language switch, a second tab, edited and truncated `localStorage`, records with a false result, another kernel version and extra fields.
6. The design rubric of R02 on the gallery in remediation section 10 and on the live pages.
7. The mutation matrix: `scripts/mutation/` ([remediation section 9](P04-C03-REMEDIATION.md#9-known-mutations)) runs each known mutation in a separate worktree; then your own unseen mutations.
