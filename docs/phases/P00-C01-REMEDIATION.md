# P00-C01: audit remediation record

**Purpose:** answer the first independent audit (P00-R01). **Date:** 2026-12-15. **Author:** Claude (Opus 5.5). **Re-audit:** Gemini, [accepted on 2026-12-15](P00-R02-FINAL-AUDIT.md). **Approval:** see the [acceptance record](P00-ACCEPTANCE.md#owner-approval).

The rest of this record is kept as it was submitted for the re-audit.

## Result

**Ready for re-audit. P00 is not accepted, and P01 must not start.** The two blockers that could be fixed in the documents (F-01 and F-02) are fixed and tested. The third (F-03) is a set of repository settings that only the owner can change.

## Baseline

| Item | Value |
| --- | --- |
| Audited commit | `a42e075a285cfbb7fa1fd7127c3a1d2e37e7cc54` |
| Audit verdict | Accept with conditions: 3 blockers, 7 major, 4 minor, 3 notes ([comment](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/1#issuecomment-7739016101)) |
| Branch and pull request | `docs/p00-product-blueprint`, [#1](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/1), open, into `dev` |
| `main` and `dev` | Both at `ed8e567`, unchanged by this work |
| Final commit | The head of pull request #1. A file cannot contain its own commit hash |
| Pushes | Fast-forward only |

## Register

"Resolved" means corrected in the documents. A design that has no software yet is proved only when its phase is built, so the last column says what is still open.

| ID | Severity, blocks | Reproduced here | Correction | Status | Still open, and who |
| --- | --- | --- | --- | --- | --- |
| F-01 | Blocker, merge | Yes. P07 was not among the 12 phases before P17 | P12 and P17 need P07; P08 is required for the full pilot only; ownership table; text and diagram compared by script (19, 02, 15) | **Resolved** | - |
| F-02 | Blocker, merge | Yes. 13 returned, 12 is optimal | One search function that reopens states, replacing two defective copies; theory explained (09) | **Resolved** | - |
| F-03 | Blocker, P01 | Yes. Settings read again through the API | Checklist and three-step branch rules that a sole maintainer can use; reasons for and against three ADRs (21) | **Open** | Owner: settings, and written ADR decisions. All ADRs stay Proposed |
| F-04 | Major, P02 | Yes. The old validator accepted 8 of the 14 audit cases | New validator and 27 negative cases (`scripts/`) | **Resolved** | - |
| F-05 | Major, P02 | Yes. Without generator state, a resumed run differs | Snapshot contract, exact meaning of seek, reset and cancel, chunk and drawing limits (07, ADR-0004) | **Resolved as a specification** | P02 proves it in a worker; times are targets |
| F-06 | Major, P06 to P08 | Yes. All quoted values matched | Shared numerical rules; PL-06, 15, 17, 22, 26 and 30 completed; new reference values (09) | **Resolved** | - |
| F-07 | Major, P05 | Yes | Diagram redrawn from the table; 5 prerequisites added to 4 concepts; four small ideas assigned to lessons (05, 04) | **Partly resolved** | A qualified subject reviewer must approve every edge. No AI review replaces that |
| F-08 | Major, P09, P11, P16 | By reasoning and browser documentation | Separate sandbox site, worker policy, receiver limits; session, origin and code rules; snapshot-based group views with an adversarial test (12, 14, 16, 06, ADR-0005, 0007) | **Resolved as a specification** | P09, P11 and P16 run the attack tests |
| F-09 | Major, P18 | Yes. Sample sizes recomputed, one simulated | Three designs compared; waiting list recommended, one group as fallback; effect sizes separated; form, floor, ceiling, time and missing-data rules (15, 17) | **Partly resolved** | Owner and university choose the design; ethics decision |
| F-10 | Major, P01 | Yes. A one-commit checkout missed a deleted token | Pinned versions, real-browser tests, full history, gate self-test, size baseline (21) | **Resolved as a specification** | P01 builds it |
| F-11 | Minor, P06 to P08 | Yes | PL-08, 11, 14, 16, 24 and 29 corrected (09, 04, 19) | **Resolved** | - |
| F-12 | Minor, P03 | By reading | Ink-only labels, interaction states, spacing, layers, phone held sideways (13) | **Resolved as a specification** | P03 checks the contrast of each state |
| F-13 | Minor, P05 to P08 | Yes | Asymmetric attention preset, at least 1,000 people, `expm1` note, gradient wording (09, 03) | **Partly resolved** | Bangla reviewer must approve the wording |
| F-14 | Minor, P14, P16 | Yes. 0.99% and 1.22% | Both bounds named; CSV and mentor check rules; Brilliant and CS188 added (17, 14, 10, 01) | **Resolved** | Hands-on product review before public comparison |
| F-15 | Note | - | Six early measurements, each with a result that would change the plan (19, 12) | **Scheduled** | P01, P03, P04, P09, P14 |
| F-16 | Note, P10 | - | Search scope and a license proposal (00, 02) | **Open** | Owner, with qualified advice. No name is cleared and no license is chosen |
| F-17 | Note, P11, P18 | - | Questions sharpened; unread Act stated plainly; age rule; check before research export (16, 14, 15) | **Open** | Owner, with qualified advice and the university |

The audit's optional ideas are in document 19 under "Ideas kept for later". Predicting once for each hypothesis was adopted in document 07.

## Where the correction differs from the audit's suggestion

1. **F-11, separated classes.** Guarding on an ill-conditioned matrix would not work: the condition number stayed below 250 until the crash. The rule tests separation directly and finds it at the first step.
2. **F-08, message limits.** A limit inside the worker can be bypassed by the code it limits. Limits are enforced by the receiving page.
3. **F-08, group results.** "Five new results or daily" would still expose a student who finished alone that day. Both conditions are required.
4. **F-08, code limits.** A strict limit for each network address could lock out a class behind one campus address. Only failures count, and 60 joins from one address are a required test.
5. **F-06, PL-17 and PL-22 tolerances.** PL-17 became stricter (1e-9 at every degree instead of 1e-6 and 1e-4). PL-22's ±0.02 was replaced by exact agreement on the fixture, and by 4 standard errors for other data. That second range is wider than 0.02, because 0.02 is only about one standard error and correct code would often have failed it.

## Found during this work, not in the audit

- **The reduced pilot was not complete.** Tracks 1 and 4 need feature scaling (L14), which needs L09 and L10. It is now 20 lessons and 15 laboratories.
- P09 depended only on P05, but 12 of its first 13 exercises belong to lessons that P06 finishes. It now depends on P06.
- P05 listed L01 to L04 as finished lessons before their laboratories existed.
- P13 needs P11 in the text, but the diagram did not show it.

## A* before and after

Graph: S→A 3, S→B 1, B→A 1, A→G 10. Heuristic: h(B) = 5, otherwise 0. It never overestimates, but it is inconsistent.

| | Before | After |
| --- | --- | --- |
| Cost returned | 13 | **12** |
| Path | S, A, G | S, B, A, G |
| Reference grid, Manhattan | cost 8, 25 expanded | Same |
| Reference grid, h = 0 | cost 8, 30 expanded | Same |
| Overestimating heuristic example | 3 with h(A) = 2, 4 with h(A) = 5 | Same |
| 20,000 random graphs, two heuristics each, against an independent Dijkstra | 108 wrong | **0 wrong**, every path checked |

## Checks run on 2026-12-15

Environment: macOS, Python 3.12.6, NumPy 2.5.1, SciPy 1.18.0, scikit-learn 1.9.0, Node.js 25.2.0.

| Command or check | Result |
| --- | --- |
| `python3 scripts/validate_planning.py` | 44 checks passed, 0 failed |
| `python3 scripts/test_validate_planning.py` | Unchanged copy accepted; 27 of 27 deliberate errors rejected by the intended check |
| Audit's 14 cases against the **old** validator and documents | 6 rejected, 8 missed, as the audit reported |
| Removing P07 from P12 and P17, in text and diagram | Rejected |
| `python3 scripts/test_reference.py --full` | 7 tests passed, 0 failed, 0 skipped |
| Document 09 against its script | 63 published lines, all 30 laboratories |
| New values by a second method | 20 of 20 agree |
| Original 13 second-method values (script in the [acceptance record](P00-ACCEPTANCE.md)) | 13 of 13 agree |
| Search comparison | Seed 20261215; 40,000 searches; 11,524 with an inconsistent heuristic; 12,334 with no route |
| Generator | Seeds 0, 1, 42, 123456789 and 4294967295; 10,000 values each; Python equals Node.js; seeds 0 and 42 equal the auditor's digests |
| Statistics script in document 17 | Runs; figures in 15 and 17 match. 20,000 simulated studies gave 78% power where 80% was planned |
| Mermaid diagrams in 05, 06, 07 and 19 | 4 of 4 parse |
| External links | 57 of 59 return 200. Two sites refuse automated requests: the 1986 kidney stone paper and Khan Academy support |
| gitleaks 8.30.1 (checksum verified), all branches and history | No leaks |
| Email addresses in files and commit authors | None outside the allowed no-reply and example addresses |

**Published values that changed:** only the PL-24 gradient-check error, from 3.1e-11 to 2.6e-11, because log loss is now computed in its stable form. PL-14 keeps its counts but names them as safe placements. All other earlier values are the same.

**Not run, because there is no application:** unit, browser, performance, accessibility and security tests. Generator results in browser engines are unknown until P01.

## Owner actions

The full list with current settings is in [document 21](../planning/21-P01-IMPLEMENTATION-BRIEF.md#owner-actions). Before P01:

- [ ] Branch rules, step 1, on `main` and `dev`
- [ ] Private vulnerability reporting on
- [ ] Dependabot alerts and security updates on
- [ ] Written decision on ADR-0001, ADR-0002 and ADR-0004
- [ ] Approve and merge pull request #1 after the re-audit

## Risks accepted until later phases

| Risk | Checked in |
| --- | --- |
| Pyodide may not fit on learners' phones | Start of P09 |
| Browsers may differ from Node.js in generator results | P01 |
| Opaque-origin sandbox may not load Python | P09 |
| An instructor could add invented learners to isolate one student | Cannot be prevented by software; logged and disclosed (P16) |
| 60 students detect only a large difference | Stated in every pilot report |
| Subject, Bangla, legal and ethics reviews have not happened | P05, P11, P18 |

## Targeted re-audit

Work in a separate clone, on the head of pull request #1.

```sh
git fetch origin && git switch --detach origin/docs/p00-product-blueprint
git merge-base --is-ancestor a42e075 HEAD && echo "fast-forward from the audited commit"
git diff --stat a42e075..HEAD
python3 scripts/validate_planning.py
python3 scripts/test_validate_planning.py
python3 scripts/test_reference.py --full      # needs NumPy, SciPy, scikit-learn
```

1. **F-01:** remove P07 from P12 and P17 yourself, in the text and in the diagram. The validator must fail. Then look for another phase that could be skipped without an error.
2. **F-02:** run your own search against the function in document 09, with graphs you generate. Read `astar_before` in the test and confirm that it is the old algorithm.
3. **F-04:** write new errors that are not in the list of 27, and report any that pass.
4. **F-05:** can a kernel follow the snapshot contract and still give a different run after a seek?
5. **F-06 and F-11:** recompute PL-16, PL-17, PL-22 and PL-26 by your own method. Decide whether the PL-22 tolerance change is justified.
6. **F-08:** attack the snapshot rule with a sequence of completions and deletions. Attack the recovery code replacement as a dishonest instructor.
7. **F-09:** is the waiting list the right recommendation for 60 students? Argue for the one-group design.
8. **Scope:** confirm that no application code, setting, license or ADR status changed.

Say for each finding: closed, closed with a condition, or still open.
