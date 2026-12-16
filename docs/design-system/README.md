# TensorFoundry Design System (`@tensorfoundry/ui`)

**Direction:** *the marked-up instrument* ([document 13](../planning/13-DESIGN-SYSTEM.md)).  
**Token version:** `1.0.0` (`DESIGN_TOKENS_VERSION` in `packages/ui/src/tokens/tokens.ts`).  
**Working name:** `TensorFoundry` (temporary working name; no permanent brand mark or logo assets).

## Core principles

1. **Prediction ink is the one expressive element — and only appears for genuine numeric/drawn predictions.** Learner-authored drawn or numeric predictions appear in ochre (`--tf-prediction`) with a dashed line and hollow diamond marks. Choice and text predictions remain textual notes beside the chart and never synthesize fake curves or numeric difference brackets. Results appear in blue (`--tf-computed`) with a solid line and filled circular marks; when genuine numeric predictions overlap computed steps, a thin difference bracket (`Δ`) highlights the largest difference at explicitly drawn steps.
2. **Rules and spacing, never card grids.** Work surfaces use `0 px` radius (`--tf-radius-surface`), controls use `4 px` (`--tf-radius-control`), and only menus and dialogs cast shadows (`--tf-shadow-floating`). Spacing uses `4, 8, 12, 16, 24, 32 px` only; layers use `0, 10, 20, 30, 40, 50` only.
3. **Strict Content Security Policy (CSP) by construction.** Zero inline `style="..."` attributes, zero inline event handlers, zero third-party font or script requests. Syntax highlighting (`CodeView` + `tokenizeCode`) uses CSS classes only (resolving `M01-F02`), and `apps/web/astro.config.ts` enforces `default-src 'self'`, `base-uri 'none'`, `object-src 'none'`, `form-action 'self'`, `connect-src 'self'`, `img-src 'self' data:`, `font-src 'self'`, and `worker-src 'self'`.
4. **Honest provenance and step-keyed data.** Every `ChartFrame` requires an explicit `provenance` prop (`"computed" | "precomputed" | "illustrative"`). Predictions and results join strictly by step key (`joinSeriesByStep`): missing predictions show `—` in tables and blank cells in exported CSVs, and CSV exports start with `# provenance: <kind>`.
5. **Undefined is never zero, and finite display limits are never misrepresented.** `formatNumber`, `formatTick`, and `splitFiniteSegments` render `undefined`, `null`, `NaN`, and `±Infinity` as `—` / `±∞` and explicit chart gaps — never `0`. When an experiment exceeds a visualization ceiling while remaining finite, the UI states the display limit and retains the last finite state rather than reporting undefined values.
6. **Pixel-true scientific charts.** `ChartFrame` sizes its SVG dynamically via `ResizeObserver` so chart axis and tick labels always render at `>= 13 CSS px` across desktop, tablet, mobile portrait, and `640 × 360` landscape without viewBox text shrinking. Linear axis ticks are implemented in P03 (`computeAxisTicks`, bounded to `MAX_PLOT_POINTS = 5000`); logarithmic axes are **not** yet implemented and are scheduled for **P04/P06** when log-scale loss laboratories are built.
7. **Theme stability without JavaScript.** `tokens.css` supports native `@media (prefers-color-scheme: dark)` when no explicit light override is set, preventing dark-mode flash and working with JavaScript disabled. Explicit light/dark user selection persists locally via the two-button `ThemeSwitcher`.

## Do and Don't

| Area | Do | Don't |
| --- | --- | --- |
| Prediction vs. result | Show ochre dashed ink only for genuine drawn/numeric predictions; show learner text/choice verbatim as a note | Never invent a loss curve from text or choice answers; never leak final answers or behavior labels before the learner predicts |
| Data classes | Use Okabe-Ito marks (`--tf-class-a` through `--tf-class-d`) paired with distinct marker shapes; write all labels in `--tf-ink` or `--tf-ink-muted` | Never set text in Okabe-Ito colours; never use sky (`#56B4E9`) or orange (`#E69F00`) on light panels |
| Styling under CSP | Use CSS classes, `data-*` attributes, `<progress>`, and SVG geometry attributes (`x`, `y`, `cx`, `cy`, `d`) | Never add `style="..."` attributes, `unsafe-inline`, or Shiki inline-styled code blocks |
| Bilingual pages | Serve separate `/en/...` and `/bn/...` static pages linked by plain `<a>` elements; import `fonts-bengali.css` only where Bengali script renders | Never load Bengali `.woff2` subsets on English-only pages; never leave untranslated English ARIA labels on Bangla routes |
| Controls & focus | Keep the 2 px `--tf-computed` focus outline with 2 px offset visible; use native `<dialog>.showModal()` for drawers; preserve focus on state transitions; use `scroll-padding-top` below sticky visuals | Never drop focus to `document.body`; never let a sticky chart cover focused controls; never label two unrelated resets identically |
| Copy | Use calm, literal, distinct verbs (`Save prediction`, `Run 20 steps`, `Reset experiment`, `Reset parameter`) and explicit error next steps | No exclamation marks, praise for clicking, streaks, fabricated progress checkmarks, gradients, or sample numbers on empty dashboards |

