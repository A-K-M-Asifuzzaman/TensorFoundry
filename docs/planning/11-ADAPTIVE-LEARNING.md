# 11. Adaptive learning

## Which parts need machine learning?

| Component | First version | Needs ML? |
| --- | --- | --- |
| Diagnostic onboarding | Graph-based question order with a stop rule | No |
| Concept mastery | Rule, with Bayesian knowledge tracing computed in the background | A small probabilistic model |
| Misconception classification | Wrong options and failed code checks map to named codes | No |
| Uncertainty | Evidence count and interval | No |
| Recommendation | Rule over the prerequisite graph | No |
| Personalized practice | Choose unseen items on weak concepts | No |
| Spaced review | Fixed intervals | No |
| Free-text explanation analysis | Not in the pilot | Perhaps later |

## Diagnostic onboarding

Up to 12 questions. It starts with concepts in the middle of the graph, moves to prerequisites after a wrong answer and to later concepts after a correct one, and stops when a starting lesson is clear. "I haven't learned this" counts as information and not as a mistake. Learners may skip it and choose a track. This placement test is separate from the pilot's pre-test.

## Mastery state shown to learners

| State | Rule |
| --- | --- |
| Not enough evidence | Fewer than 3 independent responses |
| Practising | 3 or more, and the next rule is not met |
| Ready to build on | At least 3 of the last 4 independent responses correct, including one transfer item |
| Review due | Was ready, and the review date has passed |

An independent response is a first attempt with hints at level 2 or below and no mentor help. Arena results are supporting evidence only. **No percentage is shown.**

## Bayesian knowledge tracing

Each concept has four parameters: initial knowledge P(L₀), learning P(T), guess P(G) and slip P(S). After a correct response:

P(L | correct) = P(L)(1 − S) / [P(L)(1 − S) + (1 − P(L))G], and then P(L) ← P(L | correct) + (1 − P(L | correct))T.

With P(L₀) = 0.30, T = 0.15, G = 0.20 and S = 0.10, the responses correct, correct, wrong, correct, correct give:

| After response | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| P(L) | 0.7098 | 0.9292 | 0.6781 | 0.9189 | 0.9836 |

These starting parameters are assumptions, not estimates. The fifth value shows the danger: five responses appear to give 98% certainty, although the number depends heavily on guessed parameters. Guess starts at 1 divided by the number of options.

### Uncertainty

The estimate is recomputed over a plausible range of parameters (G from 0.1 to 0.3, S from 0.05 to 0.2, T from 0.05 to 0.3, P(L₀) from 0.1 to 0.5). A wide range counts as "not enough evidence", whatever the central value is.

### When it may guide learners

It must beat two baselines on later responses from learners it was not fitted to: each learner's running average, and the rule above. The thresholds are in [17](17-EVALUATION-PROTOCOL.md). Extended Bayesian models matched deep knowledge tracing in a [published comparison](https://arxiv.org/abs/1604.02416), so a deep model is not planned.

## Misconceptions

Each code has a description, the responses that suggest it, a counterexample experiment and corrective feedback. One wrong option is a hint, not a diagnosis. The system acts after two consistent signals from different items, and says "your answers suggest", never "you believe".

## Recommendation

1. Drop concepts that are ready and not due for review.
2. Keep those whose prerequisites are all ready, or that the learner chose.
3. Put due reviews first, with at most 3 in a row.
4. Then take the concept that opens the most later concepts in the chosen track.
5. Show up to 3 suggestions with a reason, such as "Suggested because gradient descent is used in the next four lessons."

After two failed sessions on one concept, suggest its weakest direct prerequisite.

## Spaced review

Intervals are 2, 7, 16 and 35 days after a correct review, returning to 2 days after a wrong one. These are a simple starting schedule, not an optimized one.

Complex schedulers do not automatically pay off. In the public [spaced repetition benchmark](https://github.com/open-spaced-repetition/srs-benchmark), a moving average with no trained parameters has a log loss of 0.3369, compared with 0.3460 for FSRS-6, which has 21. Newer versions come closer or slightly better. That data is from flashcards, while ours will be conceptual items. A learned scheduler is considered only after it beats the fixed schedule on our own data.

## Fairness and control

Year, device and language never enter the mastery calculation. Prediction error is checked by language and year when groups are large enough. Learners can see the reason for any suggestion, ignore it, or reset their history.
