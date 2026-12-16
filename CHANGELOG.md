# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions will follow Semantic Versioning from the first release.

## [Unreleased]

### Added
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
