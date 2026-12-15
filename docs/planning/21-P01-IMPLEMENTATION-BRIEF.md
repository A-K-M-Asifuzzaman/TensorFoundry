# 21. P01 implementation brief: engineering foundation

**Status:** built; waits for the independent audit and the owner's approval. Results are in the [P01 acceptance record](../phases/P01-ACCEPTANCE.md). This brief is kept as it was approved, except for this line and the settings table. **Lead:** Claude. **Reviewer:** Gemini. **Branch:** `feature/p01-engineering-foundation`, from the `dev` commit that contains accepted P00.

## Goal

A contributor can clone the repository, run one command for each task, and trust CI to stop a bad change.

## Build exactly this

```text
apps/web/            Next.js, TypeScript strict, static export, one plain page
packages/kernels/    Random generator (xoshiro128**) and its tests, nothing else
reference/           Python project with the same generator and its tests
.github/workflows/   ci.yml
package.json, pnpm-workspace.yaml, lockfiles, tool configuration
.node-version, .python-version    exact runtime versions
scripts/             existing planning checks, plus the CI self-test and the size report
docs/development.md
```

The page shows the working title, the sentence "In development. No laboratories are available yet." and a link to the repository. It needs no design work.

## Commands

| Command | Does |
| --- | --- |
| `pnpm install --frozen-lockfile` and `uv sync --locked` | Install exact versions |
| `pnpm check` | Format, lint and type check for TypeScript and Python |
| `pnpm test` | All unit tests in both languages |
| `pnpm test:e2e` | Browser test with an accessibility scan |
| `pnpm build` | Static production build |

## Versions

Every runtime and tool has one pinned version in one file. CI reads the same files, so a laptop and CI cannot drift apart.

| Item | Pinned in | Rule for choosing |
| --- | --- | --- |
| Node.js | `.node-version`, and `engines` with `engine-strict` | The active long-term support line |
| pnpm | `packageManager` in `package.json`, with its hash | Current stable |
| Python | `.python-version` and `requires-python` | The line used by the chosen Pyodide release, if NumPy, SciPy and scikit-learn publish builds for it |
| uv | `required-version` in `pyproject.toml` | Current stable |
| JavaScript and Python packages | `pnpm-lock.yaml`, `uv.lock` | Exact versions; installs fail if the lockfile is out of date |
| Browsers | The Playwright version | Follows Playwright |
| GitHub Actions | Full commit SHA with the version in a comment | Official actions first |
| Downloaded programs, such as gitleaks | Version and SHA-256 in the workflow | Checked before running |

On 2026-12-15 the current releases were Node.js 26.15.0 (long-term support), Python 3.14.11 and 3.15.3, pnpm 12.29.0, uv 0.13.15, gitleaks 8.30.1 and Vitest 5.1. They are listed to show that the rule can be met. **P01 checks again and records what it used.**

## Tools

