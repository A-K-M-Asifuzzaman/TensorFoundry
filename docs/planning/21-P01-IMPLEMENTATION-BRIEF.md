# 21. P01 implementation brief: engineering foundation

**Status:** ready to start only after P00 is reviewed and the owner approves it. **Lead:** Claude. **Reviewer:** Gemini. **Branch:** `feature/p01-engineering-foundation`, from the `dev` commit that contains accepted P00.

## Goal

A contributor can clone the repository, run one command for each task, and trust CI to stop a bad change.

## Build exactly this

```text
apps/web/            Next.js, TypeScript strict, static export, one plain page
packages/kernels/    Random generator (xoshiro128**) and its tests, nothing else
reference/           Python project with the same generator and its tests
.github/workflows/   ci.yml
package.json, pnpm-workspace.yaml, lockfiles, tool configuration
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

## Tools

| Need | Proposed tool | Reason |
| --- | --- | --- |
| TypeScript format and lint | One tool that does both, such as Biome, or ESLint with Prettier if Next.js rules require it | Fewer parts |
| Python format, lint, types | Ruff and one type checker | Fast, common |
| Unit tests | Vitest and pytest | Fit each language |
| Browser tests | Playwright with axe | Three engines |
| Secrets | gitleaks | Scans history |
| Dependencies | GitHub Dependabot alerts, plus an audit step in CI | Already on the platform |
| Static analysis | CodeQL | Free for public repositories |

Choose current stable versions at the start of P01 and record them. Do not copy version numbers from this document or from memory.

## CI requirements

- Runs on pull requests and on pushes to `dev` and `main`.
- Jobs: check, unit, end-to-end in Chromium, Firefox and WebKit, build, secrets, dependencies.
- Default token permission is `contents: read`. Third-party actions are pinned to a full commit SHA.
- No deployment, no repository secrets, no paid service.
- README badges appear only after the workflow has run on `main`.

## Random generator requirement

Implement splitmix32 seeding and xoshiro128** in both languages, with `u32()` and `uniform()`.

| Seed | First five values |
| --- | --- |
| 42 | 660444221, 3652823732, 77672526, 910233633, 2297337756 |
| 0 | 1789933344, 44971166, 2521387044, 3848737593, 1138324114 |

Extend the test to 10,000 values for 5 seeds by comparing a hash of the sequence in both languages.

## Do not build

Design tokens, laboratories, worker protocol, API, database, authentication, mentor, analytics, containers, a monorepo build system beyond pnpm, or empty folders for later phases.

## Acceptance

- [ ] Fresh clone works with the documented commands on macOS and in CI on Linux
- [ ] Generator tests pass in both languages and in three browser engines
- [ ] Branches with a failing test, a type error, a lint error and a fake secret are each blocked; links to the failed runs are in the pull request
- [ ] No moderate or higher accessibility violation on the page
- [ ] Baselines recorded: CI duration, page JavaScript size, dependency count
- [ ] Every direct dependency has one line of justification
- [ ] No open high or critical dependency alert, or an explained exception
- [ ] Phase record in `docs/phases/`, CHANGELOG updated
- [ ] Gemini review complete and owner approval recorded

## Owner actions

Only the owner can do these in the repository settings: protect `main` and `dev` with required reviews and checks, enable private vulnerability reporting, and enable secret scanning push protection. On 2026-12-15, `main` had no protection and private reporting was off.

## Rollback

Revert the merge commit on `dev`. P01 creates no data and no deployment.
