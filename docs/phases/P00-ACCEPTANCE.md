# P00 acceptance record

**Phase:** product research and engineering blueprint. **Date:** 2026-12-15. **Author:** Claude (Opus 5.5). **Reviewer:** Gemini; first audit and final audit done. **Approver:** repository owner.

**Technical verdict: ACCEPT**, by the [final independent audit](P00-R02-FINAL-AUDIT.md) of commit `0cb6d06`. **The owner approved the result** and three decision records, with conditions. The repository settings that the merge depended on are verified below. P00 is complete with the merge of pull request #1 into `dev`.

## Owner approval

Given in writing by the repository owner on 2026-12-15, in the instruction that closes P00:

| Subject | Decision |
| --- | --- |
| [ADR-0001](../adr/0001-local-first-static-web.md), local-first static web | Accepted |
| [ADR-0002](../adr/0002-numerical-runtime.md), TypeScript numerical runtime | Accepted |
| [ADR-0004](../adr/0004-deterministic-experiments.md), deterministic experiments | Accepted |
| The other seven ADRs | Stay Proposed |
| Merge of pull request #1 into `dev` | Approved, **only after the open governance conditions are verified** |
| P01 | Approved, only after P00 is accepted and merged |

No decision was given on the public name, the license, legal questions, ethics or reviewers. Those stay open for the phases in the table of remaining blockers.

## Repository settings

On 2026-12-15 the owner authorized these changes in writing. They were made through the GitHub API and then read back. Before that, all rows except the last were off.

| Condition | State read back | Result |
| --- | --- | --- |
| Rule set "Protect main and dev" (ID 29597405) | Active; targets `main` and `dev` only; nobody can bypass it | Met |
| Pull request required, 0 approvals, conversations resolved | On | Met |
| Force pushes and deletion blocked | On | Met |
| Private vulnerability reporting | On | Met |
| Dependabot alerts and security updates | On | Met |
| Secret scanning and push protection | On, unchanged | Met |

A direct push of an empty commit to `dev` was refused with "Changes must be made through a pull request". The block on force pushes was confirmed from the active rule only, because no force push may be made in this project, not even as a test. No required status check is set yet; P01 adds it after the `gate` check exists.

The sections from "First independent audit" down describe the first submission, commit `a42e075`, and are kept as they were written.

## First independent audit

