# P01 acceptance record

**Phase:** engineering foundation. **Date:** 2026-12-15. **Author:** Claude (Opus 5.5). **Reviewer:** Gemini, [audit P01-R01](P01-R01-INDEPENDENT-AUDIT.md). **Approver:** repository owner. **Brief:** [document 21](../planning/21-P01-IMPLEMENTATION-BRIEF.md).

**State: accepted on 2026-12-15.** The independent audit of commit `3a3fd96` gave ACCEPT with no blocking finding, and the owner approved P01 and its merge into `dev`. Two major findings must be corrected at the start of P02. The owner keeps Next.js provisionally; the [final choice](P01-R01-INDEPENDENT-AUDIT.md#framework-decision-gate) is made at the end of P02, before P03.

The text below is the author's record as it was audited. Only the header, this section, the last row of the next table, and the section "Still open" were changed afterwards.

The evidence was produced on commit `dbe8384`. Later commits on the branch change documents only; their CI result is in [pull request #2](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/2).

## Acceptance list

| Criterion | Result | Evidence |
| --- | --- | --- |
| Fresh clone works with the documented commands | Met | macOS 27.2 on an M3 Pro, all seven commands exit 0; Linux in CI. The macOS run used warm package caches |
| Generator digests match in Python, Node.js and three engines | Met | [Below](#random-generator) |
| `self-test` passes with every fault in the brief | Met | 28 faults, 0 problems, 49 s in CI |
| A pull request with a failing test cannot be merged | Met | [#3](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/3). The roadmap also asks for a type error and a lint error: [#4](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/4). [Details](#enforcement) |
| `gate` is required on `dev` and `main` | Met | Rule set 29597405, read back |
| The secret scan covers every commit | Met | 37 commits in the checkout, 37 scanned, no leaks |
| No test route or test file in `out/` | Met | 18 files, all on a fixed list |
| No moderate or higher accessibility violation | Met | axe 4.14.1: 0 violations of any level, 26 rules passed, 0 undecided, in each engine |
| Baselines recorded; Astro comparison if over 120 KB | Met | [Below](#framework-size-and-astro). The limit was passed |
| One line of justification for each direct dependency | Met | [Below](#versions-and-dependencies) |
| No open high or critical dependency alert | Met | `pnpm audit` and `uv audit`: none of any level. [One limit](#known-limitations) |
| Phase record and CHANGELOG | Met | This file |
| Gemini review and owner approval | Met | [P01-R01](P01-R01-INDEPENDENT-AUDIT.md): ACCEPT; owner's approval of 2026-12-15 |

## Random generator

xoshiro128\*\* seeded by splitmix32, 10,000 values for each of the seeds 0, 1, 42, 123456789 and 4294967295, written as big-endian 32-bit integers. The SHA-256 digests equal [document 09](../planning/09-PILOT-LAB-SPECIFICATIONS.md#random-generator-test-vectors) in every environment.

| Environment | Version | Tests |
| --- | --- | --- |
| Python | 3.14.11 | 21 passed |
| Node.js | 26.15.0 | 20 passed |
| Chromium | 160.0.8195.19 | 20 passed |
| Firefox | 162.0 | 20 passed |
| WebKit | 27.2 | 20 passed |

The browser tests ran in the engines themselves, not in Node.js. Both languages also pass the first five published values, exact division by 2^32, the extreme values 0 and 2^32 - 1, and refusal of seeds that are negative, too large, fractional, NaN, text or missing. The Python core also gives the ten outputs that the [rand_xoshiro](https://github.com/rust-random/rngs/blob/master/rand_xoshiro/src/xoshiro128starstar.rs) project published from the authors' C code. That is a source this project did not write.

## Framework size and Astro

JavaScript that the browser loads for the first page, from the production build:

| Page | Files | Raw | gzip | Brotli |
| --- | --- | --- | --- | --- |
| Next.js, status page (**baseline**) | 5 | 459,299 | **136,767** | 116,329 |
| Astro 7.5.1, the same page | 0 | 0 | 0 | 0 |
| Next.js, page with one React control that calls the generator | 6 | 460,306 | 137,375 | 116,843 |
| Astro with React, the same page and control | 3 | 221,591 | 69,337 | 60,080 |

Browsers without module support load 39,520 bytes more in Next.js. Astro adds about 5 KB of inline script, before compression, to the page with the control. The Astro pages were built in a temporary folder and are not in this repository.

The baseline is above the planning limit of 120 KB, so [ADR-0001](../adr/0001-local-first-static-web.md) asks for this comparison. It is below the 300 KB budget (QR-04) and leaves 163 KB for the shell, the kernel, charts and mathematics; the plan assumed 180 KB.

| | Next.js | Astro with React |
| --- | --- | --- |
| Laboratory page | 137 KB before any laboratory code | 69 KB, half |
| Reading page | 137 KB | None |
| At 1 Mbit/s, the difference | - | About 0.5 s less on a laboratory page, 1.1 s on a reading page |
| Instructor dashboard | Same model as the lessons | A React application inside one island, or a second model |
| Cost to change | None | Small now: one page. It grows with every phase from P03 |

**Recommendation: keep Next.js, and decide again with the measurement in P04.** The budget still holds, and the dashboard, navigation and two languages have not been tried in Astro. The argument for Astro is real: on slow connections, half the JavaScript matters, and no later moment will be as cheap. If the owner prefers Astro, it needs an ADR that supersedes ADR-0001, before P03 starts.

## Dynamic lesson addresses

Tried on a throwaway branch that was never pushed. `app/lessons/[id]/page.tsx` with `generateStaticParams` exports one HTML file for each lesson, and an unknown lesson gives 404. Without that function the build stops with a clear error. So the identifiers must be known at build time, which fits content stored as files.

One finding for P04: by default the export writes `lessons/one.html` beside a folder `lessons/one/`. On a plain file server, `/lessons/one` then leads to the folder and not to the page. With `trailingSlash: true` the file is `lessons/one/index.html` and works on any host. The output check refused the new files, as it should.

## Enforcement

`gate` was added to the rule set after its first success, as the owner had authorized: from GitHub Actions, with the branch up to date. No other rule changed, and nobody can bypass the set.

| Pull request | Content | `gate` | GitHub's merge state |
| --- | --- | --- | --- |
| #2 | P01 | success | `CLEAN` |
| #3 | The same and a failing unit test | failure | `BLOCKED` |
| #4, first commit | The same and a type error | failure | `BLOCKED` |
| #4, second commit | The same and a lint error | failure | `BLOCKED` |

All three blocked states were free of conflicts, so the failed check is what differs. #3 and #4 were closed without merging and their branches deleted. **No merge was attempted:** if the rule had not worked, the attempt would have put unaudited code into `dev`.

## Checks

| Check | Local | CI, [run 49586899150](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/49586899150) |
| --- | --- | --- |
| `pnpm check` | exit 0; 45 planning checks, 39 of 39 deliberate errors rejected | success, 40 s |
| `pnpm test` | 20 and 21 passed | success, 32 s |
| `pnpm test:e2e` | 60 generator tests and 12 page tests passed | success, 2 min 19 s |
| `pnpm build` | 18 files, 0 problems; 3.6 s the first time, 1.1 s after | success, 36 s |
| `secrets` | 37 commits, no leaks | success, 11 s |
| `pnpm check:deps` | none known | success, 28 s |
| `codeql` | Not run locally | success, 1 min 32 s; 0 findings in three languages |
| `pnpm self-test` | 0 problems | success, 2 min 26 s |
| `gate` | - | success, 6 s |

The whole run took **2 min 39 s**. Two checks are skipped by default, locally and in CI: `test_document_09_matches_script` and `test_second_methods` need NumPy, SciPy and scikit-learn. They were run by hand with `--full` after the scripts changed, and all 7 tests passed.

The first two CI runs failed, and `gate` failed with them. The causes were a missing checksum for uv, two CodeQL findings, and a message that Biome words differently on GitHub. CodeQL objected to two regular expressions that resemble HTML filters. Neither handles untrusted input; both were rewritten, and no rule was turned off.

The self-test plants: a failing test, type error, lint error and format error in each language; an invalid planning document; a changed generator constant in TypeScript, in Node.js and in the browsers, and in Python; both lockfiles out of date; a test page and a test file in the site; an accessibility violation; a vulnerable package in each language; a secret added and then deleted; a secret inside a merge commit; CodeQL results that are missing or high; and five bad inputs to `gate`. Each must fail with the expected message. The same secret scanned with one commit of history passes, which shows why the job fetches everything.

## Versions and dependencies

The newest release older than three days was used for packages. No preview release is used.

| Tool | Version | Why this one |
| --- | --- | --- |
| Node.js | 26.15.0 | Active long-term support line |
| pnpm | 12.29.0 | Current stable; pinned with its hash |
| Python | 3.14.11 | The line of Pyodide 314.0.8, which learners will run. 3.15 is newer, but Pyodide does not use it yet |
| uv | 0.13.15 | Current stable |
| gitleaks | 8.30.1 | Receives security fixes only; its author now works on a successor, Betterleaks. Enough for now; review the choice before P10 |

| Direct dependency | Version | Needed for |
| --- | --- | --- |
| `next` | 16.5.1 | Static site (ADR-0001) |
| `react`, `react-dom` | 19.3.1 | Required by Next.js |
| `typescript` | 7.0.2 | Types (ADR-0002) |
| `@types/node`, `@types/react`, `@types/react-dom` | 26.6.12, 19.3.3, 19.3.0 | Types of the platform and React |
| `@biomejs/biome` | 2.6.11 | Format and lint in one tool, instead of ESLint with Prettier |
| `vitest` | 5.1.2 | Unit tests |
| `@vitest/browser-playwright`, `playwright` | 5.1.2, 1.66.0 | The same tests in real engines, with no test page in the site |
| `@playwright/test` | 1.66.0 | Page tests |
| `@axe-core/playwright` | 4.14.1 | Accessibility rules |
| `ruff` | 0.17.7 | Python format and lint |
| `mypy` | 2.4.1 | Python types |
| `pytest` | 9.2.0 | Python tests |

13 direct JavaScript packages and 3 for Python. With indirect ones and the builds for other platforms, the lockfiles list 200 and 13. Only Next.js and React reach the visitor's browser.

## Differences from the brief

| Change | Reason |
| --- | --- |
| `uv audit` instead of `pip-audit` | Built into the pinned uv, so no second tool. uv calls it experimental; the self-test proves that it finds a vulnerable package |
| The validator's scope check admits the P01 folders | It refused all code before. It now has a list for the phase, and its test plants `services/api/main.py` |
| The planning scripts were reformatted, typed and given small corrections | They are now checked like all other code. Before the new checks were added, their output was compared and was identical |
| Ruff rules S603 and S607 are off | They flag every call of another program. Commands here are fixed lists, and the rule against shells stays on |
| Biome and Ruff skip Markdown | They would rewrite the audited documents and the reference code printed in them |

## Known limitations

- **A person has not checked the page with a screen reader.** axe finds only part of the problems. This is needed before a release.
- WebKit from Playwright is not Safari on a phone, and no real phone was used. The reference phone is chosen before P04.
- Dependabot reads the default branch, `main`, which has no packages until the first release. Until then, "no alerts" from Dependabot means little; the CI job is the real check.
- Node.js and the browsers are fetched by their official installers at fixed versions, without a checksum of our own.
- The site has no icon, so browsers log one 404 for `/favicon.ico`.
- The size report counts scripts named in the HTML. Scripts loaded later by other scripts would be missed; today there are none.

## Still open

| Item | Who | Before |
| --- | --- | --- |
| Corrections P01-F01 and P01-F02 | Claude | First commits of P02 |
| Corrections P01-F03 to P01-F05 | Claude | End of P02 |
| Next.js or Astro | Owner, with the P02 measurement | P03 |
| License and public name | Owner | P10 |

## For the auditor

Review pull request #2 against [document 21](../planning/21-P01-IMPLEMENTATION-BRIEF.md). Reproduce; do not rely on this page. Do not change code, and do not merge.

1. Clone the branch to a new folder, install the pinned tools, and run every command in the [development guide](../development.md). Compare the counts and sizes with the tables above.
2. Write the generator again from [document 09](../planning/09-PILOT-LAB-SPECIFICATIONS.md#random-generator-test-vectors), without looking at `packages/kernels` or `reference`. Compare the digests for two seeds that are **not** in the table as well.
3. Plant faults of your own choice, not those in `scripts/self_test.py`. Suggestions: an unused variable, a `.only` in a page test, a route handler, an image in `apps/web/public`, a job removed from `needs`, a secret in a file name that looks harmless.
4. Read `.github/`. Check each commit SHA against its tag, the permissions, and that no job can be skipped without failing `gate`.
5. Read the rule set through the API (`/repos/A-K-M-Asifuzzaman/TensorFoundry/rules/branches/dev`) and the states of #3 and #4.
6. Challenge the Astro recommendation. Build both pages if you doubt the sizes.
7. Give each finding a severity, the evidence and the exact location. End with ACCEPT, ACCEPT WITH CONDITIONS or REJECT.

## Rollback

Revert the merge commit on `dev`. Nothing is deployed and no data exists. The rule set would then wait for a `gate` that no longer runs, so remove that one rule first.
