# 13. Design system and visual handoff

**Reader:** Gemini, as design and frontend lead for P03 and P04. This is a specification. No interface has been built.

## Direction: the marked-up instrument

The product should feel like a precise instrument whose paper trace the learner has written on. The learner's own prediction is the one expressive element. Everything else stays quiet.

**Signature: prediction ink.** Whatever the learner predicts is drawn in ochre with a dashed line. Whatever the kernel computes is drawn in blue with a solid line. This holds in every chart, table, export and theme. When a result appears, the prediction stays, and a thin bracket marks the largest difference. The two colours are never used for anything else in a chart.

## Colour tokens

Contrast ratios were calculated with the WCAG formula against the panel colour.

| Token | Light | Ratio | Dark | Ratio | Use |
| --- | --- | --- | --- | --- | --- |
| background | `#F7F9FA` | | `#10171D` | | Page |
| panel | `#FFFFFF` | | `#18222B` | | Work surfaces |
| ink | `#16212B` | 16.3 | `#E8EEF2` | 13.8 | Main text |
| ink-muted | `#51606D` | 6.5 | `#A3B1BD` | 7.4 | Secondary text |
| rule | `#7C8A96` | 3.5 | `#6F7F8C` | 3.9 | Control borders and axes |
| computed | `#1D4F91` | 8.1 | `#8DB8F0` | 7.9 | Results, links, main action |
| prediction | `#9A5B00` | 5.4 | `#F0B45A` | 8.7 | Learner predictions |
| error | `#B3261E` | 6.5 | `#FF9B92` | 8.0 | Failure |
| success | `#1B6E4B` | 6.2 | `#7BD0A6` | 8.8 | Passed check |

Text tokens exceed 4.5:1 and the rule token exceeds 3:1 in both themes.

Data classes use blue `#0072B2`, vermillion `#D55E00`, green `#009E73` and purple `#CC79A7`, from the Okabe-Ito set made for colour-blind readers. All four exceed 3:1 on both panels, which is enough for marks and lines but **not for text**. Class names, legend labels and values are always written in `ink` or `ink-muted`, beside a coloured marker. Sky `#56B4E9` and orange `#E69F00` fall to about 2.3:1 on white, so use them in the dark theme only. Classes also differ by marker shape. Sequential data uses one hue from light to dark. Diverging data uses two hues with a neutral middle fixed at zero.

### Interaction tokens

These are used by every control, so that states look the same everywhere. Ratios against the panel are calculated like those above.

| State | Rule |
| --- | --- |
| Hover | Background mixed with 8% ink; no change of size |
| Pressed | Background mixed with 14% ink |
| Selected | 2 px `computed` bar on the leading edge, and a check mark or bold label |
| Focus | 2 px `computed` outline with a 2 px gap; never removed |
| Disabled | `ink-muted` text, dashed `rule` border, and the reason in text nearby |
| Invalid | `error` border, icon and message |

A hover, pressed or selected background must keep its text at 4.5:1 or more. P03 checks every pair automatically.

### Spacing and layers

Spacing uses 4, 8, 12, 16, 24 and 32 px only. Layers, from the bottom: page 0, pinned visual 10, drawer 20, menu 30, dialog 40, notice 50. No other values are allowed.

## Typography

| Role | Proposed family | Reason |
| --- | --- | --- |
| Interface and headings | Anek Latin with Anek Bangla | One family designed across both scripts |
| Long reading | Noto Serif with Noto Serif Bengali | Matching reading faces |
| Code and numbers | JetBrains Mono or IBM Plex Mono | Clear digits |

P03 must confirm licenses, file sizes and Bangla conjunct rendering before adoption. Fonts are self-hosted and subset by script, so readers do not download the one they are not using.

| Style | Size / line height |
| --- | --- |
| Lesson title | 32 / 40 |
| Section heading | 22 / 30 |
| Body | 18 / 30 English, 18 / 33 Bangla |
| Interface | 15 / 22 |
| Chart label | 13 / 18 minimum |

Body lines stay between 55 and 75 characters. Numbers that change use tabular figures so that they do not jump. Labels use sentence case.

## Mathematics

