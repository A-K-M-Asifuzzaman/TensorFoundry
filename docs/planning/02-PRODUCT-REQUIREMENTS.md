# 02. Product requirements

**Priority:** M = needed for the pilot, S = should follow, C = could follow. IDs are stable so that tests and pull requests can cite them.

## Main learner path

1. A guest opens a laboratory without an account.
2. They record a prediction on the chart or in a short form.
3. They run the experiment, step through it and inspect intermediate values.
4. They compare prediction with result and choose or write an explanation.
5. Feedback addresses the specific misconception.
6. They implement the key step in Python and run checks.
7. They solve a transfer task in a new setting and can save, export or replay the run.

## Functional requirements

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| FR-01 | A guest can use published laboratories with no account | M | P10 |
| FR-02 | The result stays hidden until a prediction is submitted; "I don't know" is a valid prediction | M | P04 |
| FR-03 | Each laboratory has run, pause, step, reset and seed controls; step back where the algorithm supports it | M | P04 |
| FR-04 | Intermediate state is available as a visual and as a table | M | P04 |
| FR-05 | The equation, the code line and the visual highlight the same quantity at each step | M | P04 |
| FR-06 | An experiment can be exported to a file and replayed | M | P04 |
| FR-07 | Beginner and advanced modes change guidance and exposed controls, never the computed result | M | P05 |
| FR-08 | English for all lessons; reviewed Bangla for Tracks 1 and 2; a bilingual glossary for all | M | P05 |
| FR-09 | Python exercises run in the learner's browser with visible checks and a stop button | M | P09, then P12 for EX-14 to EX-30 |
| FR-10 | Each lesson ends with a transfer task and a misconception-linked item | M | P12 |
| FR-11 | Instructors create cohorts and issue one-time pseudonymous join codes | M | P11 |
| FR-12 | The learner can view, export and delete their own records | M | P11 |
| FR-13 | Pre, post and retention forms are delivered from the server, not shipped to the browser early | M | P12 |
| FR-14 | Recommendations state their reason in one sentence and can be ignored | S | P13 |
| FR-15 | The mentor cites lesson passages and declines when it lacks support | S | P14 |
| FR-16 | Every lesson stays complete when the mentor is off | M | P05 |
| FR-17 | Two to four saved runs can be compared, with differing settings highlighted | S | P15 |
| FR-18 | Pipelines can be assembled from typed blocks and inspected between blocks | S | P15 |
| FR-19 | Instructors see cohort evidence with sample sizes and suppressed small groups | M | P16 |

## Flagship products

| Product | Learner job | First version | Excluded at first |
| --- | --- | --- | --- |
| A. Intelligence Studio | Study a concept, experiment and get help in one place | Navigation, laboratory and guidance panels, with authored hints | Free-form chat as the main interface |
| B. Model Failure Laboratory | Find out why a model with a good score is wrong | Six cases: leakage, overfitting, underfitting, label noise, shift, poor evaluation | Uploading private datasets |
| C. Visual Pipeline Builder | Build a workflow and inspect each output | Typed blocks for a tabular ML and a BM25 retrieval pipeline | Agents with access to real tools or the web |
| D. Python Engineering Arena | Implement and debug algorithms | 30 exercises in browser Python | Server execution, GPU work, public ranking |
| E. Mathematical Intuition Studio | Manipulate an object and see its effect on an algorithm | Laboratories PL-01 to PL-06 | A general computer algebra system |
| F. LLM Internals Studio | Inspect tokens, attention, sampling and retrieval | Exact small examples in PL-27 to PL-30, then a small pretrained model after a feasibility test | Claims that a small model explains frontier models |
| G. Experiment Comparison Studio | Run a controlled comparison | Two to four runs with a change summary | Automated hyperparameter search |
| H. Instructor Review Dashboard | See which ideas need teaching | Cohort misconceptions, completion, feedback, export | Ranking or automated grading decisions |

## Quality requirements

| ID | Requirement | Target |
| --- | --- | --- |
| QR-01 | Numerical correctness | All checks in document 09 pass on every supported browser |
| QR-02 | Interaction delay | 95th percentile under 100 ms from control change to first visual response on the reference phone |
| QR-03 | Page responsiveness | No main-thread task over 50 ms caused by a running kernel |
| QR-04 | First laboratory load | 300 KB or less of compressed JavaScript before Python is requested |
| QR-05 | Accessibility | WCAG 2.2 AA for pilot paths, with manual keyboard and screen reader checks |
| QR-06 | Browsers | Latest two versions of Chrome, Edge, Firefox and Safari; Android Chrome; iOS Safari |
| QR-07 | Weak networks | A loaded laboratory keeps working when the connection drops |
| QR-08 | Small screens | Every laboratory can be completed at 360 px wide |

The numbers in QR-02 to QR-04 are design budgets. P04 measures them on real devices. The reference phone will be chosen after the pilot cohort is asked which devices it uses. National data shows that computers are scarce: 11.8% of individuals used a computer in April to June 2026, against 89.6% who used a mobile phone ([UNB, reporting the Bangladesh Bureau of Statistics survey](https://unb.com.bd/category/Bangladesh/mobile-phone-ownership-rises-bbs/195830)). Those figures are for the population, not for university students, and they are why QR-08 is mandatory although the workspace is designed for desktop first.

## Pilot scope targets

Six tracks, 40 reviewed lessons, 30 laboratories, 200 reviewed assessment items and 30 coding exercises. **If review capacity runs short, reduce the count and keep the review.**

**Reduced pilot:** Tracks 1 and 4 plus L09, L10 and L14: 20 lessons and 15 laboratories. The three extra lessons are there because nearest neighbours (L24) and k-means (L26) need feature scaling (L14), which needs array skills (L09, L10). The reduced pilot still needs phase P07, because P07 builds Track 4 and four of the nine lessons in the pilot core. It leaves out P08.

## Open decisions for the owner

| Decision | Needed by | Recommendation |
| --- | --- | --- |
| Public name | P10 | See document 00 |
| Software and content licenses | Before outside contributions | Proposal: Apache-2.0 for code, because it includes a patent grant; CC BY 4.0 for lessons, or CC BY-SA 4.0 if adaptations must stay open; all rights reserved for secure test items, which are never in the repository; a `THIRD_PARTY_NOTICES` file for fonts, data and libraries. **Not decided. No license applies until the owner approves one** |
| Formal research or informal review; waiting list or one group; students aged 17 | Before recruitment | Seek an ethics decision early, whichever is chosen ([15](15-STUDENT-PILOT.md)) |
| Repository protection and ADR-0001, 0002, 0004 | **P01** | Checklist in [21](21-P01-IMPLEMENTATION-BRIEF.md#owner-actions) |
| Subject and Bangla reviewers | P05 | At least one named person for each |
| Language model provider and budget | P14 | None is needed before then |
