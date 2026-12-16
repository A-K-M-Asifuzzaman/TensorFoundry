# P02 framework comparison: Next.js and Astro

**For:** the repository owner, who decides before P03, and the independent reviewer. **Date:** 2026-12-16. **Author:** Claude (Opus 5.5).

**Since then.** The audit P02-R01 built and measured both again: the same 155,010 and 81,740 bytes of JavaScript, and 1,430 and 1,029 ms until the laboratory is ready (1,044 ms below). It recommends Astro with React as well. On 2026-12-16 the owner chose Astro with React. The move is a phase of its own, [P02-M01](../planning/19-IMPLEMENTATION-ROADMAP.md#framework-migration), which must also correct a fault that the audit found in the Astro build (P02-F05). [ADR-0001](../adr/0001-local-first-static-web.md) (Next.js) stays in force until that phase is accepted; [ADR-0011](../adr/0011-astro-static-site.md) is proposed to replace it. The benchmark is now [archived](../../benchmarks/p02-framework/README.md): it is no longer in the workspace, and the commands below work at commit `df9efee`.

The numbers below are those of 2026-12-16, commit `33b24cc`. The laboratory changed later (P02-C01), and both sites were built and run again with it: 156,630 and 83,447 bytes of JavaScript, ready after 1,431 and 1,047 ms. The difference is the same.

## Result

| On a laboratory page | Next.js 16.5.1 | Astro 7.5.1 with React | Astro compared with Next.js |
| --- | --- | --- | --- |
| JavaScript of the page, gzip | 155,010 bytes | 81,740 bytes | 73 KB less (−47%) |
| Everything downloaded on the first visit, gzip | 175,688 bytes | 91,857 bytes | 84 KB less (−48%) |
| Largest Contentful Paint, slow 4G | 440 ms | 304 ms | 136 ms earlier |
| Laboratory ready to use, slow 4G | 1,430 ms | 1,044 ms | 386 ms earlier (−27%) |
| Change to the second lesson, slow 4G | 89 ms | 274 ms | 185 ms slower |
| Slowest interaction, processor 4 times slower | 112 ms | 112 ms | Equal |

**Both pass the rule that the audit proposed** (at most 260 KB of JavaScript and an LCP of at most 2.5 s). By that rule alone Next.js may stay.

## Recommendation

**Move to Astro with React before P03.** It sends about half as much, works sooner on a slow connection, and did everything the Next.js version did with the same components. The people this project is for may have weak connections, and today the move costs one page. From P03 on it costs more with every component.

This is a judgement, not a forced result. Reasons to keep Next.js:

- It passes every limit, with 145 KB left of the 300 KB budget. Astro leaves 218 KB.
- Changing lessons is faster, because Next.js loads the next page in advance and keeps the old one alive.
- Its pages share state in memory. In Astro a change of lesson is a full page load, so shared state goes through session storage. Here that took the same 15 lines for both.
- Its dependency tree is smaller: 74 packages for production against 281.
- The instructor dashboard (P11) was not part of this test. In Astro it would be a React application inside one island.

If the owner chooses Astro, the next steps are an ADR that supersedes ADR-0001, then moving the status page and its output check. If the owner keeps Next.js, nothing changes. Either way, delete `benchmarks/p02-framework` afterwards. The laboratory packages know neither framework, so both choices keep them as they are.

## What was built

Both sites use the same files for everything except the framework's own wiring: the PL-04 kernel, the runtime and its worker, controls, two SVG charts, MathML formulas in the HTML, prediction gate, reset and replay, a second lesson, a switch between English and Bangla, and learning state shared by both lessons. The Bangla text is an unreviewed draft for this test only.

Before any measurement, the same script uses each site in Chromium, Firefox and WebKit: predict, run to the published result, seek, replay, reset, change the language, go to the second lesson, and check that the language and the prediction are still there. Both passed in all three, with no axe violation and no error in the console.

## Downloads

Bytes of the bodies that the server sent, gzip / Brotli.

| Part of the first visit | Next.js | Astro |
| --- | --- | --- |
| HTML | 8,227 / 6,812 | 4,268 / 3,538 |
| Scripts | 155,010 / 132,895 in 8 files | 81,740 / 71,271 in 3 files |
| Worker | 7,695 / 6,903 | 5,849 / 5,371 |
| Page data for navigation | 4,616 / 3,880 | None |
| Style file | 140 / 94 | Inside the HTML |
| **Total** | **175,688 / 150,584** | **91,857 / 80,180** |
| Of that, loaded in advance for the other lesson | 6,352 / 5,275 | None |
| Then, going to the second lesson | 0 | 4,225 / 3,487 |

Inline scripts are part of the HTML: 9 in Next.js (9,302 bytes, 2,512 with gzip) and 2 in Astro (5,053 and 1,992). A Content Security Policy must allow them in both. Astro's start-up script loads its islands with `import()`. Next.js fetched the second lesson, its HTML and its data, without a click.

## Times

Median [quartiles] in milliseconds, 15 visits for each site, taken in turns, each with an empty cache.

| Chromium 160, slow 4G, processor 4 times slower | Next.js | Astro |
| --- | --- | --- |
| First and Largest Contentful Paint | 440 [436, 444] | 304 [298, 304] |
| Laboratory ready | 1,430 [1,427, 1,445] | 1,044 [1,032, 1,046] |
| Total blocking time while loading | 43 [42, 44] | 42 [42, 44] |
| Longest task | 93 [92, 94] | 92 [92, 94] |
| Main thread busy | 253 [252, 254] | 200 [198, 204] |
| Slowest interaction | 112 [112, 112] | 112 [112, 112] |
| Change of lesson | 89 [76, 91] | 274 [267, 290] |

| Without throttling | Next.js: paint / ready / change | Astro: paint / ready / change |
| --- | --- | --- |
| Chromium 160 | 44 / 100 / 91 | 44 / 83 / 91 |
| Firefox 162 | 50 / 100 / 82 | 35 / 85 / 122 |
| WebKit 27.2 | 46 / 96 / 72 | 27 / 77 / 89 |

Without throttling the differences are a few hundredths of a second, which nobody notices.

The whole measurement ran twice, with 15 visits each time. These numbers are from the second run, after a small correction in the laboratory. Downloads changed by less than 1% in every row. Both sites became a little slower, and the gaps between them stayed the same: 383 ms and then 386 ms until the laboratory is ready.

## Work for developers

| | Next.js | Astro |
| --- | --- | --- |
| Files and lines of wiring | 9 and 96 | 9 and 75 |
| Packages for production, with indirect ones | 74 | 281 |
| Known vulnerabilities | None | 3 of moderate severity, all in `css-what`, which runs only while building |
| Build, after the first time | 1.3 to 1.4 s | 0.5 s |
| Interactive parts | Marked with `"use client"`; one React tree | Marked with `client:load`; separate trees that share a module |

## How it was measured

- MacBook with an Apple M3 Pro, macOS 27.2.1, Node.js 26.15.0. Production builds, served from this machine.
- One server for both: HTTP/2, the same compression, hashed files cached for a year, HTML checked again each time. A throwaway certificate, trusted in Chromium so that its cache works.
- "Slow 4G": 1.6 Mbit/s down, 0.75 Mbit/s up, 150 ms added to each request by Chromium. The processor is slowed 4 times by Chromium. This imitates a phone; it is not one.

```sh
pnpm install --frozen-lockfile && pnpm browsers
pnpm --filter @benchmark/next build
pnpm --filter @benchmark/astro build
pnpm --filter @benchmark/measure start     # about 4 minutes
```

Every number is in [results.json](../../benchmarks/p02-framework/measure/results.json), computed by [measure.ts](../../benchmarks/p02-framework/measure/measure.ts).

## Not measured

| What | Why |
| --- | --- |
| Throttled Firefox and WebKit | Their automation has no network or processor throttling |
| Blocking time, long tasks and main-thread time in Firefox and WebKit | The engines do not report them |
| Slowest interaction in Firefox | It reported no entry above its threshold, so there is no number |
| Interaction to Next Paint as users see it | It needs visits by real people. The value here is the slowest of seven scripted interactions |
| Real phones and real networks | Planned for P04 |
| Astro with client-side navigation, or with islands that load when visible | The plainest form of each framework was compared |
| Images, fonts and a design | P03 |
