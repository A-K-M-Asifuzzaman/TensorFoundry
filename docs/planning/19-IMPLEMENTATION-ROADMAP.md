# 19. Implementation roadmap

## How to read this plan

Phases run in dependency order. Each ends with a pushed branch, a pull request into `dev`, an independent review, human approval and a record in `docs/phases/`. The **lead** builds and the **reviewer** reproduces the evidence. Agents never edit the same files at the same time.

No calendar dates are given. Agents can produce code faster than people can check lessons, translations and test items, and faster than a university can answer an ethics request. Those human steps set the pace.

```mermaid
flowchart LR
  P01 --> P02 & P03
  P02 & P03 --> P04 --> P05 --> P06 --> P07 --> P08
  P06 --> P09
  P06 & P09 --> P10 --> P11 --> P12 --> P13
  P05 & P07 & P09 --> P12
  P11 --> P13
  P08 ==>|full pilot only| P12
  P05 & P11 --> P14
  P07 & P08 --> P15
  P11 & P12 & P13 --> P16
  P07 & P10 & P11 & P12 & P13 & P16 --> P17 --> P18 --> P19
  P08 ==>|full pilot only| P17
  P14 -.->|optional| P17
  P15 -.->|optional| P17
```

| Arrow | Meaning |
| --- | --- |
| Thin | Always required |
| Thick, "full pilot only" | Required for all six tracks; skipped only if the owner approves the reduced pilot |
| Dotted, "optional" | The pilot can run without it |

The "Dependencies" line of each phase uses the same three groups, separated by semicolons. The [planning validator](../../scripts/validate_planning.py) fails if the diagram and the text differ, if a dependency is missing or circular, or if a phase that builds a pilot lesson does not come before P17 and P18.

## What each phase finishes

A lesson is finished only when its laboratory works and its text is reviewed. Each item has exactly one owner.

| Phase | Lessons | Laboratories | Exercises |
| --- | --- | --- | --- |
| P04 | L05 | PL-04 | - |
| P06 | L01 to L04, L06 to L14 | PL-01 to PL-03, PL-05 to PL-10, PL-18 | - |
| P07 | L15 to L28 | PL-11 to PL-17, PL-19 to PL-22 | - |
| P08 | L29 to L40 | PL-23 to PL-30 | - |
| P09 | - | - | EX-01 to EX-13 |
| P12 | - | - | EX-14 to EX-30 |

**Why P07 is required.** Four of the nine lessons in the [pilot core](15-STUDENT-PILOT.md) (L20, L21, L23 and L27) are built in P07. Without it there is nothing to test in P12 and no complete core for P18.

**Why P08 is not always required.** The core uses no lesson from P08. The reduced pilot in [document 02](02-PRODUCT-REQUIREMENTS.md) stops after P07 and leaves out Tracks 5 and 6. Choosing it is an owner decision, recorded in the phase record.

## Start these human tasks now

| Task | Needed by | Why it is early |
| --- | --- | --- |
| Ask the university who decides on ethics approval | P18 | Likely to be the slowest step |
| Name a subject reviewer and a Bangla reviewer | P05 | Nothing can be published without them |
| Choose a license | Before outside contributions | Contributors need to know the terms |
| Choose a public name and run trademark searches | P10 | The current name conflicts with a company |
| Get legal answers on data responsibility and hosting abroad | P11 | They affect architecture and consent |
| Protect `main` and `dev`, switch on private vulnerability reporting and Dependabot, decide on ADR-0001, 0002 and 0004 | P01 | Nothing stops a direct push today |
| Ask the likely cohort which devices they own | P04 | It decides the reference phone |

## Measure early

These small tests answer questions that could change the plan. Each has an owner phase and a result that would change something.

