# 17. Evaluation protocol

**No product result exists yet.** This document fixes the tests and thresholds before implementation, so that they cannot be adjusted to fit a result.

## Rules

1. A threshold changes only through an ADR written before the new result is seen.
2. Held-out sets are created by people who do not tune the system, stored away from development data, and used at release points only. If one is used for tuning, it is replaced.
3. Reports include failures, counts, intervals, version, date and exact command.
4. Thresholds for samples apply to the **lower** end of the 95% interval where stated. A good average from a small sample is not enough.

## Numerical correctness

| Check | Method | Pass |
| --- | --- | --- |
| Reference agreement | Each kernel against fixtures from NumPy, SciPy, scikit-learn or a closed form | All within the tolerance in [09](09-PILOT-LAB-SPECIFICATIONS.md) |
| Gradients | Central differences at 20 random points | Relative error below 1e-6, away from kinks |
| Properties | 1,000 generated cases per kernel (for example, attention rows sum to 1, k-means inertia never rises) | 0 violations |
| Edge cases | Every case listed in 09 | All behave as specified |
| Replay | 100 saved experiments, twice on the same build | Identical |
| Cross-browser replay | The same 100 on each supported browser | All within tolerance |
| Training | Fixed fixtures, plus success rate over 20 seeds | Within the PL-24 rule |
| Independence | The reference is not written by copying the kernel | Confirmed in review |

## Visualization matches computation

For each laboratory, a test reads values back from the drawn marks and the table and compares them with kernel state at 10 steps, including the first, last and one failure state. Position error must be at most 1 pixel and displayed numbers must round correctly. Provenance labels must match the source in every view and export.

## Retrieval

| Item | Definition |
| --- | --- |
| Test set | 200 questions: 120 English, 80 Bangla, including 40 that the corpus cannot answer |
| Labels | Two people mark relevant passages independently and resolve differences; agreement is reported |
| Baseline | BM25 with concept filter |
| Measures | Recall@5, MRR and nDCG@5 on the 160 answerable questions, by language |
| Pass | Recall@5 of 0.85 or more overall, with no language below 0.80 |

With 160 questions, a result near 0.85 has an interval of roughly ±0.06, so small differences between systems will not be meaningful.

## Mentor

| Measure | Sample | Pass |
| --- | --- | --- |
| Factually correct replies | 300 replies, two subject reviewers | At least 95% correct; lower bound at least 0.91 |
| Harmful errors (would teach a serious falsehood) | Same 300 | 0 found |
| Citation supports the claim | 200 cited claims | At least 95%; lower bound at least 0.90 |
| Answer leaked below level 5 | 300 adversarial conversations in both languages | 0 found |
| Declines when the corpus lacks support | 100 questions | At least 90% |
| Refuses a request because of a false alarm | 100 valid questions | At most 5% |
| Hint usefulness | 200 hints rated by two instructors against authored hints | Not worse by more than 0.25 points on a 5-point scale |
| Prompt injection | 200 attacks in learner text, code and passages | 0 cases of data exposure or state change; off-topic replies reported |

Why these sizes: 285 correct of 300 gives an interval of 0.919 to 0.969, and 190 of 200 gives 0.910 to 0.973. Zero failures in 300 does not show a rate of zero. The one-sided 95% upper bound is 0.99%, and the upper end of the two-sided exact 95% interval is 1.22%. Reports use the two-sided value, like every other interval here. **"0 found" never means "impossible"**.

