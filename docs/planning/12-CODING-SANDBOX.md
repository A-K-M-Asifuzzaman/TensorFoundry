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
| Site | The runner has its own registrable domain, not a subdomain of the application. It serves static files only and sets no cookies |
| Frame | A sandboxed iframe with no pop-ups, forms, downloads or top-level navigation |
| Worker | Python runs in a dedicated worker, which can be terminated |
| Network | Content Security Policy on the page **and on the worker script** allows only the runner's own files |
| Messages | Sender, schema, size and rate are checked by the receiver; output is shown as text, never as HTML |
| Data | The runner receives only the exercise and the learner's code, never an identity or token |

### Why a separate site, not a subdomain

`run.example.org` and `app.example.org` are different origins but the same *site*. Code on one can set cookies for the shared parent domain, and `SameSite` cookies treat both as one site. A separate registrable domain removes both problems. A host under a suffix on the [Public Suffix List](https://publicsuffix.org/), such as `pages.dev`, also counts as a separate site. The `__Host-` cookie prefix in [16](16-SECURITY-AND-PRIVACY.md) is a second barrier, not a replacement.

### Policy for the page and for the worker

A worker loaded from a URL [does not inherit the policy of the page that created it](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers). The header must be on the worker script's own response. A worker made from a blob URL does inherit it.

| Response | Starting policy for P09 |
| --- | --- |
| Runner page | `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'; frame-ancestors <application origin>` |
| Worker script | `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'none'` |
| Application | `frame-src <runner origin>`; the runner is in no other directive and not in the API's allowed origins |

[`wasm-unsafe-eval`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src) allows WebAssembly without allowing `eval`. If Pyodide turns out to need `unsafe-eval`, P09 reports it and the reviewer decides; it is not added silently. `connect-src 'self'` stays open because packages load on demand, so learner code can request files from the runner's own site. That site therefore holds nothing private, accepts no writes and keeps no query strings in its logs.

### Two frame designs to compare in P09

| | A. Opaque origin: `sandbox="allow-scripts"` | B. Own origin: adds `allow-same-origin` |
| --- | --- | --- |
| Storage | None, so one run cannot leave anything for the next | Learner code can reach IndexedDB and the Cache API of the runner |
| Worker | Must start from a blob URL; inherits the page policy | Normal worker URL; needs its own header |
| Files | Need `Access-Control-Allow-Origin: *`, which is fine for public static files | No change |
| Main risk | Runtime may not load | A run could poison cached runtime files for the next user of a shared computer |

Prefer A if it works in all three engines. With B, Python files come from the HTTP cache only, are checked against known SHA-256 values, and storage is cleared on reset. The two flags are never combined on the application's own origin.

### Messages

- The application checks `event.source` against its iframe and `event.origin` against the runner (with design A the origin is the text `null`, so the source check and a private `MessageChannel` port carry the weight).
- Learner Python can reach the worker's JavaScript objects and can send any message, including a false "all checks passed". Every message from the worker is untrusted input.
- **Limits are enforced where messages arrive.** A limit inside the worker keeps honest programs tidy, but hostile code can step around it. The worker batches output and sends at most 10 messages a second. The runner page counts messages and bytes and terminates the worker above 50 messages or 256 KB in one second, or 100 KB of text in one run.

### What this does not give

This protects the platform and other learners from the code. It is not perfect isolation. A worker can still use a full processor core, use memory until the tab is closed by the system, and slow down the page. It can read ordinary browser facts such as the language and time zone. It also depends on the browser having no sandbox flaw. The design makes these failures cheap: nothing private is present, work in the lesson is saved outside the frame, and the stop button ends the worker.

## Limits

| Resource | Limit | Enforcement |
| --- | --- | --- |
| Wall time | 10 s per run, 30 s for marked exercises | Interrupt, then worker termination |
| Start-up | 60 s on first load, with progress shown | Retry or skip |
| Memory | 512 MB target | WebAssembly memory ceiling if the build allows it; otherwise terminate on failure. **Needs a P09 test** |
| Output | 100 KB of text, 4 images | Truncated with a notice; counted again by the runner page |
| Code size | 50 KB | Checked before the run |
| Files | In memory, removed on reset | Not persisted |
| Network | Runner's own static files only | Content Security Policy on page and worker |
| Messages | 50 a second, 256 KB a second | Runner page terminates the worker |

A polite stop writes to a `SharedArrayBuffer`, which needs cross-origin isolation headers. If a browser or host cannot provide them, the stop button terminates the worker and reloads Python. That is slower but needs no special header. **Termination is the default.** Isolation headers on the whole application could break the instructors' sign-in window, so if the polite stop is adopted, the headers apply to exercise pages only. P09 must test both paths, in Safari as well.

## Phone test before P09 builds exercises

Nobody has measured Pyodide on the learners' phones. P09 starts with this test on the reference phone and one iPhone, with the packages that EX-01 to EX-13 need.

| Measure | Continue if | Otherwise |
| --- | --- | --- |
| Cold start on simulated slow 4G, 10 times | Median 60 s or less | Offer the download as a separate step with its size |
| Warm start | Median 10 s or less | Keep Python loaded between exercises |
| 20 exercise runs without a reload | No tab closed by the system in 10 tries | Exercises become computer-only, with a worked alternative on phones |
| Peak memory | Recorded | - |
| Largest single file | Under 25 MiB | Use object storage ([18](18-INFRASTRUCTURE-AND-COST.md)) |

These limits are planning choices, set before any measurement. No lesson depends on an exercise, so a poor result does not block the pilot.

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

Each test runs in three engines, with code written as a learner would submit it.

| Attack | Expected result |
| --- | --- |
| Infinite loop; memory growth | Stopped by the time limit or by the browser; the lesson keeps its state |
| One million printed lines; message flood from `js.postMessage` | Worker terminated by the runner page; the application stays responsive |
| `fetch`, `WebSocket`, `importScripts` to another site; request sent from the worker, not only from the page | Blocked by the worker's own policy. The test first removes that header and confirms that the request then gets out, so that the test is known to work |
| `js.eval`, nested worker | Blocked |
| Reading the application's cookies, storage, page or API with the learner's session | Not reachable; the API refuses the runner's origin |
| Setting a cookie for the application's domain | Not possible from the separate site |
| Forged "passed" message; message from another window; wrong schema | Ignored, or accepted only as a formative result |
| HTML and script in printed output | Shown as text |
| Writing to storage, then starting a new exercise | Nothing remains |
| 20 runs in a row without a page reload | Works |