Equations are prerendered to HTML with MathML. A term can carry an ID that links it to a code line and a mark. Focus or hover on any of the three highlights all three. Wide equations scroll inside their own box, never the page. Copying gives LaTeX.

## Workspace

Desktop, 1280 px and wider:

```text
+--------------+--------------------------------------+------------------+
| Concept path | Title            mode  language       | Guidance         |
|              +--------------------------------------+                  |
| done         |                                      | Question         |
| current      |        Computed visual               | Equation         |
| next         |        with prediction overlay       | Current step     |
|              |                                      | Hint ladder      |
|              +--------------------------------------+                  |
|              | run  step  back  reset   seed  n/N   | Ask (if enabled) |
|              | controls                             |                  |
+--------------+--------------------------------------+------------------+
```

- The visual takes at least half of the width. Side panels collapse, and their state is remembered.
- 768 to 1279 px: the concept path becomes a drawer, and guidance moves below the visual.
- Under 768 px: one column. The visual stays pinned at up to 45% of the height while controls and text scroll under it. Run and step sit within thumb reach.
- Phone held sideways (width 640 to 932 px, height under 480 px): the pinned rule would leave no room for text. The visual takes the left half at full height, and controls and text scroll on the right. At 640 × 360 px the chart is at least 300 × 280 px, and the run bar stays visible.

Use rules and spacing to separate regions, not a grid of cards. Corners are 4 px on controls and 0 on work surfaces. Only menus and dialogs have shadows.

## Components

| Component | Must support |
| --- | --- |
| Prediction gate | Draw, choose or type; confidence; "I don't know"; edit before submitting |
| Parameter control | Slider with numeric input, unit, range, reset, invalid state |
| Run bar | Run, pause, step, back, reset, seed, step count, limit reached |
| Chart frame | Title, provenance label, summary, table view, export |
| State inspector | Tree or table, changed values marked, copy |
| Code view | Current line, linked terms, no editing inside laboratories |
| Hint ladder | Level shown, next level, full solution |
| Comparison table | Differences first, equal settings collapsed |
| Notice | Information, warning or failure, each with a next action |

## Motion

| Purpose | Duration |
| --- | --- |
| Control feedback | 100 ms |
| One algorithm step | 200 to 300 ms, adjustable, or instant |
| Panel change | 180 ms |

Motion shows a state change in the algorithm. There is no scroll-triggered decoration, parallax, floating object or looping background. With reduced motion set, every change is instant.

## States

| State | Design |
| --- | --- |
| First visit | One sentence and the prediction gate, with no tour |
| Computing over 300 ms | Step counter and a stop button, no bare spinner |
| Loading Python | Size, progress and "continue without Python" |
| Diverged | Last finite state, the step number, one sentence of explanation |
| Offline | Quiet notice; work continues |
| Empty dashboard | What will appear and when, with no sample numbers |

## Accessibility requirements

WCAG 2.2 AA. Targets are at least 24 px, with 44 px for main touch controls. Focus is a 2 px outline in the computed colour with a 2 px gap. Every drag has a keyboard and numeric alternative. The page works at 200% zoom and 320 px width. Language is marked on every Bangla and English passage. Each chart has a summary and a table.

## Writing

Plain, specific and calm. Buttons say what happens: "Run 20 steps", "Compare with my prediction". Errors say what happened and what to do. No exclamation marks, no praise for clicking, no invented urgency.

## Avoid

Gradient backgrounds, glowing neural networks, 3D objects without data, repeated card grids, badges and streaks, counters of users or success rates, stock illustrations, and small uppercase labels over every section.

## Handoff to Gemini

P03 deliverables:

1. Tokens as CSS variables for both themes, with an automated contrast check.
2. Type specimen with English, Bangla conjuncts, mathematics and code on one page.
3. Every component above in each state, with keyboard behaviour.
4. The workspace at 360, 768, 1280 and 1600 px wide, and at 640 × 360 px, in both themes and both languages.
5. A clickable gradient descent lesson with fixed data labelled "illustrative".

Review questions: Can a person tell prediction from result in greyscale? Can they finish the lesson with only a keyboard? Does the Bangla layout look designed and not just translated? Is there any mark without a meaning?
