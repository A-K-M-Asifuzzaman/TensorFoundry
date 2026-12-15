# 03. Learning methodology

## The cycle

| Step | Learner does | System does | Evidence kept |
| --- | --- | --- | --- |
| Predict | Draws a curve, picks an outcome or enters a number, then rates confidence | Hides the result; accepts "I don't know" | Prediction, confidence |
| Experiment | Changes one variable first, then explores | Runs the real algorithm from a recorded seed | Configuration |
| Observe | Compares the prediction overlay with the result and inspects state | Points to the largest difference, without explaining it yet | Steps inspected |
| Explain | Chooses a mechanism or writes a short reason | Gives feedback linked to the chosen mechanism | Explanation choice |
| Implement | Completes the key step in Python | Runs checks that name the failing property | Checks passed |
| Evaluate | Answers items with no help available | Updates the mastery estimate | Response |
| Transfer | Solves a problem in a new setting | Withholds the worked solution until an attempt | Response |

Predicting first and then comparing is supported by [Crouch et al., 2004](https://works.swarthmore.edu/fac-physics/203). The full seven-step cycle is our design and has not been tested.

## Cognitive load rules

1. The first run exposes **one** control. Others unlock after the first comparison.
2. One new symbol is introduced at a time, next to the quantity it names.
3. The equation, the number and the mark share a highlight, so the learner does not search for the match.
4. Animation shows change in state and never runs on its own. Step and pause are always available.
5. Text beside a running experiment stays under 60 words. Longer explanation belongs before or after the run.
6. A lesson teaches one main idea and targets one main misconception.
7. Worked examples fade: complete, then one missing step, then only the goal.

## Beginner and advanced modes

| | Beginner | Advanced |
| --- | --- | --- |
| Starting point | Worked example, then one control | Open problem, worked example on request |
| Mathematics | Numbers first, then symbols | Derivation first, with proofs linked |
| Controls | Safe range | Full range, including settings that fail |
| Hints | Offered after two unsuccessful attempts | On request only |

The same computation runs in both modes. The default is beginner, because a [meta-analysis of the expertise reversal effect](https://d-nb.info/1398457086/34) found that helping novices matters more than withholding help from experts. Learners can switch at any time.

## Learning objective template

Every objective must fill in all nine fields before implementation:

| Field | Example: learning rate in gradient descent (L05) |
| --- | --- |
| Required knowledge | MA-04 derivatives, MA-05 partial derivatives |
| Common misconception | `MC-LR`: a larger learning rate always trains faster |
| Experiment design | Same surface and start, vary only the learning rate, predict the path first |
| Controls | Learning rate 0.001 to 0.1; start point; steps |
| Observable outputs | Path, loss by step, gradient vector, update size |
| Expected behaviour | Smooth descent, then overshoot that still converges, then divergence above 2/L |
| Assessment strategy | Choose the trace that matches a stated rate on an unseen surface |
| Corrective feedback | Show the sign of (1 − lr·curvature) at the step where the path overshoots |
| Transfer | Explain a diverging training log for a linear model with one unscaled feature |

Controls, outputs and expected behaviour for each pilot laboratory are in [09](09-PILOT-LAB-SPECIFICATIONS.md). Misconceptions, assessment, feedback and transfer for each lesson are in [04](04-CURRICULUM.md).

## Assessment items

Each lesson has three formative items: one **prediction** item, one **diagnostic** item whose wrong options each map to a named misconception, and one **transfer** item. That makes 120. A further 20 cumulative review items serve spaced practice, and 60 secure items form three parallel 20-item tests. **The total is 200.**

An item is ready only when:

- its objective, correct answer, solution and misconception mapping are recorded;
- someone other than its author has solved it without seeing the answer;
- a subject reviewer has approved it, and a Bangla reviewer has approved its translation;
- its numbers have been recomputed by a script where possible.

## Feedback and hints

Hints move through five levels: (1) restate the goal, (2) point to the relevant observation, (3) name the principle, (4) show a similar worked step, (5) give the solution with a new practice problem. The learner sees the level number. Level 5 is never hidden, because being stuck without an exit teaches little, but using it means the item does not count as independent evidence of mastery.

Feedback says what happened, why, and what to try next. It never praises a wrong answer or comments on the person.

## Bangla and English

- English technical terms stay visible beside Bangla explanations, because examinations, documentation and code use English.
- A single glossary controls terms. Each entry has the English term, the Bangla term, a pronunciation where useful, one definition in each language and an approving reviewer.
- Mathematical notation, code and numerals inside code stay unchanged in both languages.
- Translation is of meaning, not word by word, and is reviewed by a bilingual person with subject knowledge.

Starter entries below are **drafts that need review**.

| English | Draft Bangla | Note |
| --- | --- | --- |
| gradient | গ্রেডিয়েন্ট (সবচেয়ে দ্রুত বৃদ্ধির দিক ও হার) | Keep the transliteration. ঢাল (slope) is right for one variable only; with several, the gradient is a vector that points towards the steepest increase, so descent goes the opposite way |
| learning rate | লার্নিং রেট (শেখার হার) | |
| overfitting | ওভারফিটিং (অতি-অভিযোজন) | Check current academic use |
| probability | সম্ভাবনা | Established term |
| matrix | ম্যাট্রিক্স | Established term |
| attention | অ্যাটেনশন (মনোযোগ) | Warn that it is not human attention |

## How we will know the method works

The pilot can show whether learners finish the cycle, where they stop, and how scores change. It cannot show that the method is better than other teaching: at most it compares students who have started with students who are still waiting. See [15](15-STUDENT-PILOT.md).
