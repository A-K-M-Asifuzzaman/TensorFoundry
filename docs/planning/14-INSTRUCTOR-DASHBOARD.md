# 14. Instructor Review Dashboard

## Purpose

Help an instructor answer three questions: Which ideas need teaching again? Is anyone stuck for a reason we can fix? What did students say about the product?

It is not for grading, ranking, attendance or monitoring individuals.

## Roles

| Role | Can do |
| --- | --- |
| Instructor | Create own cohorts, issue codes, see own cohort results, export |
| Reviewer | Approve content; no learner data |
| Administrator | Manage instructors and incidents; access to learner data is logged |
| Learner | See and manage own data only |

## Views

| View | Shows | Decision it supports |
| --- | --- | --- |
| Cohort setup | Activities, dates, code status (unused, active, withdrawn) | Start and stop the pilot |
| Concept review | Share of correct first attempts per concept, with count and interval | What to reteach |
| Misconceptions | Most frequent codes, the items behind them, a suggested demonstration | How to reteach |
| Progress | Started, completed, last activity, by handle | Who may need an invitation to ask for help |
| Test results | Distribution for each form, with missing counts | Whether scores changed |
| Feedback | Comments checked for names, themes added by a person | What to fix |
| Content issues | Reports on lessons and items | Corrections |

## Display rules

- Every percentage appears with its count, such as "14 of 22 (64%)".
- Intervals are shown for groups. Nothing is called "significant" in the interface.
- Small groups are protected by the rules in the next section.
- Progress by handle is visible to the cohort's own instructor, and students are told so before joining. It shows the day of last activity, not the time. Individual answers on research tests are not shown during the pilot.
- No red and green ranking and no "at-risk" prediction.
- With no data, the page says so. It never shows sample numbers.

## Small-group protection

The instructor knows who is behind each handle. Anything that can be tied to one handle is therefore tied to a person, and hiding small groups is not enough when views can be compared with each other.

| Attack | Rule |
| --- | --- |
| A group of 1 to 4 | Not shown. The text says "fewer than 5 learners" and gives no number |
| Subtract a shown group from a shown total | If one part of a total is hidden, a second part is hidden too, or the total is. The remaining part must also have 5 or more |
| Combine filters until one person is left | No free filters. Concept, misconception and test views offer the whole cohort or one year, and nothing else. There are no date ranges, device filters or filters by handle |
| **Watch one learner finish, then look at what changed** | Concept, misconception and test views are fixed snapshots, not live. A new snapshot needs **both** 24 hours since the last one **and** results from at least 5 more learners. A time limit alone would still expose a single learner who finished that day |
| Compare before and after a deletion | A deletion removes the learner from the data at once. The next snapshot is released only when at least 5 learners have changed. If the old snapshot must be withdrawn, the view is empty until then |
| Everyone in a group gave the same answer | Shown as "nearly all" or "almost none", without an exact count |
| Fill a cohort with invented learners around one real learner | Cannot be prevented by counting, because the instructor issues the codes. Code creation is logged, and students are told who can see group results |

When answers are waiting for the next snapshot, the view says "some recent answers are not included yet" and gives no number. The last few answers of a course may never appear. That is the price of the rule.

## Code management

The instructor enters the number of students and downloads the codes once. The server keeps only hashes. A lost code is cancelled and replaced. The platform reminds the instructor to store the name list elsewhere, securely, and to destroy it on the agreed date.

## Export

| Export | Contents | Safeguard |
| --- | --- | --- |
| Cohort summary | Aggregates | Same snapshots and rules as the views |
| Research data | New random study ID, item responses, scores, times rounded to the day | Only with approved research status and consent; logged. Before export, every combination of year, form and device must cover at least 5 people; otherwise a column is merged or left out |
| Learner's own data | Everything held about them | Requested by the learner |

CSV files are UTF-8, so Bangla opens correctly, and text cells that could run as formulas are escaped: after removing leading spaces and control characters, a cell that starts with `=`, `+`, `-`, `@`, a tab, a carriage return or the full-width forms of those signs gets a leading apostrophe. All text cells are quoted. Negative numbers are written as numbers only from columns that the schema defines as numeric. Each file includes a data dictionary, version and date.

## Acceptance

An instructor can find the most common misconception in a test cohort in under two minutes without training. No request can return another cohort's data. Small-group rules hold under every filter combination and over time.

P16 includes an adversarial privacy test. A script acts as a curious instructor with generated data. It reads every view and export after each single change (one completion, one correction, one deletion, one new member), subtracts every pair of results, and tries to name one learner's answer. **Pass: no answer can be attributed to a group smaller than 5.** The same script must succeed against a version with live, unsuppressed views, to show that the test works. All views work by keyboard and at 200% zoom.
