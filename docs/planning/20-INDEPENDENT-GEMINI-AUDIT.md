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
git diff --stat origin/dev...HEAD    # documentation and repository settings files only
```

## Step 2: run the structural checks

Python 3.10 or newer, no packages.

```sh
awk '/^```python title=validate/{f=1;next} /^```/{f=0} f' docs/planning/20-INDEPENDENT-GEMINI-AUDIT.md > /tmp/tf_validate.py
python3 /tmp/tf_validate.py
```

Expect `0 failed`. Read the script as well: a passing check shows structure, not quality.

## Step 3: reproduce the numbers

```sh
python3 -m venv /tmp/tfv && /tmp/tfv/bin/pip install numpy==2.5.1 scipy==1.18.0 scikit-learn==1.9.0
awk '/^```python title=reference/{f=1;next} /^```/{f=0} f' docs/planning/09-PILOT-LAB-SPECIFICATIONS.md > /tmp/tf_reference.py
awk '/^```python title=statistics/{f=1;next} /^```/{f=0} f' docs/planning/17-EVALUATION-PROTOCOL.md > /tmp/tf_statistics.py
/tmp/tfv/bin/python /tmp/tf_reference.py
/tmp/tfv/bin/python /tmp/tf_statistics.py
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

## Validation script

```python title=validate
"""Checks the P00 planning set. Standard library only. Run from the repository root."""
import re, subprocess, sys
from pathlib import Path

P = Path("docs/planning")
errors = []
def check(ok, label, detail=""):
    print(("PASS  " if ok else "FAIL  ") + label + (f": {detail}" if detail else ""))
    if not ok: errors.append(label)
def text(n): return next(P.glob(f"{n:02d}-*.md")).read_text(encoding="utf-8")

names = """PRODUCT-VISION COMPETITIVE-RESEARCH PRODUCT-REQUIREMENTS LEARNING-METHODOLOGY CURRICULUM
KNOWLEDGE-GRAPH SYSTEM-ARCHITECTURE LABORATORY-ENGINE LABORATORY-CATALOGUE PILOT-LAB-SPECIFICATIONS AI-MENTOR
ADAPTIVE-LEARNING CODING-SANDBOX DESIGN-SYSTEM INSTRUCTOR-DASHBOARD STUDENT-PILOT SECURITY-AND-PRIVACY
EVALUATION-PROTOCOL INFRASTRUCTURE-AND-COST IMPLEMENTATION-ROADMAP INDEPENDENT-GEMINI-AUDIT P01-IMPLEMENTATION-BRIEF""".split()
missing = [f"{i:02d}-{n}" for i, n in enumerate(names) if not (P / f"{i:02d}-{n}.md").is_file()]
check(not missing, "22 planning documents exist", str(missing or 22))
root = "README.md CONTRIBUTING.md SECURITY.md CHANGELOG.md AGENTS.md .gitignore .editorconfig .github/pull_request_template.md docs/adr/README.md docs/phases/P00-ACCEPTANCE.md".split()
missing = [f for f in root if not Path(f).is_file()]
check(not missing, "governance files exist", str(missing or len(root)))

# Concept graph
rows = re.findall(r"^\| ([A-Z]{2}-\d\d) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", text(5), re.M)
graph = {r[0]: [] if r[2].strip() == "none" else [x.strip() for x in r[2].split(",")] for r in rows}
taught = {r[3].strip(): r[0] for r in rows if r[3].strip() != "-"}
unknown = {q for ps in graph.values() for q in ps if q not in graph}
check(len(rows) == len(graph) and not unknown, "concept prerequisites exist", f"{len(graph)} concepts, {sum(map(len, graph.values()))} edges")
done, stack = set(), set()
def cyclic(n):
    if n in done: return False
    if n in stack: return True
    stack.add(n); bad = any(cyclic(q) for q in graph.get(n, [])); stack.discard(n); done.add(n); return bad
check(not any(cyclic(n) for n in graph), "concept graph has no cycles")

# Curriculum
lessons = re.findall(r"^\| (L\d\d) [^|]*\|[^|]*\| ([A-Z]{2}-\d\d) \| (PL-\d\d) \|", text(4), re.M)
ids = [l[0] for l in lessons]
check(ids == [f"L{i:02d}" for i in range(1, 41)], "40 lessons in order", str(len(ids)))
check(all(taught.get(l) == c for l, c, _ in lessons) and len(taught) == 40, "each lesson matches one pilot concept")
closed = [f"{l}<-{q}" for l, c, _ in lessons for q in graph[c] if q not in taught.values()]
check(not closed, "pilot concepts depend only on pilot concepts", str(closed or "closed"))
pos = {c: i for i, (_, c, _) in enumerate(lessons)}
late = [f"{c} needs {q}" for _, c, _ in lessons for q in graph[c] if pos.get(q, 99) >= pos[c]]
check(not late, "lesson order respects prerequisites", str(late or "ordered"))
core = re.search(r"same nine lessons: (.*?)\.", text(15)).group(1)
core = set(re.findall(r"L\d\d", core)); core_c = {c for l, c, _ in lessons if l in core}
gaps = [q for c in core_c for q in graph[c] if q not in core_c]
check(len(core) == 9 and not gaps, "pilot shared core is closed under prerequisites", str(gaps or sorted(core)))

# Laboratories
cat = re.findall(r"^\| (LC-[A-Z]{2}-\d\d) \| ([^|]+) \|[^|]*\|[^|]*\| ([^|]+) \|$", text(8), re.M)
check(len(cat) == 210 and len({c[0] for c in cat}) == 210 and len({c[1] for c in cat}) == 210, "210 distinct laboratory concepts", str(len(cat)))
want = {f"PL-{i:02d}" for i in range(1, 31)}
pilot = [c[2].strip() for c in cat if c[2].startswith("PL-")]
specs = re.split(r"^### (PL-\d\d): .*$", text(9), flags=re.M)
spec = dict(zip(specs[1::2], specs[2::2]))
check(sorted(pilot) == sorted(want) and set(spec) == want, "30 pilot laboratories in catalogue and specifications")
fields = ["Goal", "Predict", "Algorithm", "Controls", "Outputs", "Tolerance", "Reference", "Edge cases"]
bad = [f"{k}:{f}" for k, v in spec.items() for f in fields if f"- **{f}:**" not in v]
check(not bad, "each pilot laboratory has all 8 fields", str(bad or "complete"))
check({l[2] for l in lessons} == want, "each pilot laboratory serves a lesson", str(sorted(want - {l[2] for l in lessons}) or "all used"))

# Exercises, roadmap, decisions
ex = re.findall(r"^\| (EX-\d\d) \|[^|]+\| (L\d\d) \|", text(12), re.M)
check(len({e[0] for e in ex}) == 30 and all(e[1] in ids for e in ex), "30 coding exercises map to lessons")
ph = re.split(r"^### (P\d\d): .*$", text(19), flags=re.M); phases = dict(zip(ph[1::2], ph[2::2]))
need = ["Dependencies", "Objective", "Scope", "Exclusions", "Expected artifacts", "Primary agent", "Independent reviewer", "Functional acceptance", "Numerical acceptance", "Security acceptance", "Performance acceptance", "Documentation", "Rollback strategy", "Definition of done"]
bad = [f"{k}:{f}" for k, v in phases.items() for f in need if f"**{f}:**" not in v]
check(list(phases) == [f"P{i:02d}" for i in range(1, 20)] and not bad, "19 phases with every required field", str(bad or 19))
check(len(list(Path("docs/adr").glob("0*.md"))) == 10, "10 decision records")

# Links, secrets, scope
files = [f for f in subprocess.run(["git", "ls-files"], capture_output=True, text=True).stdout.split("\n") if f]
broken = []
for f in files:
    if f.endswith(".md"):
        body = re.sub(r"^```.*?^```", "", Path(f).read_text(encoding="utf-8"), flags=re.S | re.M)
        for link in re.findall(r"\]\(([^)\s]+)\)", body):
            if not re.match(r"https?:|#", link) and not (Path(f).parent / link.split("#")[0]).exists(): broken.append(f"{f} -> {link}")
check(not broken, "internal links resolve", str(broken or "ok"))
secret = re.compile(r"AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|[\w.+-]+@(?:gmail|yahoo|outlook|hotmail)\.com")
hits = [f for f in files if secret.search(Path(f).read_text(encoding="utf-8", errors="ignore"))]
check(not hits, "no credentials or personal email addresses", str(hits or "none"))
other = [f for f in files if not f.endswith(".md") and f not in (".gitignore", ".editorconfig")]
check(not other, "documentation-only change", str(other or len(files)))
print(f"\n{len(errors)} failed"); sys.exit(bool(errors))
```
