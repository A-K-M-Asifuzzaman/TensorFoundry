# 15. University pilot

## Status

**No participant has been recruited and no data has been collected.** An instructor has said they are willing to arrange student reviews. That is an expression of interest, not institutional approval.

## Two different activities

| | Informal product review | Formal educational research |
| --- | --- | --- |
| Purpose | Improve the product | Produce findings to publish or generalize |
| Data | Usability notes, no test scores linked to people | Tests, retention, attempts, interviews |
| Approval | Instructor and department agree; ask whether ethics review is needed | **Written ethics approval before recruitment** |
| May be reported as | "Reviewers told us that..." | Results, within the limits of the design |

An informal review cannot be turned into research afterwards. If publication is possible, seek approval first.

The Bangladesh Medical Research Council's [ethical guidelines](https://bmrcbd.org/application_form/EthicalGuidelines.pdf) say that research with human participants, including questionnaires, needs ethical approval. Whether its national committee or a university committee handles an educational study like this one is not clear from the sources reviewed. **Ask the university in writing now**, because this answer takes the longest to arrive.

## Research questions

1. Can students complete the learning cycle without help, and where do they stop?
2. Do students who were offered the activities score differently from students still waiting? If no waiting group is possible, do scores differ before and after?
3. How much of any difference remains 3 to 4 weeks later?
4. Which misconceptions persist?
5. Does use differ by year, language or device?

## Design

**Status: proposed.** The owner and the university choose the design when ethics approval is sought. It must be fixed, with the analysis plan, before anyone is recruited.

### Designs considered

All three use the same three tests and the same shared core. Target: 60 students.

| | A. One group | B. Waiting list, randomized | C. Crossover |
| --- | --- | --- | --- |
| How it works | Everyone: test, activities, test, test after 3 to 4 weeks | Half start now, half start after the second test | Each student learns half of the core with the product and half with other material, in random order |
| Burden | 3 tests | 3 tests, and half the students wait 3 weeks | 3 or more tests, and comparison material must be written |
| Practicality | Simplest | Needs access by group and a longer term | Hard: the nine lessons depend on each other and do not split into two fair halves |
| Effect found with 80% power at 60 students, 13% dropout | 0.4 in d_z (see below) | About 0.64 between groups, if the two scores correlate at 0.6 | Not calculated, because the design is rejected |
| Carryover | Practice with tests mixes with learning | None at the main comparison; the early group may share material | Serious: learning cannot be undone, and topics build on each other |
| Fairness | Everyone gets access at once | Everyone gets access, half of them later | Everyone gets access to half |
| Missing data | A lost post-test removes the person from the main result | The same, and unequal loss between groups can bias the result | Worst: a lost session breaks the comparison within a person |
| What a difference means | Scores changed. The reason is unknown | Being offered the product **during these weeks** changed scores, compared with waiting. It does not show that it beats other teaching | Product against the other material, if carryover is absent |

**Recommended: B, the randomized waiting list**, if the university approves it and at least 50 students join. It is chosen because it is the only practical option that separates the product from ordinary classes, time and practice with tests. It is not chosen for power: 60 students can detect only a large difference, so the likely result is a wide interval, and it must be reported as one.

**Fallback: A, one group**, if random assignment is refused or fewer than 50 students join. It answers only the questions about use and about change in scores. The choice between B and A is made before the first test and is never changed after seeing a score.

### Schedule for design B

| Step | Early group | Waiting group | Student time |
| --- | --- | --- | --- |
| 0 | Information, consent, code, device survey | Same | 15 min |
| 1 | Test 1, 20 items | Test 1 | 30 min |
| 2 | Shared core, 3 weeks | Usual classes only | 6 to 8 h |
| 3 | Test 2, usability scale, feedback | Test 2 | 45 min, 30 min |
| 4 | Usual classes only | Shared core, 3 weeks | 6 to 8 h |
| 5 | Test 3 (retention) | Test 3, usability scale, feedback | 30 min, 45 min |
| 6 | Optional interview, 8 to 10 students | Same | 30 min |

The main comparison is at Test 2. In design A, everyone follows the early group's column.

**Assignment.** A script assigns students at random within each year and test order, using handles only. Someone who does not teach or grade the students runs it. The seed is stored before the first test and published with the report. Students learn their group after Test 1. At Test 2 they are asked whether they saw the other group's material; the answer is reported, and nobody is removed for it.

**Shared core.** Every participant studies the same nine lessons: L01, L04, L05, L06, L07, L20, L21, L23 and L27. Together they satisfy each other's prerequisites. Building them needs roadmap phases P04, P06 and P07. The other 31 lessons stay closed to the waiting group until its turn, and are optional and assessed only with formative items after that.

**Time for one lesson.** The first plan allowed 4 to 6 hours for nine lessons, or 27 to 40 minutes each. That is too short for predicting, experimenting, explaining, practising and transferring. The plan is now 40 to 50 minutes for each lesson, **without** Python. Python exercises are optional in the pilot and are not tested. The rehearsal measures real times. If the median lesson passes 60 minutes, the period becomes four weeks; the tests do not change.

**Equivalent forms.** Forms A, B and C test only the shared core. They follow one blueprint of concepts, item types and expected difficulty. Their order is rotated (ABC, BCA, CAB) and balanced across groups. Forms are never perfectly equal, so the form is also a term in the analysis. The mentor and hints are off.

