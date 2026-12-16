# Contributing

TensorFoundry is in its foundation phase (P02). There is no public laboratory yet, only a test page. To build and test the code, follow the [development guide](docs/development.md). Other useful contributions now are corrections to the [planning documents](docs/planning/00-PRODUCT-VISION.md): mathematical errors, weak evidence, missing edge cases and Bangla terminology.

No license has been chosen yet. Until the owner approves one, the default is that all rights are reserved, so please open an issue before you prepare a substantial contribution.

## Branches

| Branch | Use |
| --- | --- |
| `main` | Accepted releases only |
| `dev` | Verified integration branch; the base for all work |
| `feature/*`, `fix/*`, `perf/*`, `refactor/*`, `test/*`, `docs/*` | One scoped change, branched from `dev` |
| `release/*` | Release candidates, branched from `dev`, merged to `main` |

Never push directly to `main`, never force-push a shared branch, and never discard someone else's work.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/): `type(scope): summary`. Each commit should be understandable and revertible on its own. Do not split work to raise commit counts, and do not use summaries such as "update" or "final fix".

## Pull requests

1. Branch from current `dev`.
2. Keep to one phase or one concern.
3. Fill in every section of the pull request template. "Not applicable" is a valid answer; a blank is not.
4. Get an independent agent review and then human approval. An AI review never replaces the human one.

## What every change must respect

- Results shown to learners come from computation. Illustrations are labelled as illustrations.
- A numerical algorithm ships with a check against a trusted reference. See the [evaluation protocol](docs/planning/17-EVALUATION-PROTOCOL.md).
- Teaching content needs a subject reviewer who is not its author.
- Do not copy text, questions, code or interface designs from other products. Record the source and license of any third-party dataset or figure.

Before you open a pull request, run `pnpm check`, `pnpm test`, `pnpm test:e2e` and `pnpm build`. If you change only documents, `pnpm check` is enough. The required check `gate` must pass before a merge.

Coding agents must also follow [AGENTS.md](AGENTS.md).
