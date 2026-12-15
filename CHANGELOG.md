# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions will follow Semantic Versioning from the first release.

## [Unreleased]

### Added
- Repository governance: contribution, security and agent rules, pull request template, editor and ignore settings.
- P00 planning set: product, research, curriculum, laboratory, architecture, security, evaluation, pilot and roadmap documents.
- Architecture decision records 0001 to 0010, all with status Proposed.
- Planning scripts: a validator, 27 deliberate errors that it must reject, and regression tests for the published reference code.

### Changed
- Roadmap: P07 is required before the assessment engine and the pilot; P08 is required for the full pilot only; each lesson, laboratory and exercise has one owning phase.
- The reduced pilot is 20 lessons and 15 laboratories, because Tracks 1 and 4 alone lacked two prerequisites.
- Recommended pilot design: a randomized waiting list, with one group as the fallback. Not yet decided.
- Sandbox on a separate site, snapshot-based group views, and request and session rules.

### Fixed
- The published A\* search now reopens a state when a cheaper path is found.
- Experiment snapshots include the state of the random generator.
- XOR training failure is described as a plateau, not a local minimum.
