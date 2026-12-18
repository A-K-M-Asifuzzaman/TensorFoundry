# ADR-0012: On a phone held upright, the lesson chart is not pinned

**Status:** Provisionally approved by the owner on 2026-12-18, subject to usability testing on physical phones. Proposed in P04-C03; the decision was recorded in P04-C04. If the phone sessions show that learners lose the chart while they change a setting, this decision is reopened. Until those sessions are done, it is not final.

## Context
[Document 13](../planning/13-DESIGN-SYSTEM.md) says: under 768 px "the visual stays pinned at up to 45% of the height while controls and text scroll under it. Run and step sit within thumb reach."

The lesson of P04 first pinned its visual. The P04-R01 audit found that this made an inner scroll area that trapped the finger and hid the prediction. P04-C02 removed the pinning, and P04-R03 (finding F8) recorded that this contradicts document 13 without a decision.

In a lesson the learner reads, predicts, runs and then explains, mostly one after the other, and on a phone each step needs the whole width. At 360 × 800 px, 45% is 360 px. The chart then gets at most about 280 px of height beside its legend and switch, and the prediction, the explanation and the exercises scroll in the remaining 440 px under a chart that does not change while they are read.

## Decision proposed
Under 768 px and in portrait, the lesson page is one column in the order of the cycle: prediction, chart, run bar with the learning rate directly below, settings, explanation, exercises. Nothing is pinned. The stage strip leads to each part, and "Explain the result" moves focus to the explanation after a run.

A phone held sideways keeps the rule of document 13: chart on the left at full height (at least 300 × 280 px at 640 × 360) and the run bar pinned at the bottom. Main touch controls stay at least 44 px high everywhere.

Clarification in P04-C04 (R04-05), which changes nothing about the decision on portrait: sideways, the run bar is pinned at the bottom of the right half, beside the chart and not under it. Everything after the chart scrolls in the right half. Before this, the run bar spanned both halves, so the chart had to give up height and the chart switch was 32 px. Also, a later section that spanned both halves scrolled under the pinned chart and hid focused answers.

This decision is for lesson pages only. Laboratory pages without a lesson keep the pinned visual of document 13.

## Options
| Option | For | Against |
| --- | --- | --- |
| Not pinned, in the order of the cycle (proposed) | No inner scroll area; every part gets the whole width; the order is the order of the work | The chart scrolls away while the learner reads the explanation of it |
| Pinned at 45% (document 13) | Chart always in view while scrolling | 440 px left for text and forms at 360 × 800; the earlier version trapped the finger; the run bar must also be in thumb reach |
| Pinned only after a run | Chart in view while explaining | Changes the layout during the cycle, which moves what the learner was reading |

## What would change it
Gate 1 and Gate 2 of [P04 human verification](../phases/P04-HUMAN-VERIFICATION.md): if learners on real phones lose the chart while explaining, or scroll back and forth between chart and question, the third option should be built and measured.
