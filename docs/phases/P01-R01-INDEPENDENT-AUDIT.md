# P01-R01: independent audit of the engineering foundation

**Reviewer:** Gemini (Antigravity), independent of the author. **Date:** 2026-12-15. **Verdict: ACCEPT**, no blocking finding.

This is the project's durable summary, written by the author (Claude) from two sources: the [public review on pull request #2](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/2#issuecomment-7743641974) and the reviewer's complete local report, which was available and agrees with it. If this summary and the review differ, the review counts. The review was posted from the maintainer's GitHub account, so GitHub shows the owner as its author. It is an AI review, not a human or subject-expert approval.

## What was reviewed

| Item | Value |
| --- | --- |
| Commit | `3a3fd964af6903e5b60d63e196325cca43aaf570` |
| Base | `dev` at `5d3db8ee61ad9686567867d7450115f99a6a1982` |
| `main` | Unchanged at `ed8e567` |
| Scope | 13 commits and 46 files, all inside P01 |

## What the reviewer verified

| Subject | Result |
| --- | --- |
| Documented commands in a separate clone, macOS 27.2.1, warm caches | All nine exit 0; no tracked file changed |
| Versions | Checksums of Node.js, pnpm, uv and gitleaks, and the commit of all six GitHub Actions, agree with their publishers |
| Generator | A new Python and a new JavaScript version, written before reading ours: 17 seeds × 10,000 values identical, 12 of the seeds chosen by the reviewer |
| Invalid seeds | 16 of 16 refused in Python, 17 of 17 in TypeScript |
| Real browsers | A probe confirmed Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2 |
| Built site | 18 files, no test route; 6 requests, no error, no third party; unknown address gives 404 |
| Size | 136,767 bytes with gzip confirmed. With inline scripts the total is about 138,216 |
| Rule set, security settings, pull requests #3 and #4 | As recorded |
| 13 new faults chosen by the reviewer | 7 caught, 1 caught only in CI, 5 missed (findings F01, F02 and F05) |

The Astro figures in the [acceptance record](P01-ACCEPTANCE.md#framework-size-and-astro) were not rebuilt by the reviewer, who called them plausible. P02 measures again.

## Findings

| ID | Level | Finding | Required correction | Due |
| --- | --- | --- | --- | --- |
| P01-F01 | Major | The secret scan warns about a shallow clone but exits 0 | Fail by default; a named option for the demonstration only | Start of P02 |
| P01-F02 | Major | `window`, `document` and `Math.random()` in kernel source pass every check | Kernel source without DOM types; forbidden calls and imports refused; negative tests | Start of P02, before any kernel |
| P01-F03 | Minor | Skipped reference tests are printed as PASS | Print SKIP, count separately, and run the full set in a workflow | P02 |
| P01-F04 | Minor | No warning that the generator is not cryptographic | Say so in both sources and the guide | P02; matters again in P11 |
| P01-F05 | Minor | Focused tests pass locally, skipped tests pass everywhere, Python outside the checked folders is not checked | Refuse all three | P02 |
| P01-F06 | Note | The size report leaves out inline scripts, workers, later chunks and a regression limit | Measure the transfer in a clean browser | P02 benchmark, then P04 |
| P01-F07 | Note | Generator state and streams, and `trailingSlash`, are not there yet | As planned | P02 and P04 |

## Owner decision

Given in writing by the repository owner on 2026-12-15:

| Subject | Decision |
| --- | --- |
| P01 | Accepted, if the reviewed commit and the required checks are verified |
| Merge of pull request #2 into `dev` | Approved, after this evidence is recorded |
| P02 | Approved, from the resulting commit on `dev` |
| Framework | **Next.js is kept provisionally** |

## Framework decision gate

The owner decides between Next.js and Astro with React **at the end of P02 and before P03**. P02 builds the same laboratory slice in both and measures it. [ADR-0001](../adr/0001-local-first-static-web.md) stays in force until the owner chooses, and nothing is migrated automatically.

Rule proposed by the reviewer: keep Next.js only if the slice needs at most 260 KB of JavaScript with gzip on the first load, and reaches a Largest Contentful Paint of 2.5 s or less on the defined 4G profile. The budget for a laboratory page stays 300 KB.

## Not covered

A screen reader check by a person, real phones, and an installation with empty caches.
