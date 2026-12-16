# 06. System architecture

## Shape of the system

The laboratories run in the learner's browser. A small server exists only for things a browser cannot be trusted with: identity, cohorts, secure assessments, saved progress and the optional mentor.

```mermaid
flowchart TB
  subgraph Browser
    UI[Astro pages with React islands]
    K[Kernel worker]
    UI <--> K
    subgraph SB[Separate sandbox site]
      PY[Pyodide worker]
    end
    UI <-->|postMessage, checked origin| SB
  end
  CDN[Static hosting] --> UI
  UI -->|HTTPS JSON, from P11| API[FastAPI service]
  API --> DB[(PostgreSQL)]
  API -->|P14, optional| GW[LLM gateway module]
  GW --> LLM[Model provider]
  API -.->|traces without learner content| OT[OpenTelemetry collector]
```

## What exists when

| Stage | Running parts | Server needed |
| --- | --- | --- |
| Guest alpha (P10) | Static site, kernels, browser Python | None |
| Accounts and pilot (P11 to P18) | Adds API and PostgreSQL | One small service |
| Mentor (P14) | Adds provider calls behind a switch | Same service |

Nothing is built before the stage that needs it.

## Technology evaluation

| Technology | Decision | Reason | Record |
| --- | --- | --- | --- |
| Astro and TypeScript, with React for interactive parts | Use, static output only. Selected by the owner; replaces Next.js when P02-M01 is accepted | Reading pages need no JavaScript, laboratory pages about half as much | [ADR-0011](../adr/0011-astro-static-site.md), proposed; [ADR-0001](../adr/0001-local-first-static-web.md) until then |
| Web Workers | Use | Keeps controls responsive during computation | [ADR-0002](../adr/0002-numerical-runtime.md) |
| Own TypeScript kernels | Use | Labs need inspectable float64 steps, not tensor throughput | [ADR-0002](../adr/0002-numerical-runtime.md) |
| TensorFlow.js | Do not use | Last release found is 4.22.0, October 2024; hides the steps we teach | [ADR-0002](../adr/0002-numerical-runtime.md) |
| ONNX Runtime Web | Later, for pretrained models only | Not needed by any pilot laboratory | [ADR-0002](../adr/0002-numerical-runtime.md) |
| SVG, Canvas, D3 modules | Use | Accessible by default, Canvas where counts are high | [ADR-0003](../adr/0003-rendering.md) |
| WebGL | Not now | No pilot laboratory needs it | [ADR-0003](../adr/0003-rendering.md) |
| Pyodide | Use for exercises | Learner code never reaches our servers | [ADR-0005](../adr/0005-python-execution.md) |
| FastAPI | Use from P11 | Python matches the numerical and evaluation work | [ADR-0006](../adr/0006-api-and-data-store.md) |
| PostgreSQL | Use from P11 | Relational data, constraints, text search | [ADR-0006](../adr/0006-api-and-data-store.md) |
| Qdrant | Do not use yet | The pilot corpus is a few thousand passages at most | [ADR-0006](../adr/0006-api-and-data-store.md) |
| Managed authentication | Instructors only | Students join with pseudonymous codes and give no email | [ADR-0007](../adr/0007-identity.md) |
| LLM gateway | A small module with one interface | Provider choice stays open without another service | [ADR-0008](../adr/0008-language-model-access.md) |
| OpenTelemetry | API only, from P11 | Finds slow and failing requests | This document |
| Redis, message queue, Kubernetes, microservices | Do not use | No requirement | None |

## Repository layout (created in P01 and later, not now)

```text
apps/web/          Astro site, lesson layouts and React islands
packages/kernels/  Algorithms, random generator, worker protocol
services/api/      FastAPI service (P11)
content/           Lessons, items, glossary, concept graph
reference/         Python scripts that generate golden fixtures
docs/              Planning, ADRs and phase records
```

Two package managers are enough: pnpm for TypeScript and uv for Python.

## Main data

| Entity | Key fields | Notes |
| --- | --- | --- |
| cohort | id, instructor, dates, small-group limit | |
| learner | id, cohort, handle, code hash, consent state | No name or email column |
| attempt | learner, item version, response, correct, hint level, time | Append-only |
| experiment_run | learner, lab, kernel version, config, summary | Full traces are not stored |
| mastery | learner, concept, probability, evidence count, model version | Can be rebuilt from attempts |
| group_snapshot | cohort, view, created, suppressed result | Only source for group views |
| consent_event | learner, document version, choice, time | Append-only |
| instructor | provider subject ID, role | Managed identity |

Content, items and the concept graph are versioned files in the repository ([ADR-0010](../adr/0010-content-as-files.md)). Secure test items are the exception: the repository is public, so they live only in the database and in a private backup.

## API rules

- Versioned JSON under `/v1`, described by OpenAPI. The TypeScript client is generated from it, and CI fails when they differ.
- The server checks role and cohort on every request and ignores any role sent by the client.
- Writes carry an idempotency key so that a retry on a weak connection does not create duplicates.
- Errors use one shape with a stable code, a readable message and a request ID.

- Requests are accepted from one application origin. Cookie, cross-site and code rules are in [16](16-SECURITY-AND-PRIVACY.md).
- Group results for instructors are read from stored snapshots, never computed live from attempts ([14](14-INSTRUCTOR-DASHBOARD.md)).

## Offline and weak connections

After the first load, kernels and the current lesson work without a connection. Attempts wait in browser storage and are sent later. The learner sees "saved on this device" or "saved". Secure tests need a connection.

## Observability

API traces record route, status, duration and request ID. They do not record responses, code, prompts, join codes or handles. The public site uses no third-party analytics. Aggregated counts may be added after a privacy review.

## Failure behaviour

| Failure | Effect on the learner |
| --- | --- |
| API down | Laboratories and exercises still work; progress is queued |
| Model provider down or over budget | Authored hints continue; the mentor shows as unavailable |
| Pyodide fails to load | The lesson continues without the exercise, and a retry is offered |
| Database unavailable | API returns a clear error; no partial writes |

## Scaling

The pilot is about 60 learners. A class of 60 that submits together is the design peak, tested with 100 concurrent simulated learners in P17. Static files and local computation carry most of any public growth. A larger API deployment is considered only when measurements show the need.
