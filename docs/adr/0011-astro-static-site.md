# ADR-0011: Astro with React islands for the static learning platform

**Status:** Proposed, 2026-12-16, for acceptance with the migration. The owner selected Astro with React on 2026-12-16 ([P02 record](../phases/P02-ACCEPTANCE.md#acceptance-by-the-owner)). This record supersedes [ADR-0001](0001-local-first-static-web.md) only when the owner accepts phase P02-M01. Until then ADR-0001 is in force.

## Context
ADR-0001 chose Next.js with static export. It names the reasons to look again: the plain page of P01 needing more than 120 KB of JavaScript was one, and it needed 136,767 bytes with gzip to show one heading, one sentence and one link. The audit P01-R01 therefore asked for a comparison with a working laboratory before P03.

The parts of ADR-0001 that do not concern the framework stay as they are: laboratories compute in the browser, guests need no server, and signed-in pages will call an API.

## Evidence
The same laboratory page was built in both frameworks and measured by the author. The independent audit P02-R01 built and measured it again.

| On a laboratory page | Next.js, author / audit | Astro, author / audit |
| --- | --- | --- |
| External JavaScript, gzip | 155,010 / 155,010 bytes | 81,740 / 81,740 bytes |
| First visit in total, gzip | 175,688 / 175,687 bytes | 91,857 / 91,857 bytes |
| Largest Contentful Paint, imitated slow 4G | 440 / 440 ms | 304 / 296 ms |
| Laboratory ready, imitated slow 4G | 1,430 / 1,430 ms | 1,044 / 1,029 ms |

Both pass every limit of the project. Full comparison: [P02 framework comparison](../benchmarks/P02-FRAMEWORK-COMPARISON.md). No real phone was used.

## Options
| Option | For | Against |
| --- | --- | --- |
| Astro with React islands | A reading page sends no JavaScript; a laboratory page about half as much | More packages while building; islands do not share memory across pages; each change of lesson is a page load |
| Stay with Next.js | Faster change of lesson (89 against 274 ms on slow 4G), because it loads the next page in advance; far fewer packages; one React tree, so shared state is sometimes simpler | Every page carries React and the router, even one without any control |
| Astro without React | Smallest download | Laboratory components and the later dashboard would need a second way to build interfaces |

Astro is not better in general. It fits this project because most pages are for reading, connections may be weak, and today the move costs one page.

## Decision
Use Astro, static output only, with React for the parts that react to the learner.

- **Pages are HTML written at build time.** Text, formulas and navigation need no JavaScript. A page without an island loads no script, and the build check enforces this.
- **Only a laboratory is an island.** An island is a React component that the page names with a `client:` instruction.
- **Algorithms stay outside.** `packages/kernels`, `packages/runtime` and `reference` know neither Astro nor React.
- **No server features:** no adapter, server islands, actions, sessions or middleware.

## Consequences
**Shared learning state.** Islands are separate React trees, and moving to another lesson discards memory. What must survive is kept in browser storage behind one small module that checks what it reads. P04 builds it; the [integration guide](../astro-integration.md#shared-learning-state) states who owns what.

**Signed-in pages (P11).** The dashboard can be one React island with its own routes below one address, calling the API from the browser. This was not tested. It is the weakest point of the decision.

**Dependencies.** Two are new in the site: `astro`, which builds it, and `@astrojs/react`, which makes React components work in it. `next` is removed. `@astrojs/check` is new for development, because the TypeScript compiler cannot read `.astro` files. It does not support TypeScript 7 yet, so `apps/web` alone uses TypeScript 6. Astro brings several hundred packages that run while building and are not sent to a browser. That is more code to trust on the build machine.

**Security.** The site has no server, so the weaknesses of a server framework do not apply. Three advisories in `css-what`, deep inside Astro, are closed by a pinned version. Astro writes small scripts into a page with an island; its Content Security Policy option lists their hashes, and a test runs a laboratory under it. Packages from a folder above the repository can no longer enter the build (audit finding P02-F05). Evidence: [P02-M01 record](../phases/P02-M01-ACCEPTANCE.md).

**Hosting.** Addresses end with a slash. The host must serve `404.html` for unknown addresses and send the response headers, as before.

## Migration and return
The move replaces `apps/web` only, in one pull request. To return, revert its merge commit: the scientific packages, references and tests did not change, so nothing else has to follow. This stays cheap until P03 adds layouts and components. After that the React components could still move, but the `.astro` pages would be written again.

## Revisit when
- The dashboard needs shared state or routes that one island cannot hold (decided in P11 with a working page).
- A change of lesson on a real phone takes more than 1 second, or sharing state between lessons needs more than one module (P04).
- A laboratory page exceeds its budget of 300 KB of JavaScript.
- Astro stops fixing security problems in the version in use, or drops static output or React.
