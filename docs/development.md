# Development guide

For contributors who build, test or change the code. The rules for branches and pull requests are in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Set up

You need Git and the three tools below, at exactly these versions. Other versions are refused, so that a laptop and CI behave the same.

| Tool | Version | Pinned in |
| --- | --- | --- |
| Node.js | 26.15.0 | `.node-version`; `package.json` accepts 26.15.0 or a later 26 |
| pnpm | 12.29.0 | `packageManager` in `package.json`, with its hash |
| uv | 0.13.15 | `pyproject.toml`; its checksum for CI is in `.github/actions/setup/action.yml` |
| Python | 3.14.11 | `.python-version`; uv downloads it |

Get [Node.js](https://nodejs.org/en/download) with any version manager that reads `.node-version`, then [pnpm](https://pnpm.io/installation) and [uv](https://docs.astral.sh/uv/getting-started/installation/). Then:

```sh
git clone https://github.com/A-K-M-Asifuzzaman/TensorFoundry.git
cd TensorFoundry
pnpm install --frozen-lockfile
uv sync --locked
pnpm browsers             # Chromium, Firefox and WebKit; on Linux add --with-deps
```

## Commands

| Command | Does |
| --- | --- |
| `pnpm check` | Format, lint and types for TypeScript, Astro pages and Python, the purity of numerical code, and the checks of the planning documents |
| `pnpm test` | Unit tests in Node.js and Python |
| `pnpm test:reference` | The full scientific reference: every published value again, and second methods, with pinned NumPy, SciPy and scikit-learn. Run it before a release; CI runs it for every change |
| `pnpm test:e2e` | Kernels, runtime and the laboratory test page in three browser engines; then builds the site and tests it in them, and a laboratory inside an Astro test page |
| `pnpm build` | Static site in `apps/web/out`, a check of its files and scripts, and the size report |
| `pnpm format` | Corrects format and simple lint errors |
| `pnpm check:deps` | Known vulnerabilities in the locked packages |
| `pnpm check:secrets` | Scans the whole Git history for secrets. It fails in a shallow clone, because older commits would be missed |
| `pnpm self-test` | Plants faults in temporary copies and requires the right check to notice each one (about 5 minutes) |
| `pnpm --filter @tensorfoundry/web dev` | Development server of the site |
| `pnpm --filter @tensorfoundry/lab-ui dev` | Test page of the laboratory. Add `?slow` to the address to have time to press Pause |
| `pnpm --filter @tensorfoundry/runtime bench` | Measures speed, pauses, memory of the trace and recovery in three engines |

Astro collects anonymous usage data unless told otherwise. CI turns it off. To do the same, set `ASTRO_TELEMETRY_DISABLED=1`.

## Structure and boundaries

| Path | Holds | Rule |
| --- | --- | --- |
| `apps/web/` | The site, in Astro. `site.ts` holds the working title, in one place. `test/island/` is a test page with a laboratory, built apart from the site. [How to build on it](astro-integration.md) | Static output only: no adapter, server islands, actions or middleware. A page without an island loads no script ([ADR-0011](adr/0011-astro-static-site.md)) |
| `packages/kernels/` | Numerical code in TypeScript: the random generator, its streams, the kernel contract and PL-04. [How to write a kernel](kernel-development.md) | No DOM, no React, no network, no `Math.random()` ([ADR-0002](adr/0002-numerical-runtime.md), [ADR-0004](adr/0004-deterministic-experiments.md)) |
| `packages/runtime/` | Runs, stops, replays and records experiments. `src/core` is pure; `src/browser` holds the worker and the page's side | No React and no framework. `src/core` follows the rules for kernels |
| `packages/lab-ui/` | A plain laboratory in React, to test the runtime | Not part of the site; the P03 design system lives in `packages/ui/` |
| `packages/ui/` | Design system tokens, typography styles, scientific formatters, CSP-safe code highlighter, MathML renderer, all nine components, and the responsive workspace shell ([guide](design-system/README.md)) | Zero inline `style` attributes, zero third-party requests, WCAG 2.2 AA contrast verified by unit tests |
| `benchmarks/` | The [comparison of Next.js and Astro](benchmarks/P02-FRAMEWORK-COMPARISON.md) | [Archived](../benchmarks/p02-framework/README.md). Not in the workspace: not installed, built or updated |
| `reference/` | The same algorithms in Python, written separately | Never translated line by line from the kernel: a copied mistake would pass |
| `scripts/` | Checks that CI and contributors run | Python standard library or Node.js only |
| `.github/` | CI | Actions pinned by commit SHA |

`reference/rng-vectors.json` holds the published test values. Both languages read it, and a test compares it with [document 09](planning/09-PILOT-LAB-SPECIFICATIONS.md#random-generator-test-vectors).

### Numerical code

`packages/kernels/src` and `packages/runtime/src/core` are compiled with the ECMAScript library only, so `window` or `document` is a type error. `scripts/check_boundaries.ts` then asks the compiler what each name refers to and refuses:

- every global that is not on its list, such as `Date`, `fetch`, `globalThis` and `eval`
- `Math.random()`, also under another name, and `Math` passed around as a value
- imports from outside the folder or from a package, except the kernels in the runtime, and imports at run time
- comments that switch a check off

It is made for mistakes, not for an attacker: code can still build a name from text inside a type it invents. `test/platform.test.ts` therefore also runs the code with the sources of randomness, time and network replaced by functions that throw.

**The project generator is not for security.** Anyone who sees a few values of xoshiro128** can compute all later ones. Never use it for passwords, recovery codes, session IDs, join codes or any other secret; use `crypto.getRandomValues()` or Python's `secrets`.

## Tests

- **Unit tests** are beside the code in `test/` (Vitest) or `reference/tests/` (pytest).
- **Browser tests of kernels** use Vitest Browser Mode. It loads the module in real engines from its own server, so the site needs no test page.
- **Page tests** use Playwright and axe on the exported files, served as a static host would. Automated accessibility checks find only part of the problems; a person must also check with a screen reader before release.
- **A new page** fails `pnpm build` until its files are added to the list in `scripts/check_build.ts`. This is how a test page is kept out of the site. The check also refuses any script on these pages. It has three known gaps, audit finding [M01-F01](phases/P02-M01-R01-INDEPENDENT-AUDIT.md#findings), which are closed first in P03.
- **No focused or skipped tests.** Lint refuses `.only` and `.skip`, and the test runs fail if a test was focused or skipped while running. A skip that is really needed, for example for a feature that one engine lacks, goes into `scripts/allowed-skips.json` as `"full test name": "reason"`, in the same pull request, so that a reviewer sees it. The list is empty today.
- **The light reference run** inside `pnpm check` prints `SKIP` for the two tests that need NumPy, SciPy and scikit-learn. Only `pnpm test:reference`, where a skip is a failure, shows that the published values are right.
- **Python** belongs in `reference/` or `scripts/`. Anywhere else it would escape the type checker, so `pnpm check` refuses it.
- **A new check** needs a fault in `scripts/self_test.py` that it must catch.

## Packages from outside the repository

Node.js and Vite look for a package in `node_modules` here and then in every folder above. If a folder above your clone has a `node_modules`, for example in your home folder, a build could pick up a package from there. In the first Astro version this happened and broke the build (audit finding P02-F05).

`environments.prerender.resolve.noExternal: true` in `apps/web/astro.config.ts` prevents it: the build bundles the packages that Astro itself installed, found from Astro's own place. Keep this line. `pnpm self-test` builds below a folder with foreign copies of every installed package, and checks that the build fails again without the line. `node-linker`, hoisting and pnpm's isolation are unchanged.

## Continuous integration

Every pull request, and every push to `dev` or `main`, runs nine jobs. `gate` then passes only if each one succeeded; a skipped or cancelled job fails it. The branch rules require `gate` and an up-to-date branch.

| Job | Runs |
| --- | --- |
| `check` | `pnpm check`, and no tracked file may change |
| `unit` | `pnpm test` |
| `reference` | `pnpm test:reference` |
| `browser` | `pnpm test:e2e` |
| `build` | `pnpm build`; keeps the site as an artifact for 7 days |
| `secrets` | `scripts/secret_scan.py` on the full history |
| `dependencies` | `pnpm check:deps` |
| `codeql` | CodeQL for TypeScript, Python and the workflows; fails at high or critical severity |
| `self-test` | `pnpm self-test` |

If you add a job, add it to `needs` in `ci.yml` **and** to `JOBS` in `scripts/gate.py`. The gate fails if the two differ.

## Security

- Packages must be public for three days before they can be installed (`pnpm-workspace.yaml`, `pyproject.toml`). This gives time to notice a hijacked release. For an urgent security fix, make an exception for that one package in the same pull request and say why.
- pnpm runs no install scripts of packages unless `pnpm-workspace.yaml` allows it. Nothing is allowed today.
- CI has read-only permission, except that `codeql` may upload its findings. There are no repository secrets and no deployment.
- Findings of gitleaks are redacted. If it reports a real secret, revoke the secret first; deleting the file does not help, because the history stays public. See [SECURITY.md](../SECURITY.md).
- `uv audit` is marked experimental by uv. It is used because uv is pinned, because `pip-audit` would add a second tool with its own dependencies, and because the self-test proves that it finds a known vulnerable package.

## Change a version

| Change | Steps |
| --- | --- |
| Astro | `astro`, `@astrojs/react` and `@astrojs/check` together. Then look at the `overrides` in `pnpm-workspace.yaml`: the reason to remove each one is written beside it |
| TypeScript | The root uses 7. `apps/web` stays on 6 until `@astrojs/check` supports 7 |
| Package | `pnpm add -E NAME@VERSION --filter PROJECT`, or `uv add --dev NAME==VERSION`; commit the lockfile |
| Node.js or Python | Change the version file, and `engines` or `requires-python`. Python must stay on the line that [Pyodide](https://pyodide.org/en/stable/project/changelog.html) uses |
| pnpm | `pnpm self-update VERSION`, which also writes the hash |
| uv | `required-version` in `pyproject.toml` and the checksum in `.github/actions/setup/action.yml` |
| Playwright | Both packages together: `playwright` and `@playwright/test`, everywhere they appear |
| gitleaks | Version and checksums in `scripts/secret_scan.py`, from the checksums file of the release |
| GitHub Action | The full commit SHA and the version comment |

## Troubleshooting

| Message | Cause and answer |
| --- | --- |
| `ERR_PNPM_UNSUPPORTED_ENGINE` | Another Node.js version is active. Run `node --version` |
| `Required uv version` does not match | Install the pinned uv: `uv self update 0.13.15` |
| `ERR_PNPM_OUTDATED_LOCKFILE`, or `The lockfile needs to be updated` | A manifest changed without its lockfile. Run `pnpm install` or `uv lock` and commit the result |
| A package version is too new to install | The three-day delay. Wait, or choose the version before it |
| `Executable doesn't exist`, from Playwright | Run `pnpm browsers` |
| Port 4173 or 4174 is in use | The page tests use both. Stop the other program |
| `unexpected file: out/...` | A new page or public file. Add it to `scripts/check_build.ts` if it belongs in the site |
| `out/... loads a script, and it needs none` | A `<script>` or a `client:` instruction on a page that should have neither. A real laboratory page needs its own rule in `scripts/check_build.ts` |
| A test file does not appear in `git status` | A global ignore rule. This repository overrides one for `test/`; check with `git check-ignore -v FILE` |
| `._name` files on an external macOS drive | Written by macOS and ignored by Git. They can be deleted |