**Too easy or too hard.** Third-year students may already know the core (a ceiling), and first-year students may guess on all of it (a floor). Before recruitment, about 10 students from each year who will not take part try one form.

| Result of the trial | Action |
| --- | --- |
| More than 20% of one year score 85% or more | That year does not join the main pilot |
| More than 40% of one year score at or below the guessing level | Expected before teaching, but check that the items can be read and understood |
| An item is answered correctly by over 90% or under 15% of everyone | Replace it in all three forms before use |

The share of students at the floor and ceiling is reported for every test.

## Sample size

Two kinds of standardized effect appear in research, and they are not the same number.

| Symbol | Divides the mean difference by | Used for |
| --- | --- | --- |
| d_z | The standard deviation of each person's *change* | Planning design A |
| d | The standard deviation of *scores* between people at Test 1 | Planning design B, and comparing with other studies |

If a person's two scores correlate at r, then d = d_z × √(2(1 − r)). With r = 0.6, d_z = 0.4 is only d = 0.36. Results are reported first in points out of 20, because points need no conversion.

Design A, two-sided 5% test, 80% power:

| d_z | Complete pairs needed |
| --- | --- |
| 0.3 | 90 |
| 0.4 | 52 |
| 0.5 | 34 |

Design B, the same test, adjusted for the Test 1 score:

| d | Per group if r = 0.5 | Per group if r = 0.6 | Per group if r = 0.7 | Per group without adjustment |
| --- | --- | --- | --- | --- |
| 0.3 | 132 | 113 | 90 | 176 |
| 0.4 | 75 | 64 | 52 | 100 |
| 0.5 | 49 | 42 | 34 | 64 |

The correlation r is unknown until the pilot. With 60 students and 13% dropout, design B keeps about 26 in each group and can detect d of about 0.57 to 0.69, depending on r. A simulation of 20,000 studies gave 78% power at d = 0.63 and r = 0.6, close to the planned 80%. Comparisons between years, with 17 to 20 students each, are descriptive in both designs.

**The pilot's most useful product for a later study is the estimate of r, dropout and lesson time**, not a verdict on the product.

## What the results can and cannot show

| Design | We may report | We may not say |
| --- | --- | --- |
| A | Scores changed by this much | That the product caused the change |
| B | The early group scored this much more or less than the waiting group at Test 2, with the interval | That the product is better than other teaching, that the result holds at other universities, or that "no significant difference" means no effect |

A waiting group may study less because it knows its turn will come, which would exaggerate the difference. This is stated in the report.

## Analysis, fixed before data collection

- **Main outcome, design B:** the Test 2 score out of 20. The difference between groups comes from a linear model with the group, Test 1 score, form used at Test 2, form used at Test 1 and year. It is reported in points with a 95% interval, then as d.
- **Main outcome, design A:** the mean change from Test 1 to Test 2 in points with a 95% interval, then as d_z and d. The estimate comes from a mixed model with test occasion and form as fixed effects and the student as a random effect.
- Everyone is analysed in the group they were assigned to, whether or not they used the product.
- **Secondary:** retention of the early group at Test 3, change in the waiting group from Test 2 to Test 3, results by concept, completion, lesson time, usability scale. They are labelled secondary and get no significance claims.
- **Missing tests:** report who left, from which group and why, and compare Test 1 scores of those who stayed and left. The main analysis uses people with a Test 2 score. Two checks follow: multiple imputation from Test 1, year and group; and a worst case that gives the missing early group the mean change of the waiting group. If the conclusion changes, the report says so in its summary.
- Subgroup results are labelled exploratory.
- Two people code interviews independently and report agreement.
- The plan, the code and any deviation are published. Data is shared only if consent and approval allow it.

## Consent and protection

- Written in Bangla and English, and explained by someone who does not grade the students.
- If there is a waiting group, students are told before consent that a draw decides when they start, and that everyone gets the same access in the end.
- Joining, refusing or leaving has no effect on marks. The instructor does not learn who declined.
- Separate choices for product use, research use, mentor messages and interview.
- Withdrawal at any time from within the product. Data is deleted unless it is already in a published aggregate.
- Adults only, unless the institution approves a process for minors. Some first-year students in Bangladesh are 17, so this rule can leave out part of a class. Ask the university at the start, offer those students the product without research data, and report how many could not join.
- Data, retention and deletion follow [16](16-SECURITY-AND-PRIVACY.md).
- Students without a suitable device get laboratory access or an equal alternative.

## Readiness checklist

- [ ] Written ethics decision, which covers the chosen design and the age rule
- [ ] Design A or B chosen by the owner and the university, and the analysis plan fixed
- [ ] Phases P07, P12, P13 and P16 accepted
- [ ] Legal questions in document 16 answered
- [ ] Agreement with the university on roles and data
- [ ] Items reviewed and forms checked for balance
- [ ] Consent text tested for understanding by 3 students
- [ ] Trial of one form with about 10 students from each year who will not take part
- [ ] Rehearsal with 5 people who are not participants, with lesson times measured
- [ ] Security, accessibility and recovery gates passed
- [ ] Support contact and stop rule in place

**Stop the pilot** if there is a data exposure, a wrong answer key in a secure test, evidence of pressure to join, or distress linked to participation.
