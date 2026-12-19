# P04-R05: Guide for the independent audit of P04-C04

For Codex, the independent auditor. The implementer wrote this guide. It says where to look and how to reproduce, not what to conclude. Every claim in [P04-C04-REMEDIATION.md](P04-C04-REMEDIATION.md) is the author's and needs your own evidence.

## Setup

```sh
git clone https://github.com/A-K-M-Asifuzzaman/TensorFoundry && cd TensorFoundry
git checkout <the SHA named in the PR #13 handoff comment>
pnpm install --frozen-lockfile && uv sync --locked
pnpm check && pnpm test && pnpm test:reference && pnpm build && pnpm test:e2e
```

- **Baseline:** the frozen R04 candidate `cab7851778aa42d7e916424c46a338247629f906`.
- **Should be empty:** `git diff cab7851 -- packages/kernels packages/runtime/src reference/tf_reference/gradient_descent.py`.
- **Changed in the reference:** `reference/tf_reference/statements.py` (the floor sentence and executed steps) and its fixture.
- **One browser at a time:** `pnpm --filter @tensorfoundry/web test:e2e --project=webkit`. CI now runs the three engines as parallel jobs.

## Where each finding was changed

| Finding | Code | Tests the author wrote |
| --- | --- | --- |
| R04-01, R04-02, R04-06 | `apps/web/src/lib/truth-model.ts` (`stepEvidence`, `floorCrossings`, `FLOOR_ZERO`), `explanation-engine.ts`, `attempt-machine.ts` (`isSubstantiveRun`) | `reference/tf_reference/statements.py`, `reference/tests/test_statements.py`, `apps/web/test/unit/truth.test.ts`, `explanation-engine.test.ts`, `lesson-state.test.ts` |
| R04-03, R04-08 | `apps/web/src/lib/lesson-state.ts` (v3: `mergeDocs`, `retain`, `restoreDoc`, `migrateV2`), `attempt-machine.ts` (`MERGE_LEDGER`, `digestOf`), `apps/web/src/lib/drawing.ts` | `lesson-state.test.ts` (model-based two-tab test included), `lesson-integrity.spec.ts` "two tabs never overwrite…" |
| R04-04 | `attempt-machine.ts` (`compareClaim`), `RecordPanel.tsx`, the claim list in `GradientDescentLessonLab.tsx` | `worker-replay.test.ts` (claims), `lesson-integrity.spec.ts` "a record with a false result…", "…another end or step count…" |
| R04-09 | `apps/web/src/lib/worker-replay.ts` | `worker-replay.test.ts`, `lesson-integrity.spec.ts` "saved runs are computed again in a worker…" |
| R04-07 | `TrajectoryPathChart.tsx`, `packages/ui/src/components/ChartFrame.tsx` | `lesson-integrity.spec.ts` "extreme values keep their sign and digits…", "the draft start names the exact start…" |
| R04-05, R04-12 | `packages/ui/src/styles/workspace.css` (landscape query), the `focusin` handler in `GradientDescentLessonLab.tsx` | `lesson-integrity.spec.ts` "sideways, after a full cycle every control is in view…" and the every-size target test |
| R04-10 | — | `apps/web/test/unit/oracles.test.ts`, `packages/runtime/test/record.test.ts` (depth), `lesson-integrity.spec.ts` 2c; `scripts/mutation/r04.mjs`, `reanchor.mjs` |
| R04-11 | `packages/ui/src/format/numbers.ts` (comment), `P04-HUMAN-VERIFICATION.md`, `P04-C03-REMEDIATION.md` | — |
| Design items | `lesson-saved.js` (`data-js`), `LessonLayout.astro` (`<noscript>` notice, the notice while saved work is restored) | Chromium e2e for no JavaScript and reload |

## What the author's evidence does not cover

- **No people or real devices.** No physical phone, no iPhone, no VoiceOver, no learner and no qualified Bangla or mathematics reader took part. WebKit in Playwright is not Safari on iOS.
- **Focus in Firefox and WebKit depends on a script.** Both ignore `scroll-padding` when Tab moves the focus, so the sideways layout relies on the `focusin` handler there. A screen reader moves its cursor by other means, which have not been tested.
- **Sideways keyboard checks are desktop-only.** The R04-05 test walks with Tab and Shift+Tab, uses the stage strip, and clicks with Playwright's trial clicks. Finger scrolling and real touch on a sideways phone are Gate 1.
- **Two tabs are tested in one browser context.** Tabs in two windows of different browser profiles share nothing and are out of scope. The `storage` event is not guaranteed to arrive in time for a tab in the background, which is why the merge also runs before Run, Step and Save.
- **Saved data can still be edited.** A learner can change `localStorage` by hand. Contradicting entries open nothing, but this is a consistency check, not tamper-proof assessment (as R04-08 said).
- **The bilingual oracle is limited.** `oracles.test.ts` (N30–N34) compares formulas and whether a clause asserts or denies five concepts. It reads the texts that the code produces, from `LABELS` and the run descriptions. It cannot judge wording, and the rules for denial are the author's.
- **Fonts differ by system.** The author measured on macOS, and on Linux through CI. Windows and Android were not tested.
- **Two quantities are estimated:** the ink box of a label in the R04-07 test (canvas `measureText`), and the clip tolerance of 1 px.

