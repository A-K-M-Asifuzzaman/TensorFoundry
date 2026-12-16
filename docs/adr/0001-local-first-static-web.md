# ADR-0001: Local-first static web application

**Status:** Superseded, 2026-12-16, by [ADR-0011](0011-astro-static-site.md), which replaces the choice of Next.js. That laboratories compute in the browser, that guests need no server and that signed-in pages call an API still holds, and ADR-0011 repeats it. Before: Accepted, 2026-12-15, by the repository owner. Proposed 2026-12-15. Approval: [P00 acceptance record](../phases/P00-ACCEPTANCE.md#owner-approval).

## Context
Guests need laboratories with no account. Connections may be weak and the budget is close to zero. Instructors later need signed-in pages.

## Options
| Option | For | Against |
| --- | --- | --- |
| Next.js with static export | One React codebase for lessons and dashboard; large talent pool | Some server features are unavailable in an export |
| Astro with React islands | Very little JavaScript on reading pages | Laboratories are mostly interactive, so the gain is smaller; a second model for the dashboard |
| Vite single-page app | Simple | Public pages lose prerendered HTML |
| Server-rendered Next.js | All features | A server for pages that need none; more cost and failure |

## Decision
Use Next.js with TypeScript and static export. Laboratories compute in the browser. Signed-in pages are client-rendered and call the API.

## Consequences
Hosting is cheap and lessons survive an API outage. Response headers come from the host, not from Next.js. Next.js server actions and middleware must not be used.

## Revisit when
Export limits block a pilot requirement, the plain page in P01 needs more than 120 KB of JavaScript with gzip, or the first load exceeds its budget in P04. In the last two cases, compare Astro with a working page.
