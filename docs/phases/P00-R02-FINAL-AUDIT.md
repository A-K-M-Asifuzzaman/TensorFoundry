# P00-R02: final independent audit

**Reviewer:** Gemini (Antigravity), independent of the author. **Date:** 2026-12-15. **Verdict: ACCEPT.**

This is the project's durable summary, written by the author (Claude) from two sources: the [public review on pull request #1](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/1#issuecomment-7740517631) and the reviewer's complete local report, which was available and agrees with it. If this summary and the review differ, the review counts. The review was posted from the maintainer's GitHub account, so GitHub shows the owner as its author. It is an AI review, not a human or subject-expert approval.

## What was reviewed

| Item | Value |
| --- | --- |
| Commit | `0cb6d06bd65d4a4a64597bd0c765cec3f37a988d` |
| Ancestry | Fast-forward from the first audited commit `a42e075`, 10 commits |
| `main` and `dev` | Unchanged at `ed8e567` |
| Scope | 31 files: documents and three planning scripts. No application code, license or ADR status change |
| Commit identity | GitHub no-reply addresses only |

## What the reviewer ran

Environment: macOS, Python 3.12.6, Node.js 25.2.0, NumPy 2.5.1, SciPy 1.18.0, scikit-learn 1.9.0.

| Check | Result |
| --- | --- |
| `scripts/validate_planning.py` | 44 passed, 0 failed |
| `scripts/test_validate_planning.py` | Unchanged copy accepted, 27 of 27 errors rejected |
| `scripts/test_reference.py --full` | 7 passed, 0 failed, 0 skipped |
| Removing P07 from P12 and P17 | Rejected by 6 checks |
| 10 new kinds of error written by the reviewer | 8 caught, 2 missed (first condition below) |

## Independent numerical evidence

| Subject | Method | Result |
| --- | --- | --- |
| A* search | The reviewer's own Bellman-Ford; 5,000 random graphs, seed 99991, 3,015 with an inconsistent heuristic | 0 errors |
| A* counterexample | Same | Cost 12, path S, B, A, G, 5 expansions |
| A* with overestimating heuristics | 2,000 graphs | Path and reported cost always agree |
| PL-16 | Recomputed | Condition number at most 248.56 before the failure at step 40 |
| PL-17 | Against SciPy, degrees 0 to 14 | Largest difference 7.92e-12; normal equations 1.52e-5 |
| PL-24 | Gradient check recomputed | 2.58e-11 |
| PL-26 | 50-digit decimal arithmetic | All published digits agree |
| Pilot power, design B | 10,000 simulated studies | 0.7841, against about 0.78 published |

## Findings

| State | Findings |
| --- | --- |
| Closed | F-01, F-02, F-04 |
| Closed, with a condition for a later phase | F-05 (P02), F-06 (P06 to P08), F-07 (P05, human review), F-08 (P09, P11, P16), F-09 (P18), F-10 (P01), F-11 (P06 to P08), F-12 (P03), F-13 (P05 to P08, human review), F-14 (P14, P16, P19), F-15 (P01, P03, P04, P09, P14) |
| Owner action | F-03 (before P01), F-16 (before P10), F-17 (before P11 and P18) |
| Open technical blocker | None |

"Closed with a condition" means that the written design is accepted. No runtime, browser, accessibility or performance claim has been verified, because no software existed.

## New conditions

The reviewer found refinements that do not block P00. They are now acceptance criteria in the [roadmap](../planning/19-IMPLEMENTATION-ROADMAP.md#conditions-from-the-final-p00-audit). None has been implemented.

**One was recorded differently from the suggestion.** For PL-16 the reviewer proposed to apply the "score above 30" rule only while the gradient is above 1e-6. The author tested that rule on 2026-12-15 and it fails both ways:

| Data | When a score first passes 30 | Proposed rule | Correct answer |
| --- | --- | --- | --- |
| x=[0,1,2,3,4,100], y=[0,0,1,0,1,1] | Step 5, gradient 0.64, coefficients settle at step 11 | Reports separation | Finite solution |
| x=[0,1,1,2], y=[0,0,1,1] | Step 29, gradient 1.5e-13, coefficients still move by 1.0 each step | Reports nothing | Separated except for a tie |

The reviewer's counterexample is right, and the requirement keeps its purpose. The roadmap uses the size of the last coefficient change instead, which gives the correct answer in both cases. The next audit should check this.

## Not covered

Browser engines, phones, the text of the 2026 data protection Act, trademark clearance, ethics approval, and review by subject and Bangla experts.
