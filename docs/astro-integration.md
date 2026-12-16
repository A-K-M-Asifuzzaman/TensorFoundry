# Building on Astro: guide for P03 and P04

**For:** the agents and people who build the design system (P03) and the first lesson (P04). **Basis:** [ADR-0011](adr/0011-astro-static-site.md). Commands are in the [development guide](development.md).

Today the site has a status page and a page for unknown addresses. Sections marked **tested** are covered by a test in this repository. The others are rules for work that has not been built.

## In one minute

| You are adding | Use | Sends JavaScript |
| --- | --- | --- |
| Text, formula, table, navigation, frame of a page | An `.astro` file | No |
| A laboratory, a quiz, anything that keeps state | One React island | Yes |
| A control that HTML already has, such as `<details>` or a link | HTML | No |
| An algorithm | `packages/kernels`, never `apps/web` | Inside the worker |

If a page has no island, it must load no script. `pnpm build` fails otherwise.

## Layouts and pages (tested)

`src/layouts/Page.astro` is the only frame: language, title, icon, `<main>`. Extend it, or wrap it in a lesson layout. Do not write a second `<html>` element.

A file in `src/pages` becomes an address that ends with a slash: `lesson-1.astro` becomes `/lesson-1/`. Write internal links with the slash. Then add the file to `PAGES` in `scripts/check_build.ts`; the build refuses a page that nobody listed. Files in `test/` are never part of the site.

## React islands (tested)

```astro
---
import Page from "../layouts/Page.astro";
import { LabIsland } from "../components/lab-island";
---
<Page title="Gradient descent">
  <h1>Gradient descent</h1>
  <LabIsland client:load />
</Page>
```

- **One island for each laboratory**, not one for each button. Parts that share state belong to one React tree.
- `client:load` starts at once. `client:visible` waits until the learner scrolls to it; use it for a laboratory below the first screen, and measure it.
- Astro renders the island to HTML at build time. Its first render must not read `window`, storage, the clock or the language of the browser; do that in an effect. Otherwise the HTML and the first render in the browser differ.
- Functions cannot be passed from an `.astro` file to an island. Create the worker in a small component, as `apps/web/test/island/src/lab.tsx` does.

## Packages that stay independent (tested)

`packages/kernels` and `packages/runtime` import neither Astro nor React, and `pnpm check` refuses it. An island talks to `LabSession` from the runtime and renders what it reports. If a page seems to need a change in a kernel, the change belongs in the component.

## Workers (tested)

```ts
new Worker(new URL("./lab.worker.ts", import.meta.url), { type: "module" });
```

Write it exactly like this, in one expression: the build finds the worker by this text and gives it a hashed file on the same site. The worker file contains one import. Never create a worker from a text or a `blob:` address; the security policy would have to become weaker.

## Scripts and the security policy (tested on the test page)

Astro puts small scripts into a page with an island. `security: { csp: true }` writes their hashes into the page. The test page runs a laboratory and its worker under that policy, and a script that the build did not write is refused. **The site itself does not set the option yet**, because its pages have no script. Turn it on in `astro.config.ts` with the first island.

- **No `style` attributes.** The policy refuses them. Use style sheets and classes. For a value that changes, set SVG attributes such as `cx` and `width`, or set a property from script with `element.style`. `packages/lab-ui`, a plain test page, still has such attributes and loses them under the policy. Do not copy it.
- **Code blocks need a decision first.** Astro's built-in highlighting (Shiki) writes inline styles, and Astro warns about this when the policy is on (audit finding M01-F02). Before the first code block, choose highlighting that uses classes and a style sheet, and test it under the policy in three engines. Do not weaken the policy for it.
- No `onclick="..."`, no `javascript:` address, no script from another site, no `unsafe-inline`.
- A policy inside a page cannot forbid that other sites frame it. `frame-ancestors` and the other headers of [document 16](planning/16-SECURITY-AND-PRIVACY.md) come from the host, before any release.

## Two languages

Each language gets its own page, written at build time, so a reader downloads one language and the page works without JavaScript. Suggested addresses: `/en/...` and `/bn/...`, with `<html lang>` set from the address. `Page.astro` has `lang="en"` fixed today; give it a property when the first Bangla page arrives. Texts come from content files ([ADR-0010](adr/0010-content-as-files.md)), are checked while building, and are passed to an island as plain properties. The language switch is a link to the same lesson in the other language. Bangla needs a reviewer before it is published.

The benchmark switched the language inside one page instead. That was enough to compare frameworks and is not the pattern to follow.

## Formulas

Write MathML into the page at build time. It needs no script and no font service. P03 tests with real screen readers whether it is read well in both languages, and gives each equation a text alternative if not. A formula that changes with the laboratory is part of the island and shows the same quantity in the same colour as the chart.

## Moving between lessons

Plain links. Each lesson is a page of its own, so the back button, bookmarks and opening in a new tab work without code. In the benchmark the change took 274 ms on an imitated slow 4G connection, against 89 ms for Next.js. If P04 finds this too slow on a real phone, try loading the next page in advance (`prefetch`) first. Astro's client-side router keeps old scripts running between pages; treat it as a decision that needs its own tests.

## Shared learning state

| State | Owner | Lives in |
| --- | --- | --- |
| Current step, trace, random generator | `LabSession` and its worker | Memory. Ends with the page |
| Prediction, chosen settings, whether a result may be shown | The island | React state, saved through the module below |
| Language | The address | - |
| What must survive a change of lesson | **One module**, for example `src/state.ts` | Browser storage |
| Progress of a signed-in learner (P11) | The API; the browser keeps a queue | Server |

Rules for that module: it alone touches storage; it writes a version number; it treats what it reads as untrusted, checks it and drops what does not fit; it works when storage is blocked or full; it stores no name and no email address. Two islands on one page share it by import, because the build gives both the same copy. Export and import of experiments stay in the runtime format `tf-experiment/1`.

## Signed-in sections later (P11)

Not built and not tested. The plan: one address such as `/teach/` with one React island that has its own routes and calls the API from the browser. Pages are public files, so a page must contain nothing secret; the API checks every request. Do not add an Astro adapter, server island, action or middleware for this: each needs a server, and ADR-0011 excludes it.

## Before you open a pull request

1. The new page is in `PAGES`, and a page with an island has its own rule and size limit in `check_build.ts` (300,000 bytes of JavaScript after gzip).
2. Each page has a Playwright test with axe, and each control a keyboard test, in three engines.
3. `pnpm check`, `pnpm build` and `pnpm test:e2e` pass.
