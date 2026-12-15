# 00. Product vision

**Status:** proposed, P00. **Working name:** TensorFoundry. **Tagline:** Learn AI by building intuition.

## The problem

Undergraduates can now call `model.fit()` long before they can say why a model failed. The free resources that build real intuition are mostly single-topic explorables, and the resources with full coverage are mostly text, video or code exercises. A student in Bangladesh who wants to predict what an algorithm will do, test that prediction, see the arithmetic, implement it and then have the misconception corrected has to join several sites together, usually only in English. The [competitive research](01-COMPETITIVE-RESEARCH.md) gives the evidence and its limits.

## The product

A web laboratory where first-, second- and third-year students learn AI by committing to predictions and testing them against real computation. Every lesson follows one cycle:

**Predict → Experiment → Observe → Explain → Implement → Evaluate → Transfer**

The learner's prediction is drawn on the chart before the run, and the computed result is drawn over it. The gap between the two is where teaching starts.

## Who it is for

| Audience | Need |
| --- | --- |
| Year 1 | See what vectors, derivatives and probability do before meeting them in AI |
| Year 2 | Understand search and core machine learning well enough to spot a wrong result |
| Year 3 | Open up neural networks, attention, retrieval and evaluation |
| Instructors | Reviewed activities for a class, and evidence of which ideas are not landing |
| Public visitors | Guest laboratories with no account |

## What it will not be

It will not be a general LMS, a video site, a static article collection, a chatbot wrapper or a gallery of unexplained animations. It will not issue certificates, rank students, or run GPU training for learners.

## Principles

1. **Computed or labelled.** Every result is computed, precomputed with its script and seed, or marked as an illustration.
2. **Prediction before explanation.** In a physics study, students who only watched demonstrations understood the concepts no better than students who saw none, while students who predicted first understood significantly more ([Crouch et al., 2004](https://works.swarthmore.edu/fac-physics/203)).
3. **The lesson works without AI.** Hints are authored first. A language model may add to them and can be switched off.
4. **Failure is content.** Students should meet divergence, leakage and local minima on purpose.
5. **Local first.** Laboratories run in the browser, so a guest needs no account and the server holds little data.
6. **Claims wait for evidence.** No learning-gain claim is made before the pilot, and the pilot design limits what may be claimed afterwards.

## Success measures

These are targets, not results.

| Question | Measure | Target | Where defined |
| --- | --- | --- | --- |
| Is the computation right? | Laboratories passing their reference checks | 30 of 30 | [17](17-EVALUATION-PROTOCOL.md) |
| Can students use it? | Median System Usability Scale score in the pilot | 70 or more | [15](15-STUDENT-PILOT.md) |
| Do scores change? | Difference between the early and the waiting group, or before and after if there is no waiting group, with a 95% interval | Interval excludes 0 | [15](15-STUDENT-PILOT.md) |
| Does it last? | Score on a third equivalent form 3 to 4 weeks later | Reported, no target | [15](15-STUDENT-PILOT.md) |
| Can everyone operate it? | WCAG 2.2 AA failures in pilot paths | 0 open | [13](13-DESIGN-SYSTEM.md) |

## Viability

**The product is viable if its scope is controlled.** The pilot's mathematics is small enough to run in a browser, guest delivery can be close to free, and an instructor has offered to arrange student reviewers.

The scarce resource is reviewed content, not software. Distill, the best-known journal of interactive machine learning articles, paused in 2021. It named the effort of production as its main bottleneck and said its volunteers had struggled with burnout ([Distill, 2021](https://distill.pub/2021/distill-hiatus/)). Forty lessons, thirty laboratories and two hundred items carry the same risk. The roadmap answers it with a shared laboratory engine, a fixed lesson format, and permission to ship fewer lessons rather than unreviewed ones.

## Brand

**TensorFoundry should not be the public launch name.** Checks made on 2026-12-15 found:

- [TensorFoundry Pty Ltd](https://linkedin.com/company/tensorfoundry), a Melbourne company listed as founded in 2025, whose product is infrastructure for managing language models. That is close enough to AI education software to confuse people.
- `tensorfoundry.com` is registered, and the GitHub username `tensorfoundry` is taken by an account with no public repositories.
- "Tensor" is also prominent in several established AI product names.

| Candidate | Reason | Check on 2026-12-15 | Concern |
| --- | --- | --- | --- |
| **Lossfield** (recommended) | The loss surface a learner explores; short, easy to say, scientific | `.com` and `.org` not found in RDAP; GitHub, npm and PyPI names not found; no company found in one web search | "Loss" can sound negative out of context |
| **Shoggya** (স্বজ্ঞা, "intuition") | States the tagline in Bangla | `.com`, `.org` and `.dev` not found in RDAP; GitHub, npm and PyPI names not found | Romanized spelling is unclear; resembles the "shoggoth" AI meme |
| **Hatekolome** (হাতেকলমে, "hands-on") | Describes the method; familiar to Bangla speakers | `.com` and `.org` not found in RDAP; GitHub, npm and PyPI names not found | Long for an international audience |

"Not found" means only that no registration appeared that day. It is not trademark clearance. Nothing was registered or bought.

**Recommendation:** keep TensorFoundry as the working title through P09, keep the name in one configuration value, and have the owner choose a public name before P10. That choice needs trademark searches in Bangladesh and in any other launch market.

**Open owner decision, needed before P10.** No candidate is cleared, including Lossfield. The search should cover Nice classes 9 (software), 41 (education) and 42 (software services), in the register of Bangladesh's Department of Patents, Designs and Trademarks, the [WIPO Global Brand Database](https://branddb.wipo.int/) and the registers of other launch markets. Similar names count, not only identical ones. A qualified person should read the results.
