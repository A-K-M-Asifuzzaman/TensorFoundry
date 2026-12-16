# P02-M01: migration to Astro, acceptance record

**Purpose:** evidence for the review of the framework migration. **Date:** 2026-12-16. **Author:** Claude (Opus 5.5). **Reviewer:** Gemini, [P02-M01-R01](P02-M01-R01-INDEPENDENT-AUDIT.md), accept. **Approver:** repository owner. **Pull request:** [#8](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/8).

**State: accepted on 2026-12-16.** The independent audit of commit `8b53ab5` gave ACCEPT without a blocker, and the owner accepted the migration.

## Acceptance by the owner

Decided by the repository owner on 2026-12-16:

| Decision | Meaning |
| --- | --- |
| P02-M01 is accepted | Pull request #8 may be merged into `dev`, and `dev` released to `main` in a pull request of its own, each after its required checks |
| ADR-0011 is accepted | It supersedes ADR-0001 |
| M01-F01, gaps in the check of the built site | Mandatory first work of P03 |
| M01-F02, highlighted code under the security policy | Requirement of P03 and P04 |
| Work by people stays required | Phone measurements by the end of P04; trial of the kernel guide before the first laboratory of P06; test with a screen reader before any public release. None of these has been done |

The rest of this page is the record that was audited. Changed since then: the decision record below, and the last sentence about ADR-0001 under [Rollback](#rollback).

## Result

The site runs on static Astro with React available for interactive parts. It shows the same title, status and link as before and loads no JavaScript. Finding P02-F05 is corrected and has a permanent test. The numerical packages, the runtime and the reference did not change.

| Item | Value |
| --- | --- |
| P02 closed by | Merge commit `df9efee080c493f66f8c880e7d9d974448c07e2b`, pull request [#6](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/6). Accepted by the [audit P02-R02](P02-R02-FINAL-INDEPENDENT-AUDIT.md) and the owner |
| Branch | `refactor/p02-m01-astro-migration`, from that commit, into `dev` |
| Final commit and its CI run | In the pull request. A file cannot contain its own commit hash |
| Decision record | [ADR-0011](../adr/0011-astro-static-site.md), **Accepted**. It supersedes ADR-0001 |
| Workspace | New clone on the internal disk, 121 GB free, SMART status Verified |
| Pushes | Fast-forward only, to this branch. This phase does not touch `main`: during the work the owner merged `dev`, with P02, into it (#9). Pull request #7 stays closed and unmerged |

## Versions

| Package | Version | Note |
| --- | --- | --- |
| `astro` | 7.5.1 | 7.5.2 was less than three days old, so the release-age rule refuses it |
| `@astrojs/react` | 7.1.10 | New. Lets a page contain React components |
| `react`, `react-dom` | 19.3.1 | Unchanged |
| `@astrojs/check` | 0.9.12 | New, for development. The TypeScript compiler cannot read `.astro` files |
| `typescript` in `apps/web` only | 6.0.3 | `@astrojs/check` supports 5 and 6. All other code stays on 7.0.2 |
| `css-what` | 8.1.0 | Forced by an override; see below |
| `next` | Removed | Not in the lockfile any more |

## Changed files

| Area | Files |
| --- | --- |
| Site, added | `apps/web/astro.config.ts`, `src/layouts/Page.astro`, `src/pages/index.astro`, `src/pages/404.astro` |
| Site, removed | `apps/web/app/layout.tsx`, `app/page.tsx`, `next.config.ts` |
| Site, changed | `apps/web/package.json`, `tsconfig.json`, `playwright.config.ts`, `size-baseline.json` |
| Tests | `apps/web/test/page.spec.ts` changed; `test/island.spec.ts` and the four files of `test/island/` added |
| Checks | `scripts/check_build.ts`, `scripts/self_test.py`, and one line of `scripts/validate_planning.py` (11 decision records) |
| Workspace | `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `biome.json`, `.gitignore`, `.github/workflows/ci.yml` |
| Documents | ADR-0011 and its index, [integration guide](../astro-integration.md), development guide, documents 06 and 19, framework comparison, archive note of the benchmark, README, CHANGELOG, this record |

**Scientific packages: no change.** `git diff df9efee -- packages reference` is empty. So kernel interfaces, protocol versions, schemas, the random generator and its published digests, tolerances, PL-04 1.1.0, replay, limits, import and export are the accepted ones.

## F05: a package from outside the repository

**Reproduced** in an empty project and in the site: with a package named `cookie` in a `node_modules` folder above the repository, the build stops because that copy has no `parseCookie`.

**Cause.** While building, Astro runs its pages in Node.js. Vite decides for each imported package whether to bundle it or to leave it as an import. It looks from the project folder upwards. pnpm keeps Astro's own packages out of the project folder, so normally Vite finds nothing there and bundles the right copy. If a folder above has a package of the same name, Vite finds that one, calls it external, and Node.js then loads the foreign copy. Not only `cookie` is affected, but every package that Astro uses and the site does not declare.

**Correction.** One supported Vite setting in `apps/web/astro.config.ts`: `environments.prerender.resolve.noExternal: true`. Packages are then always bundled, each found from the package that asks for it. pnpm's isolation, hoisting and `node-linker` are unchanged.

| Tried | One foreign `cookie` | Foreign copies of every package |
| --- | --- | --- |
| No setting | Fails, `parseCookie` | Fails |
| `ssr.noExternal: true` | Fails: Astro 7 renders in another Vite environment, `prerender` | - |
| `prerender` with `cookie` alone | Passes | Fails at the next one, `clsx` |
| `prerender` with `true` | Passes | Passes |

**Permanent test.** `foreign_package_cases` in `scripts/self_test.py` builds below a folder with foreign packages: first `cookie`, then a copy of every installed name (304). Both builds must pass. Then it removes or narrows the setting, and both builds must fail. CI runs this on Linux, and the table below on macOS.

| Build | Result |
| --- | --- |
| Clean clone, frozen lockfile, macOS | Every command under [Checks](#checks) except the self-test: exit 0 |
| Clone below a folder with foreign packages, macOS | 304 foreign packages above: install, `pnpm check`, `pnpm build` and the 27 site tests: exit 0 |
| Linux, in CI | Job `build`, and job `self-test` with foreign packages |
| Same result each time | Three builds from nothing, the clean clone and the clone with foreign packages gave the same bytes. SHA-256 over all files: `a4039187060e…` |

The output contains no import of a package: its one script file is complete in itself.

## Advisories in css-what

| | |
| --- | --- |
| Advisories | [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4) (CVE-2026-141401), [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942) (CVE-2026-141400), [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff) (CVE-2026-141399). All moderate, 5.3 |
| Affected, corrected | Below 8.1.0; 8.1.0, published 2026-12-02 |
| Paths | `astro` 7.5.1 → `svgo` 4.1.0 → `css-what` 7.0.0, and `svgo` → `css-select` 6.0.0 → `css-what` |
| Where it runs | Only while building. Nothing of it is in `out/` |
| Untrusted input | None. `svgo` is used by an optional SVG optimizer that the site does not switch on |
| Resolution | Override `css-what@7` → 8.1.0 in `pnpm-workspace.yaml`. `pnpm audit` now reports no known vulnerability |
| Why an override is acceptable | Version 8 only dropped CommonJS, and `svgo` uses ES modules. The output of `svgo` for 24 SVG files is the same before and after. Very deep selectors crashed 7.0.0 and work in 8.1.0 |
| Remove it | When `svgo` asks for 8.1.0 itself ([proposed there](https://github.com/svg/svgo/pull/2357)). The owner of the next Astro update checks this |

No moderate advisory remains.

## Benchmark

The comparison stays in [benchmarks/p02-framework](../../benchmarks/p02-framework/README.md) with both sources, the raw results, scripts, versions, network and processor profile, and the findings of the audit. Its files did not change. It is outside the workspace, so Next.js is not installed, built or published.

It was repeated from a new clone of commit `df9efee`: 156,630 and 83,447 bytes of JavaScript, to the byte the sizes recorded for that version. Laboratory ready after 1,428 ms (Next.js) and 1,031 ms (Astro); change of lesson 75 and 259 ms.

## Checks

On macOS 27.3, Apple M3 Pro, with the pinned tools.

| Command | Result |
| --- | --- |
| `pnpm install --frozen-lockfile`, `uv sync --locked` | exit 0 |
| `pnpm check` | exit 0, with `astro check`: 0 errors |
| `pnpm test` | 118 kernel, 280 runtime and 78 Python tests passed, as before |
| `pnpm test:reference` | 7 passed, 0 failed, 0 skipped |
| `pnpm test:e2e` | 354 kernel, 939 runtime, 39 laboratory and 27 site tests passed |
| `pnpm build` | 3 files, 0 problems |
| `pnpm check:deps` | No known vulnerabilities |
| `pnpm check:secrets` | No leaks |
| `pnpm self-test` | 75 planted faults noticed, 15 unchanged runs passed, 0 problems, 8 minutes. After P02 it was 68 faults |

**Browsers:** Chromium 160, Firefox 162 and WebKit 27.2 each pass every test. The site tests grew from 4 to 9 for each engine:

- the status page, the keyboard path to its link, use without JavaScript, and the page for unknown addresses with status 404
- exactly one request, no script, no error in the console, no axe violation on either page
- PL-04 as a React island in a test page, under a Content Security Policy: the worker starts, the keyboard works, 20 steps give the published values, seeking and resuming give the same result
- a script that the build did not write is refused

**Faults that the self-test now plants in the Astro site:** a test page, a test file, a laboratory with its worker, a script on the status page, a file from another site, a missing `404.html`, a type error in an `.astro` file, an accessibility violation, and the foreign packages. The three older faults of the site were translated, none was dropped. All nine CI jobs, the gate and the full reference run are unchanged.

## What is in the site

| File | Bytes | Loaded by a page |
| --- | --- | --- |
| `index.html` | 398 | - |
| `404.html` | 349 | - |
| `_astro/client.<hash>.js` | 220,340 (67,986 with gzip) | **No.** Astro writes the React runtime as soon as the React integration is present. The check allows this one file and refuses any page that loads it |

No test page, worker, source map, benchmark or private file is in the output.

## Performance baseline

**The site today.** `computed`; sizes by `pnpm build`, the rest by a script in three engines with 15 visits each, served from this machine without throttling.

| Status page | Next.js, at `df9efee` | Astro |
| --- | --- | --- |
| HTML, raw / gzip / Brotli | 4,993 / 1,745 / 1,444 bytes | 398 / 288 / 173 bytes |
| External JavaScript, gzip / Brotli | 136,767 / 116,329 in 5 files | 0 |
| Inline JavaScript, raw / gzip | 3,927 / 1,460 bytes, part of the HTML | 0 |
| CSS | 0 | 0 |
| Requests | At least 6 | 1 |
| First Contentful Paint, median | Not measured | 12 ms Chromium, 12 ms Firefox, 7 ms WebKit |
| Errors in the console / axe violations | 0 / 0 | 0 / 0 |
| Build, three runs | 1.2 to 1.9 s | 0.7 s |
| Packages for production, with indirect ones | 69 | 276 |

The smaller download is bought with more packages on the build machine. The paint times say only that nothing is slow; a local server is not a network.

**Prototype, not the site.** The test page with PL-04 as an island, gzip: HTML 4,023, scripts 82,303, worker 6,906 bytes. The comparison with Next.js under a slow network is in the [benchmark](../benchmarks/P02-FRAMEWORK-COMPARISON.md).

## Limitations

- **No phone was measured** (end of P04), **no person has used a screen reader** (before public release), and no person has tried the kernel guide (before the first laboratory of P06).
- The security policy is active only on the test page. The site has no script; P04 switches it on with the first laboratory. The policy refuses `style` attributes, and the plain test laboratory has some. The rule for P03 and P04 is in the [integration guide](../astro-integration.md#scripts-and-the-security-policy-tested-on-the-test-page).
- The signed-in dashboard, the second language and state shared between lessons are described, not built.
- `apps/web` uses an older TypeScript than the rest until `@astrojs/check` supports version 7.
- The archived benchmark still has the fault F05 and the old `css-what`. Its README says so.
- CI failed once on `dev` after the merge of #6 (run [49730806304](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/actions/runs/49730806304)): a Microsoft package server refused `apt`, so the job `browser` stopped before any test. The second attempt passed every job without any change. This branch removes that package source in CI, because the same happened before.

## Rollback

Revert the merge commit of this pull request. The Next.js site, its checks and its lockfile come back together, and nothing in `packages/` or `reference/` is affected. Then a new ADR must record the return to Next.js, because ADR-0011 is accepted and ADR-0001 superseded.

## For the auditor

Reproduce; do not rely on this page. Do not change code, and do not merge. Work on the head of the pull request, in a new clone.

1. Run the commands under [Checks](#checks) and compare the counts. Confirm that `git diff df9efee -- packages reference` is empty.
2. **F05.** Put your own packages above the clone: `cookie`, `clsx`, `react`, `astro`, with and without an `exports` field, as ES module and CommonJS. The build must pass and give the same files. Remove the `noExternal` line: it must fail. Look for a way in that the setting does not cover, such as `astro check`, the test island, or a package that Node.js loads before Vite starts.
3. **Output.** Read every file in `apps/web/out`. Try to get a script, a worker, a test page or a file from another site past `scripts/check_build.ts`.
4. **Advisories.** Run `pnpm why -r css-what` and `pnpm audit`. Judge whether the override is justified.
5. **Island.** Open the test page under its policy in three browsers. Check the results against `reference/fixtures/pl-04.json`.
6. **Self-test.** Check that every fault planted before this change is still planted or has a stricter replacement.
7. **Benchmark.** Repeat it from `df9efee` with the steps in its README.
8. **ADR-0011.** Is it fair to Next.js? Does the plan for shared state and the dashboard hold?
9. Check that the record claims nothing about people or phones that did not happen.
10. Name each finding with its severity, and end with ACCEPT, ACCEPT WITH CONDITIONS or REJECT.