| Need | Proposed tool | Reason |
| --- | --- | --- |
| TypeScript format and lint | One tool that does both, such as Biome, or ESLint with Prettier if Next.js rules require it | Fewer parts |
| Python format, lint, types | Ruff and one type checker | Fast, common |
| Unit tests | Vitest and pytest | Fit each language |
| Kernel tests in real browsers | [Vitest Browser Mode](https://vitest.dev/guide/browser/) with the Playwright provider | Runs a module in Chromium, Firefox and WebKit without adding a page to the site |
| Page tests | Playwright with axe | Three engines |
| Secrets | gitleaks, run as a checked binary | Scans history. Its README says the author is moving to a successor, so P01 checks which one is maintained |
| Dependencies | `pnpm audit`, `pip-audit` through uv, and GitHub Dependabot alerts once the owner enables them | Two sources |
| Static analysis | CodeQL for TypeScript and Python | Free for public repositories |

If Browser Mode cannot run one of the engines, the fallback is a test-only page in `packages/kernels/test/`, served by Playwright. **No test page may be part of the production build.**

## CI requirements

| Job | Must prove |
| --- | --- |
| `check` | Format, lint, types; lockfiles unchanged after a frozen install; the planning checks in `scripts/` pass |
| `unit` | Tests in both languages; generator digests equal document 09 |
| `browser` | The same digests in Chromium, Firefox and WebKit; the page test with axe |
| `build` | Static export succeeds; `out/` holds only the expected routes and no test file; size report |
| `secrets` | gitleaks over the whole history |
| `dependencies` | No known high or critical vulnerability |
| `codeql` | No new high or critical alert |
| `self-test` | Every gate above can fail (see below) |
| `gate` | Runs always, needs all the others, and fails unless each one **succeeded** |

- Runs on pull requests and on pushes to `dev` and `main`. Never `pull_request_target`.
- **No path filters.** A workflow skipped by a filter [leaves its required check pending and blocks the merge](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks). A job skipped by its own condition counts as passed. The `gate` job closes that gap, and it is the only check that branch protection needs to name.
- `actions/checkout` fetches one commit by default. The `secrets` job sets `fetch-depth: 0`; otherwise it would scan a single commit and report success. All jobs set `persist-credentials: false`.
- Default token permission is `contents: read`. Only `codeql` may add `security-events: write`.
- gitleaks extends the default rules (`useDefault = true`). Exceptions name one path and one reason, and never a whole folder of code.
- No deployment, no repository secrets, no paid service.
- README badges appear only after the workflow has run on `main`.

### Proving that the gates work

The `self-test` job copies the repository to a temporary folder, adds one fault, runs the real command and requires it to fail:

| Fault | Command that must fail |
| --- | --- |
| A failing TypeScript test; a failing Python test | `pnpm test` |
| A type error; a lint error; a format error | `pnpm check` |
| One changed generator constant | `pnpm test` and the browser test |
| An edited `package.json` without its lockfile | Frozen install |
| A test page in the production build | Output check |
| A synthetic token, committed and then deleted in a later commit | gitleaks over history |
| The same token scanned with a history of one commit | gitleaks must **pass**, which shows why full history is needed |
| A package with a known vulnerability | Dependency audit |

The token is assembled at run time in a throwaway repository inside the runner. **It is never committed to this repository**, not even on a branch that will be deleted, because GitHub keeps the commits of every pull request.

This proves that the checks fail when they should. It does not prove that a failed check stops a merge. Only branch protection does that, and it is tested once with a real pull request that has a failing test and is closed without merging.

## JavaScript size baseline

`scripts` reports, for the first load of the page: every script the HTML requests, including preloads, in bytes after gzip and after Brotli. The figure is stored as a baseline and is compared with QR-04 (300 KB for a laboratory page).

The plain page has no laboratory, so its size is the cost of the framework alone. **If it is above 120 KB with gzip, P01 writes a short comparison with Astro** before P04 builds on it, as ADR-0001 provides. The 120 KB is a planning limit: it leaves 180 KB for the shell, the kernel, charts and mathematics.

P01 also tries one dynamic lesson address with static export on a throwaway branch and records whether it works. The result goes into the phase record; the code is not merged.

## Random generator requirement

Implement splitmix32 seeding and xoshiro128** in both languages, with `u32()` and `uniform()`.

| Seed | First five values |
| --- | --- |
| 42 | 660444221, 3652823732, 77672526, 910233633, 2297337756 |
| 0 | 1789933344, 44971166, 2521387044, 3848737593, 1138324114 |

Then take 10,000 values for seeds 0, 1, 42, 123456789 and 4294967295, write them as big-endian unsigned 32-bit integers, and compare the SHA-256 digests with [document 09](09-PILOT-LAB-SPECIFICATIONS.md#random-generator-test-vectors). In JavaScript, use `DataView.setUint32(offset, value, false)`. Hashing the memory of a `Uint32Array` directly would give the machine's own byte order, which is usually little-endian, and a different digest.

The digests must match in Python, Node.js, Chromium, Firefox and WebKit. P00-C01 has shown this for Python and Node.js only.

## Do not build

Design tokens, laboratories, worker protocol, API, database, authentication, mentor, analytics, containers, a monorepo build system beyond pnpm, or empty folders for later phases.

## Acceptance

- [ ] Fresh clone works with the documented commands on macOS and in CI on Linux
- [ ] Generator digests match in Python, Node.js and three browser engines
- [ ] The `self-test` job passes, with every fault in its table
- [ ] A real pull request with a failing test could not be merged; its link is in the phase record
- [ ] `gate` is a required check on `dev` and `main`
- [ ] The secret scan covers every commit; the count it reports equals `git rev-list --count --all` in the same checkout, or the difference is explained
- [ ] `out/` contains no test route or test file
- [ ] No moderate or higher accessibility violation on the page
- [ ] Baselines recorded: CI duration, first-load JavaScript with gzip and Brotli, dependency count; Astro comparison written if the limit is passed
- [ ] Every direct dependency has one line of justification
- [ ] No open high or critical dependency alert, or an explained exception
- [ ] Phase record in `docs/phases/`, CHANGELOG updated
- [ ] Gemini review complete and owner approval recorded

## Owner actions

Only the owner can change repository settings. Settings were read on 2026-12-15, the last time just before P00 was closed. The [acceptance record](../phases/P00-ACCEPTANCE.md#repository-settings) holds the latest reading:

| Setting | Now | Wanted | When |
| --- | --- | --- | --- |
| Rules for `main` and `dev` | Steps 1 and 2 active | Step 3 below, when it applies | Later |
| Private vulnerability reporting | On | On | Done |
| Dependabot alerts and security updates | On | On | Done |
| Secret scanning and push protection | On | Keep on | - |
| Secret scanning for non-provider patterns, and validity checks | Off | On, if the account offers them | Before P10 |
| Required check `gate` | On since 2026-12-15 | Step 2 below | Done |
| Delete branches after merge | Off | Owner's choice | - |
| ADR-0001, 0002 and 0004 | Accepted by the owner on 2026-12-15 | Done | - |

### Branch protection

A required check can be chosen only after it [has completed in the repository within the past seven days](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks), and [authors cannot approve their own pull requests](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews). This repository has one maintainer, and agents open pull requests from that maintainer's account. Asking for one approval today would therefore block every merge. The rules are added in steps.

| Step | Rule set on `main` and `dev` | Effect |
| --- | --- | --- |
| **1. Before P01** | Pull request required, 0 approvals; conversations resolved; force pushes blocked; deletions blocked; no one on the bypass list | Nobody can push directly. The owner can still merge. Owner approval is recorded in the phase record, because GitHub cannot enforce it yet |
| **2. During P01** | Add the required check `gate`, from GitHub Actions, with the branch up to date | A failing check blocks the merge |
| **3. When a second person has write access, or agents use their own account** | 1 approval; approval dismissed after new commits; last pusher cannot approve | Independent review becomes a rule instead of a habit |

After step 1, confirm: a direct push to `dev` is refused, a force push is refused, and a pull request can still be merged. If step 2 blocks everything by mistake, the owner removes that one rule, not the rule set.

### What accepting the three ADRs means

| ADR | Reason to accept | What would reopen it |
| --- | --- | --- |
| 0001 Static Next.js | Guests need no server; one codebase; cheap to reverse while only one page exists | The size baseline above, or a static export limit |
| 0002 TypeScript kernels | Learners must see each step in float64; all 30 pilot algorithms are small | A kernel that misses its time budget on the reference phone |
| 0004 Deterministic experiments | Two languages agree on 50,000 values; snapshots now include generator state | A browser engine that gives other integers in P01 |

The owner accepted all three on 2026-12-15. The last column still applies: if one of those things happens, a new ADR is needed. An agent must not change a status without the owner's written decision.

## Rollback

Revert the merge commit on `dev`. P01 creates no data and no deployment.