| Question | Phase | Changes the plan if |
| --- | --- | --- |
| How large is the framework alone? Do dynamic lesson addresses work in a static export? | P01 | Over 120 KB with gzip, or no: compare with Astro |
| How fast is PL-04 on the reference phone? | P04 | Over 10 s, or violates QR-02 (95th-percentile response >= 100 ms) or QR-03 (main-thread task > 50 ms): optimize or precompute and label |
| How fast are PL-06 (P06), PL-22 (P07) and PL-24 (P08) on the reference phone? | P06, P07, P08 | Over 10 s: precompute and label *(moved from P04 to each kernel's implementation phase by owner decision in P04-C01; original 10 s threshold preserved)* |
| How large is a Bangla font subset with correct conjuncts? Do screen readers read MathML in both languages? | P03 | Over the page budget, or no: other font, or a text alternative for each equation |
| Does Pyodide start, fit in memory and survive 20 runs on a phone? | Start of P09 | No: exercises on computers only |
| Do isolation headers break the instructors' sign-in? | P09, again in P11 | Yes: keep termination as the only stop |
| Is PostgreSQL text search good enough for Bangla? | Before P14 | No: compare another tokenizer before adding a service |

## Conditions from the audits

The [final P00 audit](../phases/P00-R02-FINAL-AUDIT.md), and later the [P01](../phases/P01-R01-INDEPENDENT-AUDIT.md), [P02](../phases/P02-R02-FINAL-INDEPENDENT-AUDIT.md) [P02-M01](../phases/P02-M01-R01-INDEPENDENT-AUDIT.md) and [P03](../phases/P03-FINAL-INDEPENDENT-ACCEPTANCE.md) audits, left these refinements. They are acceptance criteria of the phase named. Where one is stricter than documents 09, 12, 14 or 16, it applies.

| Phase | Condition |
| --- | --- |
| P01, at the latest P02 | The planning validator fails if P03, P05 or P10 no longer comes before P17, and if an identifier has an unexpected form, such as three digits, in any planning document or ADR |
| P02, at its end | The same laboratory slice is measured in Next.js and in Astro with React. The owner chooses before P03 starts ([audit P01-R01](../phases/P01-R01-INDEPENDENT-AUDIT.md#framework-decision-gate)). [Measured](../benchmarks/P02-FRAMEWORK-COMPARISON.md), and reproduced by the P02 audit. On 2026-12-16 the owner chose Astro with React. It was carried out in [P02-M01](#framework-migration) |
| P03, **first work, before any new page or component** | **M01-F01, gaps in the check of the built site.** `scripts/check_build.ts` refuses more than one file that matches the unused React runtime, an address of another site in single quotes, and `<meta http-equiv="refresh">` to another site. Each of the three gets a planted fault in `scripts/self_test.py` ([audit P02-M01-R01](../phases/P02-M01-R01-INDEPENDENT-AUDIT.md#findings)) |
| P03 and P04, before the first code block | **M01-F02, code under the security policy.** Syntax highlighting writes no inline style, because the policy refuses it. A code block is tested in three engines with the policy switched on. P04 switches the policy on for the site with its first laboratory. The policy is not weakened for highlighting |
| P04, **first commit, before any other work** | **"Run" stays locked while a prediction is being edited.** In `packages/ui/src/specimen/GradientDescentSpecimen.tsx`, selecting the learning rate that is already selected unlocks "Run" while the edit form is still open. A browser test is mandatory: it fails on `7a43b0e` and passes after the correction in three engines, and it also shows that "Run" is available after changing to another setting with a saved prediction ([P03 acceptance](../phases/P03-FINAL-INDEPENDENT-ACCEPTANCE.md)) |
| P04 | **PL-04, long run near the limit.** The narrow valley from (1.05, 1.05) with learning rate 0.039 over 500 steps gets a test of its own. It passes if the kernel and a float64 loop in Python agree bit for bit, or within a bound derived for this case. The general tolerance of the fixtures is not changed ([audit P02-R02](../phases/P02-R02-FINAL-INDEPENDENT-AUDIT.md#the-narrow-valley-over-500-steps)) |
| P04 | **Long-run chart downsampling (`>= 5,000` points).** Before displaying live runs of 5,000+ steps, `ChartFrame` thinning must preserve the minimum, maximum, and missing-value gaps of each bucket rather than taking every second point ([remediation P03-C02](../phases/P03-C02-REMEDIATION.md)) |
| P04 | A test shows that a failed jump to another step keeps the snapshots, not only the state |
| P04, at its end | **Bangla long-reading font budget (`<= 400,000 B`).** Measure actual cold-load font bytes on the first complete Bangla lesson route and keep them within 400,000 B (loading `Anek Bangla` + `Noto Serif Bengali` + `JetBrains Mono` + `Anek Latin` together currently totals 417,696 B, so P04 must plan subsetting or split loading) |
| P04, at its end | **Manual human screen-reader check (macOS VoiceOver) — DEFERRED FROM P03 BY OWNER DECISION (NOT PASSED).** A person executes [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) across English and Bangla workspaces/lessons and records real results. Mandatory before P04 acceptance and any public release |
| P04, at its end | **Production CSP HTTP response headers.** Serve the strict Content Security Policy as HTTP response headers at the hosting layer (not meta-tag only) with zero `'unsafe-inline'` and same-origin worker execution ([closure P03-C03](../phases/P03-C03-CLOSURE.md)) |
| P04, before any public deployment | **Specimen page publication restrictions.** Unfinished development specimen routes (`/en/design-system/`, `/bn/design-system/`, `/en/workspace/`, `/bn/workspace/`, currently marked `noindex, nofollow`) must be excluded from public production builds or explicitly approved by the owner ([closure P03-C03](../phases/P03-C03-CLOSURE.md)) |
| P04, at its end | **PL-04 is measured on a real phone** (`QR-02` 95th-percentile control-to-visual response `< 100 ms`; `QR-03` no main-thread task `> 50 ms`; `QR-04` JS `<= 300 KB` gzip; `10 s` ceiling). By owner decision in P04-C01, physical-phone timing for `PL-06`, `PL-22` and `PL-24` is moved to their respective implementation phases (`P06`, `P07`, `P08`) because those kernels do not yet exist in P04 ([remediation P04-C01](../phases/P04-C01-REMEDIATION.md)) |
| P06, P07, P08 (respective implementation phases) | **Physical-phone timing for PL-06 (P06), PL-22 (P07) and PL-24 (P08).** Moved from P04 by owner decision in P04-C01 with the original 10 s threshold preserved unchanged: if a kernel's heaviest computation exceeds 10 s on the reference phone, precompute and label it ([remediation P04-C01](../phases/P04-C01-REMEDIATION.md)) |
| P06, before its first laboratory | A person who did not build the runtime adds a kernel using only the [guide](../kernel-development.md), and the result is recorded. In P02 only an AI agent did this. The owner moved this condition here from P02 on 2026-12-16 ([decision](../phases/P02-ACCEPTANCE.md#acceptance-by-the-owner)) |
| Before any public release | A person uses a laboratory with a screen reader, and the result is recorded. Automated checks and AI agents do not replace this |
| P07 | **PL-16, outliers.** A score above 30 is not proof of separation. On x=[0,1,2,3,4,100], y=[0,0,1,0,1,1] a finite answer exists, although scores reach 106. Report "probably separated except for ties" only if Newton's method ends without its *coefficients* settling, by a singular matrix or after 50 steps. Do not use a small gradient as the sign of convergence: on separated data the gradient also goes to zero |
| P07 | **PL-22, fixture.** Fold accuracy is too coarse to find a wrong penalty: C = 1, 2 and 10 give the same five accuracies on seed 0. The fixture test also compares the F statistics within 1e-10, and the weights and probabilities of every fold within 1e-6. The text separates the standard error of a share, √(p(1−p)/M), from that of a mean over seeds |
| P09 | The runner page terminates the worker after any single message above a fixed size, 64 KB as the starting value, in addition to the limits for each second. The abuse tests include one very large message |
| P11 | Consent text says that an instructor can replace a recovery code. Each replacement is logged and shown to an administrator. A session that starts after a replacement cannot read earlier answers to secure tests |
| P16 | The rule of 5 new or changed learners applies to **each published group separately**, not to the cohort as a whole. A total is held back if it would reveal a smaller change by subtraction. The adversarial test includes four learners from one year and one from another finishing on the same day |

## Ideas kept for later

The first audit suggested these. They are recorded, not promised: addresses that open a laboratory with chosen settings (P04 or later, with the same validation as an import), a check in CI that the code shown beside a laboratory gives the same numbers as its kernel (P04), and a short structured form for diagnosing a failed run (P07). Asking for a prediction once for each hypothesis is now part of [document 07](07-LABORATORY-ENGINE.md#prediction-without-fatigue).

## Decision gates

| Gate | Question | If the answer is no |
| --- | --- | --- |
| After P04 | Does one lesson truly work, look right and stay in budget? | Fix the engine before making more laboratories |
| After P06 | Can reviewers keep up? | Switch to the reduced pilot in document 02, which skips P08 |
| After P10 | Do guests finish lessons? | Improve lessons before building accounts |
| After P14 | Does the mentor pass? | Run the pilot without it |
| After P17 | Are all pilot conditions met? | Do not recruit |

## Framework migration

P02-M01 is a separate phase between P02 and P03. **Status:** approved by the owner on 2026-12-16 and **accepted** on the same day ([record](../phases/P02-M01-ACCEPTANCE.md), [audit](../phases/P02-M01-R01-INDEPENDENT-AUDIT.md)). Claude built it and Gemini reviewed it. P03 may start, and its first work is the condition M01-F01 [above](#conditions-from-the-audits).

| Part | Content |
| --- | --- |
| Goal | Move only `apps/web` from Next.js to static Astro with React islands, in its own pull request |
| Decision | [ADR-0011](../adr/0011-astro-static-site.md) supersedes ADR-0001, which stays readable |
| Required correction, audit finding P02-F05 | The Astro build imports `cookie` from a folder above the repository if one exists there, and then fails. A test places a decoy package above the repository and builds there |
| Also adapted | The check of the exported files, the size baseline, and addresses that end with a slash |
| Not included | Lessons, design, laboratories, and any change of `packages/kernels` or `packages/runtime` |
| Evidence | The [comparison](../benchmarks/P02-FRAMEWORK-COMPARISON.md), its raw results and its scripts are archived in [benchmarks/p02-framework](../../benchmarks/p02-framework/README.md), outside the workspace, with the commit that repeats them |
| Done when | Every CI job and the self-test pass, and the page works the same in three browsers |

## Phases

### P01: Engineering foundation

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P00 accepted; ADR-0001, 0002 and 0004 accepted; branch rules of step 1 in document 21 active; license decision requested
- **Objective:** A repository where every later change is checked automatically.
- **Scope:** pnpm and uv workspaces, TypeScript and Python quality tools, unit test runners, generator tests in three browser engines, CI with a self-test of every gate, secret and dependency scans, static build of a plain status page, JavaScript size baseline.
- **Exclusions:** Laboratories, design system, API, database, deployment.
- **Expected artifacts:** Workspace, CI workflows, developer guide, P01 record.
- **Functional acceptance:** A clean clone installs, checks, tests and builds with the documented commands on macOS and Linux.
- **Numerical acceptance:** The generator gives the digests of document 09 in Python, Node.js, Chromium, Firefox and WebKit.
- **Security acceptance:** Actions pinned by commit; read-only default token; a synthetic secret, made at run time and never committed, is caught in history.
- **Performance acceptance:** CI time and page size recorded as baselines.
- **Documentation:** Setup guide, CHANGELOG, ADR changes.
- **Rollback strategy:** Revert the merge commit; nothing is deployed.
- **Definition of done:** A deliberately failing test, type error and lint error each block a pull request.

### P02: Numerical kernel and experiment runtime

**Status:** accepted on 2026-12-16, after the [final audit](../phases/P02-R02-FINAL-INDEPENDENT-AUDIT.md). Results are in the [P02 record](../phases/P02-ACCEPTANCE.md).

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P01
- **Objective:** One trusted way to run, step, replay and check an algorithm.
- **Scope:** Random generator, kernel contract, worker host, trace store, experiment record, fixture generator, cross-browser tests; one kernel (PL-04).
- **Exclusions:** Visual design; the other 29 kernels.
- **Expected artifacts:** Kernel package, schema, fixtures with scripts, tolerance report.
- **Functional acceptance:** Run, pause, step, seek, cancel, export and import work in a test page. The restore test in document 07 passes, and fails when generator state is removed.
- **Numerical acceptance:** PL-04 passes all references; replay is exact on one build and in tolerance across three engines.
- **Security acceptance:** Imported records are fuzz tested; a hung worker is terminated.
- **Performance acceptance:** No main-thread task over 50 ms; trace within 32 MB.
- **Documentation:** Guide to writing a kernel; ADR-0004 updated with browser evidence.
- **Rollback strategy:** Revert; record schema is versioned from the start.
- **Definition of done:** A second person can add a kernel using only the guide. **Not met as written, and moved to P06 by the owner:** no person has tried. An AI agent that did not write the runtime added a random kernel with its own Python reference, ran it in real workers in three browsers, and changed nothing in the core of the runtime. The owner accepted this as the technical demonstration for P02 and requires the trial by a person before P06 (see [the conditions](#conditions-from-the-audits)).

### P03: Design system and accessibility foundation

**Status:** **accepted** on 2026-12-16 ([record](../phases/P03-ACCEPTANCE.md), [final review](../phases/P03-FINAL-INDEPENDENT-ACCEPTANCE.md)). The manual VoiceOver test was not passed; it is deferred to P04. P04 has not started, and its first commit is [the condition above](#conditions-from-the-audits).

- **Primary agent:** Gemini. **Independent reviewer:** Claude.
- **Dependencies:** P01
- **Objective:** The visual language and components of document 13.
- **Scope:** Tokens, typography in both scripts, mathematics, components in all states, themes, keyboard behaviour.
- **Exclusions:** Lesson content, kernels, marketing pages.
- **Expected artifacts:** Component library, specimen page, font license record, accessibility report.
- **Functional acceptance:** Each component works in every listed state at four widths.
- **Numerical acceptance:** Number formatting and axis ticks match test values; undefined is never drawn as zero.
- **Security acceptance:** No third-party font or script requests.
- **Performance acceptance:** Fonts and base styles fit the page budget, measured for each script.
- **Documentation:** Usage notes with do and don't examples.
- **Rollback strategy:** Revert; tokens are versioned.
- **Definition of done:** Keyboard, contrast, zoom, automated accessibility, focus management, responsive layout, and Bangla rendering checks pass. **Manual human screen-reader check (VoiceOver) status: DEFERRED TO P04 (NOT PASSED)** by explicit owner decision on 2026-12-16; it does not block P03 technical acceptance after Claude's bounded P03-R03 audit and remains mandatory before P04 acceptance and public release ([P03-C02 record](../phases/P03-C02-REMEDIATION.md)).

### P04: Laboratory shell and first complete lesson

- **Primary agent:** Gemini. **Independent reviewer:** Claude.
- **Dependencies:** P02, P03
- **Objective:** Prove the whole learning cycle with gradient descent (L05, PL-04).
- **Scope:** Prediction gate, run bar, chart (with min/max/gap-preserving downsampling for 5,000+ steps), inspector, linked equation and code, export, authored hints, and manual human VoiceOver verification deferred from P03.
- **Exclusions:** Accounts, Python exercises, other lessons.
- **Expected artifacts:** One finished lesson, measured budgets (including Bangla long-reading cold-load font budget `<= 400,000 B`), completed human VoiceOver sign-off record, notes from 5 informal usability sessions.
- **Functional acceptance:** A guest completes predict to explain, at desktop size and at 360 px; manual human screen-reader check (VoiceOver) passes in English and Bangla.
- **Numerical acceptance:** Drawn marks and tables equal kernel state at 10 steps.
- **Security acceptance:** Content Security Policy in place; import limits enforced.
- **Performance acceptance:** QR-02 to QR-04 measured on the reference phone, with budgets confirmed or changed by ADR.
- **Documentation:** Guide to building a laboratory; screenshots in both themes.
- **Rollback strategy:** Revert; no stored user data.
- **Definition of done:** The owner agrees that this lesson is the quality standard for the rest.

### P05: Content pipeline and bilingual glossary

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P04
- **Objective:** Reviewed content that is validated like code.
- **Scope:** Lesson and item schemas, concept graph loader, glossary, review records, language switch, beginner and advanced modes; the text and items of L01 to L04 as first content (their laboratories follow in P06).
- **Exclusions:** Secure items, CMS.
- **Expected artifacts:** Schemas, authoring guide, four reviewed lesson texts, approved glossary starter.
- **Functional acceptance:** Invalid or unreviewed content cannot be published.
- **Numerical acceptance:** The graph has no cycles; worked numbers are recomputed by scripts.
- **Security acceptance:** Raw HTML and unsafe links in content are rejected.
- **Performance acceptance:** Unused languages are not downloaded.
- **Documentation:** Author and reviewer guides in plain language.
- **Rollback strategy:** Revert a lesson to its last reviewed version.
- **Definition of done:** A named subject reviewer and a named Bangla reviewer have completed the process once.

### P06: Mathematics, Python and data laboratories

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P05
- **Objective:** Deliver Mathematical Intuition Studio and Tracks 1 and 2.
- **Scope:** PL-01 to PL-03, PL-05 to PL-10, PL-18; L01 to L14.
- **Exclusions:** Python exercises.
- **Expected artifacts:** Ten more laboratories, lessons, fixtures, review records.
- **Functional acceptance:** Each laboratory completes the full cycle in both modes.
- **Numerical acceptance:** All document 09 checks for these laboratories pass in three engines.
- **Security acceptance:** No new network access or unsafe content.
- **Performance acceptance:** Each laboratory stays within the P04 budgets.
- **Documentation:** Method notes and sources for each laboratory.
- **Rollback strategy:** Each laboratory can be unpublished by one setting.
- **Definition of done:** All 14 lessons are subject-reviewed, and Bangla is approved for both tracks.

### P07: Classical AI, core ML and Model Failure Laboratory

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P06
- **Objective:** Deliver Tracks 3 and 4 and the six failure cases.
- **Scope:** PL-11 to PL-17, PL-19 to PL-22; L15 to L28; leakage, overfitting, underfitting, label noise, shift and poor evaluation.
- **Exclusions:** Uploaded datasets.
- **Expected artifacts:** Laboratories, failure cases, dataset records with licenses.
- **Functional acceptance:** A learner can diagnose each failure from evidence shown on the page.
- **Numerical acceptance:** Document 09 checks and both P07 conditions from the final P00 audit pass; the noise experiment gives near-chance accuracy when done correctly.
- **Security acceptance:** Bundled datasets contain no personal data.
- **Performance acceptance:** The slowest run finishes in 10 s on the reference phone, or is precomputed and labelled.
- **Documentation:** Data cards and failure case notes.
- **Rollback strategy:** Unpublish one laboratory or case.
- **Definition of done:** Two reviewers independently solve all six cases as intended.

### P08: Neural, vision and language laboratories

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P07
- **Objective:** Deliver Tracks 5 and 6 and the first LLM Internals Studio.
- **Scope:** PL-23 to PL-30; L29 to L40; a feasibility test of one small pretrained model.
- **Exclusions:** GPU training; claims about frontier models.
- **Expected artifacts:** Eight laboratories, feasibility report with download size and memory.
- **Functional acceptance:** Tokenization, attention, sampling and retrieval can be followed as one path.
- **Numerical acceptance:** Gradient checks and document 09 checks pass; hand-set attention is labelled as such.
- **Security acceptance:** Model files are checked by hash, and their licenses recorded.
- **Performance acceptance:** Pilot laboratories need no model download.
- **Documentation:** Model card if a model is adopted.
- **Rollback strategy:** The pretrained model sits behind a switch.
- **Definition of done:** 30 laboratories and 40 lessons are complete, or the reduced scope is approved.

### P09: Python Engineering Arena

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P06; may run beside P07 and P08
- **Objective:** Safe Python exercises in the browser.
- **Scope:** Phone test first (document 12), then the sandbox site, Pyodide worker, limits, editor, named checks, exercises EX-01 to EX-13 for the lessons finished by P06.
- **Exclusions:** Server execution, grading.
- **Expected artifacts:** Runner, exercises with private reference solutions, isolation report.
- **Functional acceptance:** Run, stop, reset and checks work; the lesson continues if Python fails.
- **Numerical acceptance:** Reference solutions pass, and common wrong solutions fail with the right message.
- **Security acceptance:** Every escape and abuse test in document 12 passes, including the single-message limit.
- **Performance acceptance:** Download, start-up time and memory measured on the reference phone.
- **Documentation:** Exercise author guide and threat notes.
- **Rollback strategy:** Switch off the Arena without affecting lessons.
- **Definition of done:** An independent reviewer fails to escape the sandbox in a planned session.

### P10: Guest public alpha

- **Primary agent:** Gemini. **Independent reviewer:** Claude.
- **Dependencies:** P06, P09; needs the owner's decisions on name, license and hosting
- **Objective:** Publish the reviewed laboratories to visitors without accounts.
- **Scope:** Lessons L01 to L14 with EX-01 to EX-13; later lessons join the live site one by one after review. Public pages, guest navigation, offline use, status and feedback links, deployment, full accessibility and browser audit.
- **Exclusions:** Accounts, analytics on individuals, mentor.
- **Expected artifacts:** Live site, audit reports, release notes.
- **Functional acceptance:** A first-time visitor completes a lesson from a shared link.
- **Numerical acceptance:** All published laboratories pass on the deployed build.
- **Security acceptance:** Headers, dependency and content checks pass on the live address.
- **Performance acceptance:** All page targets in document 17 are met.
- **Documentation:** Public limitations page and user help.
- **Rollback strategy:** Return to the previous static build.
- **Definition of done:** The owner approves publication after both audits.

### P11: API, identity and privacy

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P10; legal questions answered
- **Objective:** Save progress with as little personal data as possible.
- **Scope:** API, database, join codes, instructor sign-in, consent, sync, export, deletion, backup, tracing.
- **Exclusions:** Public accounts, mentor, dashboard analysis.
- **Expected artifacts:** Service, migrations, API contract, privacy notice, restore report.
- **Functional acceptance:** A learner joins, works offline, syncs, exports and deletes.
- **Numerical acceptance:** Stored attempts and summaries match the client exactly.
- **Security acceptance:** Every refused request listed in document 16 is refused; cross-cohort, deletion and code replacement tests pass.
- **Performance acceptance:** API targets met with 100 simulated learners.
- **Documentation:** Data register, runbook, incident contact.
- **Rollback strategy:** Guest mode is unaffected; migrations can be reversed.
- **Definition of done:** Restore and deletion are demonstrated to the owner.

### P12: Assessment engine and item bank

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P05, P07, P09, P11; full pilot only: P08
- **Objective:** 200 reviewed items, the remaining exercises and secure test delivery.
- **Scope:** Formative items, review items, exercises EX-14 to EX-30 (those for lessons in the approved scope), three parallel forms, timing, autosave, form rotation, accommodations.
- **Exclusions:** Proctoring, automated essay grading.
- **Expected artifacts:** Item bank, form blueprint, balance report.
- **Functional acceptance:** An interrupted test resumes without loss.
- **Numerical acceptance:** Answer keys recomputed or solved independently twice.
- **Security acceptance:** Secure items do not appear in the repository, bundle or early responses.
- **Performance acceptance:** 60 learners can submit within one minute without loss.
- **Documentation:** Item writing guide and test administration guide.
- **Rollback strategy:** Withdraw an item and rescore by version.
- **Definition of done:** All secure items are approved by two subject experts.

### P13: Mastery, recommendation and review

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P11, P12
- **Objective:** Explainable next steps for each learner.
- **Scope:** Diagnostic, rule-based states, background knowledge tracing, recommendation, fixed review intervals.
- **Exclusions:** Deep models, risk prediction.
- **Expected artifacts:** Service module, simulation report, explanation texts.
- **Functional acceptance:** Every suggestion shows its reason and can be ignored.
- **Numerical acceptance:** The tracing update matches the worked example in document 11; simulated learners recover known states within reported error.
- **Security acceptance:** No sensitive attribute enters the calculation.
- **Performance acceptance:** A suggestion returns within the API read target.
- **Documentation:** Plain-language explanation for learners.
- **Rollback strategy:** Fall back to the fixed track order.
- **Definition of done:** The reviewer can predict suggestions from the documented rules.

### P14: Grounded retrieval and AI mentor

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P05, P11; owner's approval of provider and budget
- **Objective:** An optional mentor that meets document 17.
- **Scope:** Passage index, retrieval tests, provider interface, reply checks, limits, consent, evaluation sets.
- **Exclusions:** Tools, web access, voice, autonomous actions.
- **Expected artifacts:** Mentor module, held-out results, cost report.
- **Functional acceptance:** Help refers to the learner's experiment and stays at the allowed hint level.
- **Numerical acceptance:** Values in replies match kernel state in all checked replies.
- **Security acceptance:** Adversarial set passes; provider receives no identity.
- **Performance acceptance:** Reply target met; hard budget stop demonstrated.
- **Documentation:** Mentor limits page and prompt change log.
- **Rollback strategy:** One switch returns to authored hints.
- **Definition of done:** All document 17 thresholds are met with human ratings; otherwise the mentor stays off.

### P15: Comparison Studio and Visual Pipeline Builder

- **Primary agent:** Gemini. **Independent reviewer:** Claude.
- **Dependencies:** P07, P08
- **Objective:** Controlled comparisons and inspectable pipelines.
- **Scope:** Compare 2 to 4 runs; typed blocks for a tabular ML and a retrieval pipeline; an agent loop simulation with no real tools.
- **Exclusions:** External data sources, code blocks, collaboration.
- **Expected artifacts:** Two studios, pipeline schema, three guided cases.
- **Functional acceptance:** Invalid connections are prevented and explained; every intermediate output can be opened.
- **Numerical acceptance:** A pipeline gives the same result as the same steps in Python.
- **Security acceptance:** Imported pipelines contain data only, never code.
- **Performance acceptance:** Usable with 20 blocks on a typical laptop.
- **Documentation:** Block reference and guided cases.
- **Rollback strategy:** Hide the studios; saved files keep their version.
- **Definition of done:** Learners find a planted leak by inspecting a pipeline.

### P16: Instructor Review Dashboard

- **Primary agent:** Gemini. **Independent reviewer:** Claude.
- **Dependencies:** P11, P12, P13
- **Objective:** The views in document 14.
- **Scope:** Cohorts, codes, concept and misconception views, test summaries, feedback, export.
- **Exclusions:** Grades, ranking, risk scores.
- **Expected artifacts:** Dashboard, data dictionary, instructor guide.
- **Functional acceptance:** An instructor finds the main misconception in under two minutes.
- **Numerical acceptance:** Every figure is recomputed from raw test data by a separate script.
- **Security acceptance:** Cross-cohort and formula injection tests pass, and the adversarial privacy test in document 14, with the rule applied to each published group, names nobody.
- **Performance acceptance:** Views load within target for 10 cohorts of 60.
- **Documentation:** Guide with correct reading of intervals.
- **Rollback strategy:** Disable views; exports stay available to the administrator.
- **Definition of done:** Two instructors complete the main tasks without help.

### P17: Hardening and pilot readiness

- **Primary agent:** Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P07, P10, P11, P12, P13, P16; full pilot only: P08; optional: P14, P15
- **Objective:** Evidence that the system is ready for real students.
- **Scope:** Load, recovery, security review, accessibility audit, rehearsal, support plan.
- **Exclusions:** New features.
- **Expected artifacts:** Readiness report, fixed findings, rehearsal notes.
- **Functional acceptance:** Five rehearsal users complete the whole pilot path.
- **Numerical acceptance:** The full suite is rerun on the release candidate.
- **Security acceptance:** Independent review leaves no open critical or high finding.
- **Performance acceptance:** 100 concurrent learners with no lost or duplicate writes.
- **Documentation:** Runbook, consent documents, incident plan.
- **Rollback strategy:** Release candidate and database restore both rehearsed.
- **Definition of done:** Every box in the document 15 checklist is ticked with evidence.

### P18: University pilot

- **Primary agent:** Owner and instructor, supported by Claude. **Independent reviewer:** Gemini.
- **Dependencies:** P17; written ethics decision on the chosen design; agreement with the university
- **Objective:** Learn whether students can use the product and how scores change.
- **Scope:** Recruitment, tests, activities, retention test, interviews, fixes for serious defects only.
- **Exclusions:** Feature changes during the study; claims beyond what the chosen design in document 15 allows.
- **Expected artifacts:** Pre-written analysis plan, aggregated report, issue list.
- **Functional acceptance:** Support requests answered within one working day.
- **Numerical acceptance:** Analysis code is reproduced by the second agent from the de-identified data.
- **Security acceptance:** No exposure; access log reviewed weekly.
- **Performance acceptance:** Service targets tracked through the pilot.
- **Documentation:** Protocol deviations and missing data reported.
- **Rollback strategy:** The stop rule and export path in document 15.
- **Definition of done:** The report is finished, including unfavourable results, and data handling follows the schedule.

### P19: Public release and portfolio

- **Primary agent:** Gemini. **Independent reviewer:** Claude.
- **Dependencies:** P18
- **Objective:** A stable release and an honest public account of the work.
- **Scope:** Fixes from the pilot, version 1.0, case study, benchmark report, demonstration video, engineering articles.
- **Exclusions:** Claims beyond the evidence; unapproved testimonials.
- **Expected artifacts:** Release, public reports, maintenance plan.
- **Functional acceptance:** The guest and cohort paths pass on the release build.
- **Numerical acceptance:** Published benchmarks can be reproduced from the repository.
- **Security acceptance:** Final scan of code, history and published data.
- **Performance acceptance:** Targets met on the public site.
- **Documentation:** Complete user, contributor and operator guides.
- **Rollback strategy:** The previous release stays available.
- **Definition of done:** A person outside the project reproduces one benchmark from the public instructions.

## Portfolio plan

| Item | First available | Rule |
| --- | --- | --- |
| Public repository with ADRs and phase records | Now | Shows plans as plans |
| Architecture documentation | P02 onward | Matches the code |
| Live guest laboratories | P10 | Reviewed laboratories only |
| Engineering articles | After P02, P04, P09 and P14 | Include what failed |
| Benchmark report | P10, updated at P17 | Commands, devices and raw results included |
| Technical case study | P19 | States the owner's role and the use of AI agents |
| Demonstration video | P19 | Real product, no staged results |
| Student feedback | After P18 | Only with written permission |

Three article subjects already have evidence in document 09: one random generator that gives identical integers in two languages, the XOR network that gets stuck from 5 of 20 starts, and the model that scores 93% on random labels.

## Main risks

| Risk | Likelihood | Effect | Response |
| --- | --- | --- | --- |
| Content review is slower than development | High | Unreviewed or missing lessons | Reduce the number of lessons; never skip review |
| Ethics or legal answers arrive late | High | Pilot delayed | Ask now; guest release does not depend on them |
| Scope grows through the flagship products | High | Nothing is finished | Gates above; P14 and P15 are optional for the pilot |
| A wrong visualization teaches a false idea | Medium | Harm to learners and trust | Reference tests, mark-to-state tests, second reviewer |
| Phones cannot run Python or heavy laboratories | Medium | Exclusion | Measure in P04 and P09; no lesson depends on Python |
| Name conflict | High | Forced rename | Decide before P10 |
| Agents agree with each other's mistakes | Medium | Weak review | Reviewer reproduces evidence; a person approves |
| Mentor fails evaluation | Medium | Feature missing | The product is complete without it |