## Test and harness changes to examine critically

| Change | Why | What to check |
| --- | --- | --- |
| The forged-record e2e now allows the false value in `.tf-claim-list` | The page shows the record's value in the list of differences, as "record X, computed here Y" | That it appears nowhere else, before and after reload |
| R04-07 e2e: 1 px clip tolerance; overlap measured between ink boxes, not the boxes of the text elements | The boxes of the text elements overlap for adjacent labels that do not touch | Run it on `cab7851`: it should fail with overhangs of about 100 px. Run it on Linux too: the boxes of Bangla text were up to 2.4 px larger there than on macOS, which hid a fault until `ef46532` |
| The every-size target test requires 44 px below 1000 px, sideways included, and names `.tf-chart-choice button` | It had exempted the sideways layout | That nothing else is exempt |
| The v2 migration fixture (`lesson-state.test.ts`) was corrected | Its observed prediction did not match its attempt | That it is a document the C03 page could have written |
| `scripts/mutation/reanchor.mjs`: R8, H05, H13, H14, X2, N09, N25, N27, N28 and N29 apply the same fault at its new place | Their `find` text no longer exists after the remediation. Each has a reason | That each one is the same fault and not an easier one. Only the re-anchored form runs, and its result line says `[re-anchored: <reason>]` |
| `scripts/mutation/run.mjs` also runs `packages/runtime` unit tests | N42 is in `packages/runtime/src/record.ts` | — |
| CI: `browser` split into `browser-packages` and a matrix per engine; `scripts/gate.py` waits for the new job | R04 deferred item: CI time | That every test of the old job still runs |
| `pnpm self-test` unchanged | The seed-2 timeout of R04 was not reproduced ([remediation section 12](P04-C04-REMEDIATION.md#12-owner-items-deferred-from-p04-c03)) | Run it several times on your machine |

## Mutation runner

```sh
git worktree add --detach ../mut <SHA> && (cd ../mut && pnpm install --frozen-lockfile && uv sync --locked)
MUT_WT=$PWD/../mut TF_E2E_PORT=4190 MUT_SET=r04 node scripts/mutation/run.mjs          # the 44 R04 holdouts
MUT_WT=$PWD/../mut TF_E2E_PORT=4190 MUT_SET=known node scripts/mutation/run.mjs        # the 59 historical
MUT_WT=$PWD/../mut TF_E2E_PORT=4190 MUT_SET=extra node scripts/mutation/run.mjs        # control and D1-D4
MUT_WT=$PWD/../mut TF_E2E_PORT=4190 MUT_SET=all node scripts/mutation/run.mjs 'N28|N42'  # chosen cases
```

- **How a case runs:** each case is applied in the worktree. Every package is typechecked first. Then the reference script, the unit tests and the Chromium browser tests run until one fails. Then the change is reverted. Until `2640391` the typecheck ran after the unit tests and covered only the web app, so a case that does not compile could be counted as caught; see remediation section 9.
- **Labels:** `CAUGHT` names the first check that failed. `MISSED` means every check passed. `INVALID` means the text to mutate was not found, and `INVALID?` means that the mutation does not typecheck, or that a check failed without naming a failing test, such as a server that did not start: decide each such case yourself. The control, with nothing mutated, always runs first. It is labelled `MISSED` when everything passes, which is the expected result; otherwise the runner stops.
- **Parallel runs:** use one worktree and one port per process, at least 10 apart (each process uses three ports).
- **Earlier fault:** until `171220b` any failure counted as a catch, also a missing build; see remediation section 9. Check that every catch you rely on names a test that fails because of the fault.
- **`r04.mjs`:** must be identical to the R04 `frozen.json`, SHA-256 `f74b17b6bc2869aca79ea0cfba823c19a5da86f8d9d36595130b3c5bc70535ad`. The author compared every entry. Please write new holdouts of your own.

## Suggested reproductions

1. Every case of remediation section 1.1 on the new SHA, in three engines and both languages.
2. Your own oracle for the floor and step sentences, or `statements.py` read critically. Check that each truth condition is the literal meaning of its sentence in both languages, and that each offered alternative has its own condition.
3. Two tabs in every order: predict, run, explain, export and reload. Then a background tab that receives no `storage` event before it acts. Then more than 1,000 hypotheses.
4. Records: change each field alone (`end`, `steps`, `dataset`, each summary value), add or remove fields, reload between loading and Run, and use another kernel version.
5. Block the worker on reload, then release it. Check what is shown and what is kept.
6. 640 × 360, 667 × 375, 740 × 360, 844 × 390 and 932 × 430, in both languages, both themes and three engines. Use Tab, Shift+Tab, the stage strip, wheel scrolling and both chart choices.
7. Extreme values on all four surfaces, at the corners of the parameter ranges, with the saddle draft at (5, 0.001) and (5, −0.001).
8. The design rubric of R02 on [the gallery](P04-C04-REMEDIATION.md#10-design) and on the live pages, including the page without JavaScript and while saved work is restored.