| Item | Value |
| --- | --- |
| Audit | P00-R01, by Gemini, on commit `a42e075`, 2026-12-15 |
| Verdict | **ACCEPT WITH CONDITIONS** |
| Findings | 17: 3 blockers, 7 major, 4 minor, 3 notes |
| Published | [Comment on pull request #1](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/1#issuecomment-7739016101) |
| Answer | [P00-C01](P00-C01-REMEDIATION.md), accepted by the [final audit](P00-R02-FINAL-AUDIT.md) |

Two statements below proved too strong. The validator's 19 passing checks missed eight kinds of error, and the published A\* search could return a path that was not the cheapest. The original text is kept so that the record stays honest.

## Verdict at first submission

**Author's verdict: CONDITIONAL GO for P01.** The plan is complete enough to build the engineering foundation. P00 is not accepted until the independent review and the owner's approval are recorded below.

Conditions before P01 starts:

1. Gemini completes the [audit](../planning/20-INDEPENDENT-GEMINI-AUDIT.md) with no open blocker.
2. The owner approves and merges the pull request.

P01 does not depend on the name, license, reviewers, ethics or legal answers, but later phases do. Their deadlines are in the [roadmap](../planning/19-IMPLEMENTATION-ROADMAP.md).

## Git

| Item | Value |
| --- | --- |
| Starting commit | `ed8e567d3ed16832a5e5617d2e0252902c0c6245` |
| Branch | `docs/p00-product-blueprint` |
| Base | `dev`, created from the starting commit |
| Pull request | [#1](https://github.com/A-K-M-Asifuzzaman/TensorFoundry/pull/1) |
| Final commit | The head of pull request #1. A file cannot contain its own commit hash |

## Delivered

- 22 planning documents, numbered 00 to 21
- 10 architecture decision records, all Proposed
- Governance: README, CONTRIBUTING, SECURITY, CHANGELOG, AGENTS, editor and ignore settings, pull request template
- Scripts inside the documents for validation (20), laboratory references (09), statistics (17) and the cross-check below

Not delivered, because P00 excludes it or the owner must decide: application code, CI, deployment, a license, and a final name.

## Test results at first submission

| Check | Passed | Failed | Skipped |
| --- | --- | --- | --- |
| Planning validator | 19 | 0 | 0 |
| Validator detects deliberate errors | 6 | 0 | 0 |
| Reference script reproduces document 09 | 1 | 0 | 0 |
| Reference values agree with a second method | 13 | 0 | 0 |
| Random generator matches in Python and JavaScript | 2 seeds | 0 | 0 |
| External links load | 46 | 0 | 2 blocked automated requests |

Commands were in document 20 at that commit. Current commands and results are in the [remediation record](P00-C01-REMEDIATION.md). The two links not confirmed are the 1986 kidney stone paper's DOI and the Khan Academy support page.

There are no unit, browser, security or performance tests, because there is no software.

### Corrections made during the work

- The first search grid for PL-12 was replaced: A* expanded as many cells as breadth-first search, so it could not teach the idea.
- A computer-use figure was corrected from 11.3% to 11.8% after its source page was opened.
- The data protection section first relied on the 2025 ordinance, which a 2026 Act has replaced.
- The pilot's secure tests first had to cover year-specific content, which 60 items cannot do. A shared nine-lesson core replaced that.
- One cross-check disagreed at first. The check had miscounted a term in the BM25 example; the reference value was right.

## Numerical evidence

Document 09 holds the values. This script checks 13 of them with different routines (SciPy optimizer, SciPy signal, scikit-learn) or by direct arithmetic.

```python title=crosscheck
import numpy as np, warnings; warnings.filterwarnings("ignore")
from scipy import signal, special, stats, optimize
from sklearn.metrics import f1_score, ndcg_score
from sklearn.cluster import KMeans
from sklearn.tree import DecisionTreeClassifier
def ok(n,a,b,t=1e-5): print(n, "agree" if np.allclose(a,b,atol=t) else "DIFFER", np.round(a,6))
y=np.array([0,0,1,0,1,1]);x=np.arange(6.)
r=optimize.minimize(lambda b:np.mean(np.logaddexp(0,b[0]+b[1]*x)-y*(b[0]+b[1]*x)),[0,0],method="Nelder-Mead",options=dict(xatol=1e-10,fatol=1e-14,maxiter=9999))
ok("PL-16 direct search",r.x,[-3.035069,1.214028],1e-4)
ok("PL-08 logsumexp",special.logsumexp([1000,1000]),1000.693147)
ok("PL-25 correlate2d",signal.correlate2d(np.array([[0,0,1,1.]]*4),np.array([[-1,0,1.]]*3),"valid"),np.full((2,2),3))
ok("PL-28 softmax",special.softmax(np.array([1,1,2])/2**.5),[.248255,.248255,.50349])
ok("PL-29 entropy T=.5",stats.entropy(special.softmax(np.array([2,1,0,-1])/.5)),.455429)
P=[[0,0],[0,1],[4,0],[4,1]]
ok("PL-20 sklearn poor start",KMeans(2,init=np.array([[2.,0],[2,1]]),n_init=1).fit(P).inertia_,16); ok("PL-20 sklearn good start",KMeans(2,init=np.array([[0.,0],[4,0]]),n_init=1).fit(P).inertia_,1)
t=np.r_[np.ones(50),np.zeros(950)];p=np.r_[np.ones(30),np.zeros(20),np.ones(70),np.zeros(880)];ok("PL-21 sklearn F1",f1_score(t,p),.4)
ok("PL-30 sklearn nDCG",ndcg_score([[0,1,0,1,0]],[[5,4,3,2,1]]),.650921)
l=stats.linregress(range(1,6),[2.1,3.9,6.2,7.8,10.1]);ok("PL-15 linregress",[l.intercept,l.slope],[.05,1.99])
d=DecisionTreeClassifier(max_depth=1).fit([[0]]*4+[[0]]+[[1]]+[[1]]*4,[0]*4+[1]+[0]+[1]*4);ok("PL-19 sklearn Gini",[d.tree_.impurity[0],.5*d.tree_.impurity[1]+.5*d.tree_.impurity[2]],[.5,.32])
ok("PL-05 counts",90/(90+891),.091743)
import math; h=1.5  # BM25 by hand, doc 1: each term once, length 4, average 5
def s(df,f,L):return math.log(1+(3-df+.5)/(df+.5))*f*2.5/(f+1.5*(.25+.75*L/av))
av=(4+5+8)/3; ok("PL-30 BM25 doc 1 and 3",[2*s(2,1,4),s(2,1,8)+s(2,2,8)],[1.083398,.989484])
```

## Performance

Nothing was measured. Every performance figure in the plan is a target.

## Security findings

- A pattern scan found no credentials or personal email addresses in tracked files. Dedicated secret scanning starts in P01.
- `main` has no branch protection, and private vulnerability reporting is off. Both need the owner.
- The repository is public, so secure test items must never be committed to it.

## Known limitations

- Subject and Bangla reviewers have not been named. This is the largest delivery risk.
- Curriculum, prerequisite links and Bangla terms have not been reviewed by a subject expert.
- Some sources were read through summaries. Document 20 lists them.
- Phone performance, Python memory use and real costs are unknown.

## Remaining blockers

| Blocks | Item | Who |
| --- | --- | --- |
| P01 | Nothing after the merge of pull request #1 | - |
| P05 | Named subject and Bangla reviewers | Owner |
| P10 | Public name and hosting decision | Owner |
| P11 | Legal answers on personal data | Owner, with qualified advice |
| P14 | Model provider and budget | Owner |
| P18 | Written ethics decision and university agreement | Owner, instructor |

## Rollback

Revert the merge commit on `dev`. There is no deployment and no data.

## Review and approval

| Role | Name | Date | Decision |
| --- | --- | --- | --- |
| Independent reviewer, P00-R01 | Gemini | 2026-12-15 | Accept with conditions |
| Independent reviewer, P00-R02 | Gemini | 2026-12-15 | Accept |
| Owner | Repository owner | 2026-12-15 | Approved; merge conditions met |
