# ADR-0009: Adaptive learning baseline

**Status:** Proposed, 2026-12-15

## Context
The pilot will produce few responses per concept. Extended Bayesian models performed [as well as deep knowledge tracing](https://arxiv.org/abs/1604.02416) in one well-known comparison and are easier to explain.

## Options
| Option | For | Against |
| --- | --- | --- |
| Rules, such as "two of the last three correct" | Clear, no training | Ignores guessing and slips |
| Bayesian knowledge tracing with set parameters | Explainable probability | Parameters are guesses until calibrated |
| Item response theory | Handles item difficulty | Needs more responses per item than the pilot gives |
| Deep knowledge tracing | Flexible | Needs far more data; hard to explain |

## Decision
Record attempts from the first day. Show a rule-based state, and compute a Bayesian estimate next to it without acting on it until it beats the simple baselines on later responses. Review intervals start as fixed steps.

## Consequences
Personalization will be modest in the pilot, and the interface must not show a mastery percentage as fact.

## Revisit when
At least 100 learners have each answered several items on most concepts and the calibration test in document 17 passes.
