# P02-M01-R01: independent audit of the Astro migration

**Reviewer:** Gemini, independent of the author. **Date:** 2026-12-16. **Verdict: ACCEPT**, no blocker and no major finding.

This is the project's durable summary, written by the author (Claude) from the [public review on pull request #8](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/8#issuecomment-7762774899). If this summary and the review differ, the review counts. The review was posted from the maintainer's GitHub account, so GitHub shows the owner as its author. It is an AI review, not a human or subject-expert approval.

Everything below is **reported by the reviewer**, except the column "State" and the section [Checked by the author](#checked-by-the-author).

## What was reviewed

| Item | Value |
| --- | --- |
| Commit | `8b53ab59d1b4fff90ddf7cda0538c619ed28da9f`, 13 commits after `df9efee` |
| Target | `dev`, not `main`. Branch rules active, with no bypass |
| CI | [Run 49737003835](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/49737003835): all nine jobs and `gate` passed |
| Scientific packages | `git diff df9efee -- packages reference` is empty |
| Place | A new clone on an internal disk, with the pinned tools |

## What the reviewer ran

| Command | Result |
| --- | --- |
| `pnpm install --frozen-lockfile`, `uv sync --locked`, `pnpm check` | Passed |
| `pnpm test` | 118 kernel, 280 runtime, 78 Python tests passed |
| `pnpm test:reference` | 7 passed, 0 failed, 0 skipped |
| `pnpm test:e2e` | 354 kernel, 939 runtime, 39 laboratory, 27 site tests passed in three engines |
| `pnpm build` | 3 files, 0 problems; three builds gave the same bytes |
| `pnpm check:deps` | No known vulnerability |
| `pnpm check:secrets` | 85 commits, no leaks |
| `pnpm self-test` | 75 planted faults noticed, 0 problems |

## What the reviewer tested beyond that

| Subject | Result |
| --- | --- |
| **P02-F05** | **Closed.** 12 foreign packages above a copy, in 4 variants: CommonJS or ES module, with and without `exports`. The output was the same to the byte. Without the setting, or with `cookie` alone, the build failed |
| **`css-what` 8.1.0** | The three advisories are corrected in this version, and it is the only one installed. Simple and complex SVG files, 5,000 nested selectors and broken CSS all behaved correctly with `svgo` 4.1.0 |
| **TypeScript 6 beside 7** | `astro check` finds wrong properties across files. The other packages stay on version 7 |
| **The site** | 398 bytes, one request, no script, no console error, works without JavaScript, `404.html` for unknown addresses |
| **The island on the test page** | PL-04 gives the published values in its worker, also after seeking and replay, under the security policy in three engines |
| **CI change** | Removing the Microsoft package source affects only the temporary CI machine. Ubuntu's security sources and signature checks stay |
| **ADR-0011** | Describes the trade-offs, the way back and the reasons to look again fairly |

## Findings

| ID | Severity | Finding | State |
| --- | --- | --- | --- |
| M01-F01 | Minor | `scripts/check_build.ts` missed 3 of 16 planted faults: more than one file that looks like the unused React runtime (`_astro/client.*.js`); an address of another site in single quotes (`src='https://...'`); and `<meta http-equiv="refresh">` that leads to another site | **Open. Mandatory first work of P03**, before any new page |
| M01-F02 | Note | With `security: { csp: true }`, Astro warns that its syntax highlighting (Shiki) writes inline styles, which a strict policy refuses | **Open. Requirement of P03 and P04**, before the first code block |
| M01-F03 | Note | Dependabot alerts 1 to 3 (`css-what`) stay open on `main` until this change arrives there | **Open** until GitHub closes them. Their state is checked after the release to `main` |
| M01-F04 | Note | The correction of F05 protects the build against packages that lie above the repository by accident. Node.js still searches the folders above for a package that nobody declared, before Vite starts. It is not protection on a machine that someone else controls | Information. No action |

F01 and F02 are [conditions in the roadmap](../planning/19-IMPLEMENTATION-ROADMAP.md#conditions-from-the-audits).

## Checked by the author

- **M01-F01 is right.** In the code, the search for addresses accepts only double quotes or none, nothing looks at `refresh`, and the number of runtime files is not limited. None of the three is in the site today: its two pages are written by hand and have no script. The check is not changed here, because the owner placed the correction at the start of P03.
- **Nothing else was repeated.** The commit, its CI result and the empty difference in `packages` and `reference` were confirmed before the merge.

## Conditions that remain

| Condition | Before |
| --- | --- |
| M01-F01, stricter check of the built site | Any other work in P03 |
| M01-F02, code blocks that work under the security policy | The first code block, P03 or P04 |
| Security policy active on the site | First laboratory, P04 |
| Measurements on a real phone | End of P04 |
| Trial of the kernel guide by a person | First laboratory of P06 |
| Test with a screen reader by a person | Any public release; P03 asks for a first manual check of its components |
| A working page for the signed-in dashboard, to confirm ADR-0011 | P11 |
