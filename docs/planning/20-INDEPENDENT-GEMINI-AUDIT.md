# 20. Independent audit guide for Gemini

You are reviewing P00. You did not write it, and your job is to find what is wrong with it. Agreement without reproduced evidence has no value here.

## Ground rules

- Work in a separate clone or worktree. Do not change the author's branch.
- Reproduce before you judge. Open the source, run the script, redo the calculation.
- Put findings on the pull request. Do not fix them yourself.
- Do not merge. The owner decides after reading your report.

## Step 1: confirm the baseline

```sh
git clone https://github.com/A-K-M-Asifuzzaman/TensorFoundry.git tf-audit && cd tf-audit
git switch docs/p00-product-blueprint
git merge-base HEAD origin/main      # expect ed8e567d3ed16832a5e5617d2e0252902c0c6245
git diff --stat origin/dev...HEAD    # documents, settings files and scripts/ only
```

## Step 2: run the structural checks

Python 3.10 or newer, no packages.

```sh
python3 scripts/validate_planning.py          # structure of the documents
python3 scripts/test_validate_planning.py     # each check rejects a deliberate error
python3 scripts/test_reference.py             # search, generator and replay regressions; uses Node.js if present
```

Expect `0 failed` from the first and third, and `0 problems` from the second. Read the scripts as well: a passing check shows structure, not quality. Until P00-C01 the validator was embedded in this file. The first audit found eight kinds of error that it missed, so it moved to one script with a test for each.

## Step 3: reproduce the numbers

```sh
python3 -m venv /tmp/tfv && /tmp/tfv/bin/pip install numpy==2.5.1 scipy==1.18.0 scikit-learn==1.9.0
awk '/^```python title=reference/{f=1;next} /^```/{f=0} f' docs/planning/09-PILOT-LAB-SPECIFICATIONS.md > /tmp/tf_reference.py
awk '/^```python title=statistics/{f=1;next} /^```/{f=0} f' docs/planning/17-EVALUATION-PROTOCOL.md > /tmp/tf_statistics.py
/tmp/tfv/bin/python /tmp/tf_reference.py
/tmp/tfv/bin/python /tmp/tf_statistics.py
/tmp/tfv/bin/python scripts/test_reference.py --full   # document 09 still matches its script
```

Compare the output with the Reference lines in document 09 and the figures in documents 11, 15, 17 and 18. Then check at least **eight laboratories by another method**: by hand, in another library, or with your own code. Running the author's script again does not count as independent. Include PL-06, PL-12, PL-16, PL-22, PL-24 and PL-30, where mistakes are most likely.

## Step 4: check the sources

Open every source in documents 01, 16 and 18. Look hardest at these:

| Claim | Where | Why it needs attention |
| --- | --- | --- |
| Transformer Explainer study results | 01 | Read from the paper; confirm the exclusions and the limits |
| 17% lower grades after unguarded GPT-4 use | 01, 10 | Read from summaries because the journal page blocked access |
| Khanmigo language support and availability | 01 | Read from a search summary only |
| CNN Explainer details | 01 | Partly read through an automated summary |
| Personal Data Protection Act, 2026 | 16 | Secondary source; the Act was not read |
| Ethics approval requirement | 15 | The guideline may not cover this type of study |
| CS2023 hours | 04 | Extracted from the HTML report |
| Prices and limits | 18 | They change |
| Name availability | 00 | One day's lookup, not clearance |

## Step 5: judge the substance

**Product:** Is the pilot still too large? What would you cut first? Does the differentiation matrix treat any product unfairly?

**Learning:** Are any misconceptions in document 04 unrealistic, or any corrections misleading? Are any prerequisite edges wrong or missing? Will the nine-lesson core be too easy for third-year students?

**Mathematics:** Are the tolerances achievable and strict enough? Is an important edge case missing? Is any simplified explanation false?

**Architecture:** Argue for the strongest rejected option in ADR-0001, 0002 and 0005. Does it win?

**Security:** Try to design an attack on the separate-origin sandbox, the join codes and the small-group rule.

**Evaluation:** Can any threshold be met by a system that is still harmful? Are the sample sizes honest?

**Design:** Can you build P03 from document 13 without guessing? List every gap. Check the contrast ratios yourself. Have a Bangla reader look at the glossary drafts.

**Roadmap:** Is any dependency missing? Does any phase mix too much?

## Known weak points, stated by the author

1. Forty lessons and 200 items depend on reviewers who have not been named.
2. The prerequisite edges come from judgement, not data.
3. Phone performance and Pyodide memory use have not been measured.
4. Bangla terms are drafts.
5. No product in the comparison was tested hands-on.
6. The pilot cannot show cause and effect.
7. Legal and ethics answers are open.

## Report format

Start with a verdict: **accept**, **accept with conditions** or **reject**. Then for each finding:

| Field | Content |
| --- | --- |
| Severity | Blocker, major, minor or note |
| Location | File and heading |
| Problem | What is wrong |
| Evidence | Source, calculation or command output |
| Suggested change | Specific |

A **blocker** is a wrong fact or number that affects a decision, a safety or legal gap, a missing required deliverable, or a broken dependency. Finish with what you checked, what you could not check, and the commands you ran.
