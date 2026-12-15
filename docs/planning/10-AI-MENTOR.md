# 10. AI mentor

## Position

The mentor helps a learner reason about the experiment in front of them. It does not replace lessons, hints, feedback or the instructor. It is optional, arrives in P14, and stays off until it passes the tests in [17](17-EVALUATION-PROTOCOL.md).

The caution has evidence behind it. In a field experiment, students who had used an unguarded GPT-4 tutor later scored 17% lower than students who never had it, and a guarded tutor avoided the loss without producing a gain ([Bastani et al., 2025](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)).

## Order of help

1. Computed feedback from the laboratory ("the path overshot at step 4").
2. Authored hints, levels 1 to 5 ([03](03-LEARNING-METHODOLOGY.md)).
3. The mentor, only if the learner asks and has made an attempt.
4. The instructor.

## What one request contains

| Part | Content | Limit |
| --- | --- | --- |
| Instructions | Role, hint level allowed, refusal rules, output schema | 600 tokens |
| Task | Objective, item text, known misconceptions | 400 tokens |
| Experiment state | Configuration, current step, key metrics, prediction | 500 tokens |
| Passages | Up to 4 lesson passages with IDs | 1,400 tokens |
| Conversation | Last 4 turns | 600 tokens |

The total is about 3,500 tokens. If it is too long, the oldest turns go first and passages next; instructions and state always stay. The correct answer is not sent unless level 5 was requested, because text that is absent cannot leak. Names, handles and cohort details are never sent.

Experiment values are copied from the kernel. The model is told to use them and never to calculate new ones.

## Reply format

```json
{
  "kind": "hint | clarify | decline",
  "hintLevel": 2,
  "text": "Look at the sign of y between steps 3 and 4. What does that tell you?",
  "citations": ["L05-p3"],
  "usesValues": ["metrics.y@3", "metrics.y@4"]
}
```

Before display, the server checks that:

1. the reply matches the schema, and the level is not above the one allowed;
2. each citation is one of the passages sent;
3. each number in the text matches a supplied value or a cited passage, after normalizing Bangla digits, percentages, fractions and rounding;
4. the text does not contain any accepted form of the answer;
5. there are no links or HTML.

After one failed retry, the learner receives the next authored hint.

Checks 2 and 3 show that a source exists, not that it supports the claim. Support is measured with human labels.

Checks 3 and 4 need care in both directions. The answer 0.0917 can also appear as 9.17%, 10/109, ০.০৯১৭ or "about one in eleven", so each item stores its accepted forms. Harmless numbers must pass: a step number, a hint level, a list number, or a value from the question itself. A model can also describe the answer without writing it, which no pattern finds. The checks therefore reduce leaks, and only the human-rated test in [17](17-EVALUATION-PROTOCOL.md) measures what remains.

## Retrieval

The corpus is the project's own reviewed lessons, glossary and laboratory notes. Passages are split at headings, with about 120 to 250 words each, a stable ID, language, concept and version.

The baseline filters by concept and then ranks with BM25. Dense retrieval is added only if it raises recall@5 by at least 5 percentage points on the held-out set, with a paired interval that excludes zero. English and Bangla are measured separately.

## Prompt injection

Learner text, code and output are placed in marked data fields, but marking is not a security boundary. The real limits are that the model has no tools, no secrets, no other learner's data and no power to change state. The worst outcome of a successful attack is a bad reply to the person who sent it, within that person's own message limit.

## Answer leakage

Researchers have tested tutors against students who actively try to [extract the answer](https://aclanthology.org/2026.acl-long.1412.pdf). Instructions alone are weak protection: a [2026 interview with CS50's lead](https://news.harvard.edu/gazette/story/2026/09/taming-the-duck-for-starters/) says its tutor still gave code blocks up to a quarter of the time when told not to. Our controls are to leave the answer out of the prompt, check the reply and measure leakage. Learners can always choose level 5 openly, so there is less reason to trick the system.

## Limits and privacy

20 turns per learner per day, 300 output tokens, a 15-second timeout and a hard monthly budget. Messages are stored only with separate consent, for 30 days. The learner is told that the mentor is an AI, can be wrong, and which provider processes the message.

## When the mentor stays off

Secure tests, failed evaluation, an exhausted budget, provider failure, an instructor's choice, or no consent to send text to a provider.

## Does this need a language model?

| Function | Model needed? |
| --- | --- |
| Feedback on a wrong option | No, each option maps to a misconception |
| Feedback on a run | No, rules on kernel events |
| Feedback on code | No, named property checks |
| Finding a passage | No, text search |
| Judging free-text explanations | Possibly; first use multiple choice, then test a model against human labels |
| Answering an unexpected question | Yes |