## Components (`packages/ui`)

- `PredictionGate`: controlled `submitted` + `hypothesisKey` support; choose, draw (plot-area pointer mapping + numeric keyboard inputs where blank = omitted), or type; confidence 1–5; `"I don't know yet"`; focus-preserving Save/Edit transitions.
- `ParameterControl`: controlled value sync (clears stale draft/error on external update), synchronized slider and numeric input, unit, range hint, `"Reset parameter"`, invalid alert state, and disabled state with reason text.
- `RunBar`: Run, Pause/Stop, Next step, Back, `"Reset experiment"`, Seed, tabular step counter, computing-over-300ms notice, distinct `display-limit` vs `diverged` states, limit-reached state, and focus restoration when Stop/Pause unmounts.
- `ChartFrame`: provenance badge, greyscale verification toggle, pixel-true `ResizeObserver` SVG sizing (`>= 13 px` labels), step-keyed table view and CSV export (`# provenance:`), linked chart marks (`loss`, `state`, `eta`, `grad`), textual prediction notes, and bounded `MAX_PLOT_POINTS = 5000` plotting.
- `StateInspector`: table/tree toggle, changed-value marking, explicit `—` for missing values, and JSON copy.
- `CodeView`: read-only CSP-safe class-highlighted code (`python`, `typescript`, `plain`) in `JetBrains Mono`, active execution line (`>= 4.5:1` contrast verified for every syntax token), and linked term buttons.
- `MathFormula` + `useLinkedTerm`: native MathML (`--tf-font-math` fallback stack) in an independent horizontal scroll box (supporting fractions, partial derivatives, superscripts/subscripts, summations, matrices, and wide equations), plain-language spoken alternative, separate preview vs pin linking (hover/focus previews; click/Enter pins; Escape clears), and LaTeX copy.
- `HintLadder`: progressive level indicator, next hint reveal, `allowSolution` gate to prevent pre-run answer leakage, and reset.
- `ComparisonTable`: differences sorted first; equal settings collapsed behind an expandable toggle.
- `Notice`, `PythonLoadingNotice`, `EmptyDashboardState`: calm status/alert notices with explicit next actions, Python download progress with localized digits and *"Continue without Python"*, and empty state without fake numbers.
- `WorkspaceShell` + `ThemeSwitcher`: independent desktop 3-pane vertical columns (`>= 1280 px`), native modal `<dialog>` drawer (`768–1279 px`), sticky mobile portrait visual (`< 768 px`, PredictionGate before RunBar, `scroll-padding-top` anti-occlusion), landscape split (`640–932 × <= 480 px`, scoped strictly to `.tf-workspace--lab` so 200% zoom never clips specimen routes), and `320 px` / 200% zoom with zero horizontal overflow.

## Development Specimen Routes & Publication Rule (`F31`)

All four P03 specimen routes emit `<meta name="robots" content="noindex, nofollow" />` and carry a visible `Development specimen` / `উন্নয়নকালীন নমুনা` badge:

- English design system: `/en/design-system/`
- Bangla design system: `/bn/design-system/`
- English interactive gradient descent specimen (`Illustrative`, validated against `reference/tf_reference/gradient_descent.py`): `/en/workspace/`
- Bangla interactive gradient descent specimen (`চিত্রিত উদাহরণ`): `/bn/workspace/`

**Publication rule:** `noindex` prevents search-engine indexing of unfinished development specimens; it is **not** access control. Before any public production deployment (P04/P10), unfinished specimen routes must either be excluded from the production build or explicitly approved by the owner as public design documentation.

## Related records

- [Font license, subsetting, coverage and budget record](FONT-LICENSES.md)
- [macOS VoiceOver manual testing checklist](VOICEOVER-CHECKLIST.md)
- [P03 acceptance record](../phases/P03-ACCEPTANCE.md)
- [P03-C01 remediation record](../phases/P03-C01-REMEDIATION.md)