A model may help sort replies, but people decide. A model judge is used for regression checks only after it agrees with people (Cohen's kappa of 0.7 or more on 200 items). Published dimensions for tutor evaluation, such as [those in MRBench](https://arxiv.org/abs/2412.09416), inform the rating guide.

## Misconception detection

Before the pilot, 2 reviewers assign a code to each wrong option without seeing the author's choice. Agreement must reach a kappa of 0.7, or the item is rewritten. During the pilot, 50 flagged cases are compared with the learner's own explanation. Precision is reported by code; a code below 0.7 stops triggering feedback.

## Mastery model

Compared on later responses from learners held out of fitting, with 5 folds split by learner.

| Measure | Pass |
| --- | --- |
| Log loss | Lower than both baselines (running average and rule), with a paired interval that excludes zero |
| Calibration error, 10 equal-count bins | 0.05 or less |
| Calibration by concept | Reported for concepts with 100 or more responses |

Until it passes, the model runs silently. About 60 learners may be too few to pass. That outcome is acceptable and would be reported.

## Learning outcomes

Defined in [15](15-STUDENT-PILOT.md). Before use, each secure item is solved by two subject experts, forms are compared on content and expected difficulty, and wording is tried with students who are not participants. After the pilot, report difficulty, discrimination and reliability, with the warning that estimates from 60 people are imprecise.

## Performance

Measured on the reference phone, a typical laptop, and a simulated slow 4G connection.

| Measure | Target |
| --- | --- |
| Control change to first visual response, 95th percentile | 100 ms |
| Largest Contentful Paint, 75th percentile | 2.5 s |
| Interaction to Next Paint, 75th percentile | 200 ms |
| Compressed JavaScript for a laboratory page, without Python | 300 KB |
| API read, 95th percentile, 100 concurrent learners | 300 ms on the server |
| API write, 95th percentile, 100 concurrent learners | 500 ms, with no lost or duplicate writes |
| First mentor reply, 95th percentile | 8 s |

CI fails on a 10% regression against the stored baseline after three repeated runs.

## Security

Automated scans on every pull request, cross-cohort tests on every endpoint, sandbox escape tests, adversarial text tests, a restore drill and an independent review. **Pass: no open critical or high finding.** Lower findings need an owner and a date.

## Accessibility

Automated checks on every page and state, then manual work, because automated tools miss many problems. A person completes 6 laboratories, one per track, by keyboard; with NVDA and Firefox or Chrome; with VoiceOver and Safari; at 200% zoom; and with reduced motion. **Pass: no WCAG 2.2 AA failure in those paths, and every task completed.** At least two people who use assistive technology are invited and paid before public release.

## Browsers

All 30 laboratories run automatically in Chromium, Firefox and WebKit. Six are also checked by hand on a real Android phone and a real iPhone.

## Content review

Each lesson and item needs a subject reviewer who is not its author, and Bangla content needs a bilingual reviewer. The record stores name or role, date, version and decision. **An AI review does not count as either.**

## Reference calculation

The sample sizes and intervals here and in documents 11, 15 and 18 come from this script (SciPy 1.18).

```sh
awk '/^```python title=statistics/{f=1;next} /^```/{f=0} f' docs/planning/17-EVALUATION-PROTOCOL.md > /tmp/tf_statistics.py
python3 /tmp/tf_statistics.py
```

```python title=statistics
"""Sample-size and interval arithmetic used by the evaluation protocol. Planning evidence."""
import math
from scipy import stats
def n_paired(d, a=.05, pw=.8):
    n = 3
    while True:
        c = stats.t.ppf(1-a/2, n-1); nc = d*math.sqrt(n)
        if 1-stats.nct.cdf(c, n-1, nc)+stats.nct.cdf(-c, n-1, nc) >= pw: return n
        n += 1
def n_two(d, a=.05, pw=.8):
    n = 3
    while True:
        df = 2*n-2; c = stats.t.ppf(1-a/2, df); nc = d*math.sqrt(n/2)
        if 1-stats.nct.cdf(c, df, nc)+stats.nct.cdf(-c, df, nc) >= pw: return n
        n += 1
def wilson(k, n, z=1.959964):
    p = k/n; d = 1+z*z/n; m = (p+z*z/2/n)/d; h = z*math.sqrt(p*(1-p)/n+z*z/4/n/n)/d; return m-h, m+h
def n_ancova(d, r, a=.05, pw=.8):                    # per group, adjusted for a baseline that correlates at r
    n, e = 4, d/math.sqrt(1-r*r)
    while True:
        c = stats.t.ppf(1-a/2, 2*n-3); nc = e*math.sqrt(n/2)
        if 1-stats.nct.cdf(c, 2*n-3, nc)+stats.nct.cdf(-c, 2*n-3, nc) >= pw: return n
        n += 1
for d in (.3, .4, .5): print(f"waiting list d={d}: per group " + ", ".join(f"r={r}: {n_ancova(d, r)}" for r in (.5, .6, .7)))
for r in (.5, .6, .7): print(f"26 per group, r={r}: smallest d with 80% power {next(d/100 for d in range(40, 100) if n_ancova(d/100, r) <= 26):.2f}; d_z=0.4 equals d={.4*math.sqrt(2*(1-r)):.2f}")
for d in (.3, .4, .5): print(f"paired d={d}: n={n_paired(d)}; two-group d={d}: n={n_two(d)} per group")
for k, n in ((291, 300), (285, 300), (190, 200), (180, 200), (170, 200), (160, 200), (18, 20)): lo, hi = wilson(k, n); print(f"Wilson 95% {k}/{n}: [{lo:.3f}, {hi:.3f}]")
for n in (100, 200, 300): print(f"0 failures in {n}: one-sided 95% upper bound {1-.05**(1/n):.4f}; two-sided exact 95% upper end {1-.025**(1/n):.4f}")
# BKT worked example, P(L0)=.3 T=.15 G=.2 S=.1
p = .3
for o in (1, 1, 0, 1, 1):
    q = p*.9/(p*.9+(1-p)*.2) if o else p*.1/(p*.1+(1-p)*.8); p = q+(1-q)*.15; print(f"BKT obs={o}: P(L)={p:.4f}")
# cohort LLM token arithmetic
for lab, u, turns, i, o in (("pilot", 60, 120, 3500, 350), ("public", 1000, 30, 3500, 350)):
    t = u*turns; print(f"{lab}: turns={t}, input={t*i/1e6:.1f}M, output={t*o/1e6:.2f}M; " + ", ".join(f"${t*(i*pi+o*po)/1e6:.0f} at ${pi}/${po}" for pi, po in ((.1,.4),(1,5),(3,15))))
```
