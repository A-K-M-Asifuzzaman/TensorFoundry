# 12. Python Engineering Arena and coding sandbox

## Decision

Learner Python runs in the learner's own browser through Pyodide. **The server does not run learner code in the pilot.** See [ADR-0005](../adr/0005-python-execution.md).

Facts checked on 2026-12-15 in the [Pyodide documentation](https://pyodide.org/en/stable/) and releases:

- The stable version is 314.0.8. NumPy, SciPy, scikit-learn and pandas are included. PyTorch is not.
- The compressed core is 6.8 MB and the full distribution is 337 MB, so packages are loaded only when an exercise needs them.
- Pyodide reports being about 3 to 5 times slower than native Python. Exercises must stay small.
- Threads, processes and sockets do not work.

## Isolation layers

| Layer | Control |
| --- | --- |
| Origin | The runner is served from its own origin with no cookies and no access to the application's storage |
| Frame | An iframe with `sandbox="allow-scripts"`, plus `allow-same-origin` only if the runtime needs it on that separate origin |
| Worker | Python runs in a dedicated worker, which can be terminated |
| Network | Content Security Policy allows only the runner's own files, so learner code cannot call other sites |
| Messages | The parent checks origin and schema; output is shown as text, never as HTML |
| Data | The runner receives only the exercise and the learner's code, never an identity or token |

This protects the platform and other learners from the code. It does not protect the learner from code they paste themselves beyond the normal browser sandbox, which is why network access is closed.

## Limits

| Resource | Limit | Enforcement |
| --- | --- | --- |
| Wall time | 10 s per run, 30 s for marked exercises | Interrupt, then worker termination |
| Start-up | 60 s on first load, with progress shown | Retry or skip |
| Memory | 512 MB target | WebAssembly memory ceiling if the build allows it; otherwise terminate on failure. **Needs a P09 test** |
| Output | 100 KB of text, 4 images | Truncated with a notice |
| Code size | 50 KB | Checked before the run |
| Files | In memory, removed on reset | Not persisted |
| Network | None | Content Security Policy |

A polite stop writes to a `SharedArrayBuffer`, which needs cross-origin isolation headers. If a browser or host cannot provide them, the stop button terminates the worker and reloads Python. That is slower but always works. P09 must test both paths, in Safari as well.

## Checks and integrity

Checks run in the browser, so a determined learner can read or change them. Arena results are therefore **formative only**. They never count toward secure assessments or research outcomes.

Each exercise has visible examples, property checks with named messages, at least one edge case, and a reference solution kept out of the delivered page. The message says which property failed, for example "each row of the weights should sum to 1; row 2 sums to 0.82".

## When server execution would be justified

Only for summative coding tests or packages that browsers cannot run. It would need a new ADR and, at minimum:

- a separate host and network from the API, with no credentials and no outbound network;
- a fresh sandbox for each run with gVisor or a microVM, a non-root user and a read-only file system;
- limits of 1 CPU, 512 MB of memory, 10 s of wall time, 64 processes and 1 MB of output;
- quotas for each learner, an independent security review and an off switch.

A plain container is not accepted as the only boundary.

## The 30 pilot exercises

| ID | Exercise | Lesson | Main check |
| --- | --- | --- | --- |
| EX-01 | Cosine similarity without a library call | L01 | Scale invariance; zero vector handled |
| EX-02 | Apply and compose 2×2 transformations | L02 | Order matters |
| EX-03 | Power iteration for the main eigenvector | L03 | Matches NumPy up to sign |
| EX-04 | Central difference derivative | L04 | Error shrinks with the square of the step |
| EX-05 | Gradient descent loop | L05 | Matches the closed form on a quadratic |
| EX-06 | Posterior from counts | L07 | Base rate edge cases |
| EX-07 | Confidence interval coverage simulation | L08 | Coverage within Monte Carlo error |
| EX-08 | Standardize columns by broadcasting | L09 | Constant column handled |
| EX-09 | Pairwise distances without loops | L10 | Symmetric with a zero diagonal |
| EX-10 | Stable softmax | L11 | Finite for inputs of 1,000 |
| EX-11 | Imputation with a missing indicator | L12 | Input array unchanged |
| EX-12 | Rates by group and overall | L13 | Reversal detected |
| EX-13 | One-hot encoding with unseen categories | L14 | No crash on a new category |
| EX-14 | Breadth-first search | L16 | Shortest path; unreachable goal |
| EX-15 | A* with a given heuristic | L17 | Optimal cost; fewer or equal expansions than h = 0 |
| EX-16 | Minimax with alpha-beta | L18 | Same value with and without pruning |
| EX-17 | N-Queens backtracking | L19 | Solution counts for N = 4 to 6 |
| EX-18 | Least squares fit | L21 | Matches NumPy |
| EX-19 | Logistic loss and gradient | L22 | Finite-difference check |
| EX-20 | Choose polynomial degree by validation | L23 | Test set not touched |
| EX-21 | k-nearest neighbours | L24 | Tie rule followed |
| EX-22 | Best Gini split | L25 | Pure node gives no split |
| EX-23 | One k-means iteration | L26 | Inertia does not rise |
| EX-24 | Precision, recall and F1 | L27 | Undefined cases handled |
| EX-25 | Repair a leaking pipeline | L28 | Accuracy on noise falls to near chance |
| EX-26 | Backward pass for a small graph | L29 | Finite-difference check |
| EX-27 | Forward and backward pass of a two-layer network | L30 | Gradient check |
| EX-28 | 2D cross-correlation | L33 | Matches SciPy; stride handled |
| EX-29 | Attention with a causal mask | L37 | Rows sum to 1; no weight on later tokens |
| EX-30 | BM25 with recall at k | L39 | Matches the reference ranking |

## Acceptance tests for P09

Infinite loop, memory growth, huge output, network call, attempts to reach the parent page, forged messages, HTML in printed output, and 20 runs in a row without a page reload.
