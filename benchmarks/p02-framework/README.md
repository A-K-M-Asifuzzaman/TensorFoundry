# Archived: Next.js and Astro compared (P02)

**This folder is a record, not part of the project's build.** It is not in the pnpm workspace, so nothing here is installed, built or published. Do not update it and do not copy from it. New work follows the [integration guide](../../docs/astro-integration.md).

| What | Where |
| --- | --- |
| Result and method | [P02 framework comparison](../../docs/benchmarks/P02-FRAMEWORK-COMPARISON.md) |
| Decision | [ADR-0011](../../docs/adr/0011-astro-static-site.md) |
| Next.js version | [next/](next/), Next.js 16.5.1 |
| Astro version | [astro/](astro/), Astro 7.5.1 |
| Parts used by both | [shared/](shared/) |
| Raw results | [results.json](measure/results.json), computed by [measure.ts](measure/measure.ts), served by [server.ts](measure/server.ts) |
| Network and processor | "Slow 4G": 150 ms added to each request, 1.6 Mbit/s down, 0.75 Mbit/s up, processor 4 times slower. Set in `measure.ts`, repeated in `results.json` under `profile` |
| Exact versions of all packages | `pnpm-lock.yaml` of the commit below |

## Commits

| Commit | Meaning |
| --- | --- |
| `33b24cc` | `results.json` was measured here |
| `df9efee080c493f66f8c880e7d9d974448c07e2b` | Last commit where this folder is in the workspace. Use it to repeat the measurement. The laboratory changed in between (PL-04 1.1.0), so the files are about 1,700 bytes larger |

## Repeat it

In a new, empty folder, with the tools named in the [development guide](../../docs/development.md#set-up):

```sh
git clone https://github.com/A-K-M-Asifuzzaman/TensorFoundry.git && cd TensorFoundry
git checkout df9efee080c493f66f8c880e7d9d974448c07e2b
pnpm install --frozen-lockfile && pnpm browsers
pnpm --filter @benchmark/next build
pnpm --filter @benchmark/astro build
pnpm --filter @benchmark/measure start     # about 4 minutes; overwrites results.json in that folder
```

Sizes should be equal to the byte for the same commit. Times depend on the machine.

## What the independent audit found

- **P02-R01** built and measured both again. Sizes were the same to within one byte. Paint and time until ready: 440 and 1,430 ms for Next.js, 296 and 1,029 ms for Astro. It recommended Astro with React.
- **P02-F05:** the Astro build loaded a package `cookie` from a folder above the repository and failed. **This archived version still has that fault.** If the build stops with `parseCookie`, clone into a folder that has no `node_modules` above it. The site is corrected; see the [P02-M01 record](../../docs/phases/P02-M01-ACCEPTANCE.md).
- **Known weaknesses:** the recorded lockfile contains `css-what` 7.0.0 with three moderate advisories (GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff). It runs only while building. Build this commit on your own machine only and do not publish the result.
