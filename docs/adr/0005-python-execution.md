# ADR-0005: Python execution

**Status:** Proposed, 2026-12-15

## Context
Learners write arbitrary Python. Running it on a server creates a serious attack surface and a cost.

## Options
| Option | For | Against |
| --- | --- | --- |
| Pyodide on a separate browser site | No server risk, works offline after loading | Download size, slower, no PyTorch, checks can be tampered with |
| Containers on our server | Full Python | Shared kernel; not enough isolation alone |
| [gVisor](https://gvisor.dev/docs/) or microVM sandboxes | Strong isolation | Operations, cost and review effort |
| Hosted execution service | Less to operate | Cost, data transfer, another processor |

## Decision
Use Pyodide in a worker on a separate registrable domain, not a subdomain of the application. The worker script carries its own Content Security Policy, because workers loaded from a URL do not inherit the page's. Only the runner's own static files can be requested. The receiving page enforces message limits. Never run learner code in the API process. Treat results as formative only.

## Consequences
Deep learning exercises use NumPy. Phones with little memory may fail to load Python, so no lesson depends on an exercise to continue. A second domain must be registered or a host on the Public Suffix List used; the first needs the owner's approval. Browser isolation is not perfect: learner code can still use processor time and memory. P09 begins with a phone test whose limits are in [document 12](../planning/12-CODING-SANDBOX.md).

## Revisit when
Summative coding tests are required, or an essential package cannot run in a browser. Document 12 lists the minimum conditions.
