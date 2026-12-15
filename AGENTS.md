# Rules for coding agents

These rules apply to every agent that works in this repository, including Claude and Gemini. The owner's direct instructions take priority.

## Project boundaries

- Read the [roadmap](docs/planning/19-IMPLEMENTATION-ROADMAP.md) and the brief for the current phase before you change anything. Work only inside that phase.
- This is an independent project. Do not read, copy or depend on any other repository owned by the same person.
- An accepted ADR is binding. To change a decision, write a new ADR that supersedes it.
- Do not add a dependency without stating the requirement it meets and why the platform, the standard library or an existing dependency does not meet it.
- Do not deploy, buy, enable paid services, change repository settings or add a license without explicit owner approval.

## Honesty

- Never invent training curves, metrics, attention weights, experiment results, student progress, feedback, citations or test results.
- Every displayed result is marked `computed`, `precomputed` (with its generating script and seed) or `illustrative`. An unmarked result is a defect.
- Report failed and skipped checks. Do not lower a threshold to make a check pass; propose the change in an ADR.

## Numerical correctness

- Use float64 for teaching kernels unless the lesson is about reduced precision.
- Use the project random generator (ADR-0004). `Math.random()` is forbidden in experiment code.
- Compare every algorithm with an independent reference (NumPy, SciPy, scikit-learn or a closed form). State the tolerance and the reason for it.
- Analytic gradients need a central finite-difference check.
- Test the edge cases listed for the laboratory, including the ones where the algorithm should fail.

## Security

- Never execute learner code in the API process or on the main application origin.
- Treat learner input, retrieved text and model output as untrusted. Never render model output as raw HTML.
- Never put secrets, names, email addresses or student identifiers in code, logs, traces, fixtures, prompts or commits.

## Testing

- Unit tests for every kernel, contract tests for every worker or API message, end-to-end tests for learner paths.
- Every interactive control has a keyboard test. Every page passes automated accessibility checks, and a person also checks it with a screen reader before release.
- Put exact commands and results in the pull request.

## Working with other agents

- One agent, one branch or worktree. Never edit the same files at the same time.
- Before you start, check `git status`, open pull requests, conflicts, API contract changes and pending migrations.
- The agent that wrote a change does not review it. The reviewer reproduces the evidence instead of reading the summary.
- A human approves every merge into `dev` and `main`.

## Git

- Conventional Commits, atomic commits, no force-push, no history rewriting on shared branches.
- Push every accepted milestone and confirm that the remote commit exists.
- Each phase ends with a record in `docs/phases/`.
