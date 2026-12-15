# ADR-0008: Language model access

**Status:** Proposed, 2026-12-15

## Context
A mentor can help with open questions, but it may be wrong, leak answers, cost money and reduce independent learning. No paid API access is assumed.

## Options
| Option | For | Against |
| --- | --- | --- |
| Authored hints only | Predictable, free, reviewable | Cannot respond to unusual questions |
| Small interface in the API with one provider at a time | Provider can change; central limits and logs | We maintain the adapters |
| Separate gateway product | Many providers and features | Another service to run and secure |
| Provider SDK used throughout | Quick | Lock-in; scattered controls |

## Decision
Authored hints ship first and always work. The mentor is added in P14 behind one function: messages and limits in, validated structured reply out. It starts with one real adapter and one fake for tests. It has no tools.

## Consequences
The mentor stays off until it passes document 17. Turning it off never blocks a lesson.

## Revisit when
Two providers are needed at the same time, or a local model meets the same thresholds.
