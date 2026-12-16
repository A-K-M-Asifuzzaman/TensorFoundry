# TensorFoundry Design System (`@tensorfoundry/ui`)

**Direction:** *the marked-up instrument* ([document 13](../planning/13-DESIGN-SYSTEM.md)).  
**Token version:** `1.0.0` (`DESIGN_TOKENS_VERSION` in `packages/ui/src/tokens/tokens.ts`).  
**Working name:** `TensorFoundry` (temporary working name; no permanent brand mark or logo assets).

## Core principles

1. **Prediction ink is the one expressive element.** Learner predictions are always ochre (`--tf-prediction`) with a dashed line and hollow diamond marks. Computed or illustrative trajectories are always blue (`--tf-computed`) with a solid line and filled circular marks. When results appear, the prediction stays visible with a thin difference bracket (`Δ`) so both remain distinguishable in pure greyscale.
2. **Rules and spacing, never card grids.** Work surfaces use `0 px` radius (`--tf-radius-surface`), controls use `4 px` (`--tf-radius-control`), and only menus and dialogs cast shadows (`--tf-shadow-floating`). Spacing uses `4, 8, 12, 16, 24, 32 px` only; layers use `0, 10, 20, 30, 40, 50` only.
3. **Strict Content Security Policy (CSP) by construction.** Zero inline `style="..."` attributes, zero inline event handlers, zero third-party font or script requests. Syntax highlighting (`CodeView` + `tokenizeCode`) uses CSS classes only (resolving `M01-F02`).
4. **Honest provenance on every result.** Every `ChartFrame` requires an explicit `provenance` prop (`"computed" | "precomputed" | "illustrative"`). Unmarked charts are impossible by type.
5. **Undefined is never zero.** `formatNumber`, `formatTick`, and `splitFiniteSegments` render `undefined`, `null`, `NaN`, and `±Infinity` as `—` / `±∞` and explicit chart gaps — never `0`.

## Do and Don't

| Area | Do | Don't |
| --- | --- | --- |
| Prediction vs. result | Keep ochre dashed predictions visible beside solid blue trajectories with a difference bracket | Never reuse ochre or blue for unrelated chart categories; never hide the learner's prediction after running |
| Data classes | Use Okabe-Ito marks (`--tf-class-a` through `--tf-class-d`) paired with distinct marker shapes; write all labels in `--tf-ink` or `--tf-ink-muted` | Never set text in Okabe-Ito colours; never use sky (`#56B4E9`) or orange (`#E69F00`) on light panels |
| Styling under CSP | Use CSS classes, `data-*` attributes, `<progress>`, and SVG geometry attributes (`x`, `y`, `cx`, `cy`, `d`) | Never add `style="..."` attributes or Shiki inline-styled code blocks |
| Bilingual pages | Serve separate `/en/...` and `/bn/...` static pages linked by plain `<a>` elements; import `fonts-bengali.css` only where Bengali script renders | Never load Bengali `.woff2` subsets on English-only lesson pages; never translate labels mechanically |
| Controls & focus | Keep the 2 px `--tf-computed` focus outline with 2 px offset visible; keep main touch targets at least `44 × 44 px`; show nearby text explaining why a control is disabled | Never remove `:focus-visible`; never leave a disabled button without an explanation; never show a bare spinner over 300 ms |
| Copy | Use calm, literal verbs (`Run 20 steps`, `Compare with my prediction`) and explicit error next steps | No exclamation marks, praise for clicking, streaks, badges, gradients, or sample numbers on empty dashboards |

## Components (`packages/ui`)

- `PredictionGate`: choose, draw (pointer + numeric keyboard inputs), or type; confidence 1–5; `"I don't know yet"`; editable before re-running.
- `ParameterControl`: synchronized slider and numeric input, unit, range hint, reset, invalid alert state, and disabled state with reason text.
- `RunBar`: Run, Pause/Stop, Next step, Back, Reset, Seed, tabular step counter, computing-over-300ms notice, diverged state, and limit-reached state.
- `ChartFrame`: provenance badge, greyscale verification toggle, accessible table view, CSV export, prediction overlay, difference bracket, and summary text.
- `StateInspector`: table/tree toggle, changed-value marking, explicit `—` for missing values, and JSON copy.
- `CodeView`: read-only CSP-safe class-highlighted code (`python`, `typescript`, `plain`), active execution line, and linked term buttons.
- `MathFormula`: native MathML in an independent horizontal scroll box, plain-language spoken alternative, keyboard-focusable linked terms, and LaTeX copy.
- `HintLadder`: progressive level indicator, next hint reveal, full solution, and reset.
- `ComparisonTable`: differences sorted first; equal settings collapsed behind an expandable toggle.
- `Notice`, `PythonLoadingNotice`, `EmptyDashboardState`: calm status/alert notices with explicit next actions, Python download progress with *"Continue without Python"*, and empty state without fake numbers.
- `WorkspaceShell`: five responsive layouts (`>= 1280 px` 3-pane collapsible, `768–1279 px` drawer + stacked guidance, `< 768 px` sticky visual <= 45% height, `640–932 × <= 480 px` landscape 2-column split, and `320 px` / 200% zoom with zero horizontal overflow).

## Specimen routes

- English design system: `/en/design-system/`
- Bangla design system: `/bn/design-system/`
- English interactive gradient descent specimen (`Illustrative`): `/en/workspace/`
- Bangla interactive gradient descent specimen (`চিত্রিত উদাহরণ`): `/bn/workspace/`

## Related records

- [Font license and subsetting record](FONT-LICENSES.md)
- [macOS VoiceOver manual testing checklist](VOICEOVER-CHECKLIST.md)
- [P03 acceptance record](../phases/P03-ACCEPTANCE.md)
