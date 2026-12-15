# ADR-0005: Python execution

**Status:** Proposed, 2026-12-15

## Context
Learners write arbitrary Python. Running it on a server creates a serious attack surface and a cost.

## Options
| Option | For | Against |
| --- | --- | --- |
| Pyodide on a separate browser origin | No server risk, works offline after loading | Download size, slower, no PyTorch, checks can be tampered with |
| Containers on our server | Full Python | Shared kernel; not enough isolation alone |
| [gVisor](https://gvisor.dev/docs/) or microVM sandboxes | Strong isolation | Operations, cost and review effort |
| Hosted execution service | Less to operate | Cost, data transfer, another processor |

## Decision
Use Pyodide in a worker on a separate origin, with no network. Never run learner code in the API process. Treat results as formative only.

## Consequences
Deep learning exercises use NumPy. Phones with little memory may fail to load Python, so no lesson depends on an exercise to continue.

## Revisit when
Summative coding tests are required, or an essential package cannot run in a browser. Document 12 lists the minimum conditions.
