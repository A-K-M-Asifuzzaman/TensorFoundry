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
- Results for fewer than 5 learners are hidden, as are totals that would reveal them by subtraction.
- Progress by handle is visible to the cohort's own instructor, and students are told so before joining. Individual answers on research tests are not shown during the pilot.
- No red and green ranking and no "at-risk" prediction.
- With no data, the page says so. It never shows sample numbers.

## Code management

The instructor enters the number of students and downloads the codes once. The server keeps only hashes. A lost code is cancelled and replaced. The platform reminds the instructor to store the name list elsewhere, securely, and to destroy it on the agreed date.

## Export

| Export | Contents | Safeguard |
| --- | --- | --- |
| Cohort summary | Aggregates | Small groups hidden |
| Research data | New random study ID, item responses, scores, times rounded to the day | Available only with approved research status and consent; logged |
| Learner's own data | Everything held about them | Requested by the learner |

CSV files are UTF-8, so Bangla opens correctly, and cells that could run as formulas are escaped. Each file includes a data dictionary, version and date.

## Acceptance

An instructor can find the most common misconception in a test cohort in under two minutes without training. No request can return another cohort's data. Small-group rules hold under every filter combination. All views work by keyboard and at 200% zoom.
