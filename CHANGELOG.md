# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions will follow Semantic Versioning from the first release.

## [Unreleased]

### Added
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
- The published A\* search now reopens a state when a cheaper path is found.
- Experiment snapshots include the state of the random generator.
- XOR training failure is described as a plateau, not a local minimum.
