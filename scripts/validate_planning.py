"""Checks the planning documents for structural errors. Standard library only.

    uv run --locked python scripts/validate_planning.py [repository root]

It checks structure, not quality: it cannot tell whether a lesson teaches well or a fact is true.
scripts/test_validate_planning.py proves that each check can fail.
"""

import re
import subprocess
import sys
from collections.abc import Collection, Mapping, Sequence
from pathlib import Path

type Graph = Mapping[str, Sequence[str]]

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent).resolve()
PLAN = ROOT / "docs/planning"
errors: list[str] = []


def check(ok: bool, label: str, detail: object = "") -> None:
    print(("PASS  " if ok else "FAIL  ") + label + (f": {detail}" if detail != "" else ""))
    if not ok:
        errors.append(label)


def report(bad: Sequence[object], label: str, good: object) -> None:
    check(not bad, label, bad or good)


def doc(n: int) -> str:
    return next(PLAN.glob(f"{n:02d}-*.md")).read_text(encoding="utf-8")


def repeated(items: Sequence[str]) -> list[str]:
    return sorted({i for i in items if items.count(i) > 1})


def span(prefix: str, a: int, b: int) -> list[str]:
    return [f"{prefix}{i:02d}" for i in range(a, b + 1)]


def find(pattern: str, text: str, flags: int = 0) -> re.Match[str]:
    match = re.search(pattern, text, flags)
    if not match:
        sys.exit(f"FAIL  a document no longer contains the text that this script reads: {pattern}")
    return match


def expand(cell: str) -> list[str]:
    """'L01 to L04, L06' -> ['L01', 'L02', 'L03', 'L04', 'L06']"""
    out: list[str] = []
    for p, a, b in re.findall(r"\b([A-Z]+-?)(\d\d)(?: to [A-Z]+-?(\d\d))?", cell):
        out += span(p, int(a), int(b or a))
    return out


def ancestors(graph: Graph, node: str) -> set[str]:
    seen: set[str] = set()
    todo = list(graph.get(node, ()))
    while todo:
        n = todo.pop()
        if n not in seen:
            seen.add(n)
            todo += graph.get(n, ())
    return seen


def cyclic(graph: Graph) -> list[str]:
    return sorted(n for n in graph if n in ancestors(graph, n))


def arrows(text: str) -> set[tuple[str, str, str]]:
    """(from, to, kind) for every arrow in the first Mermaid diagram. Kind is the arrow's label."""
    out: set[tuple[str, str, str]] = set()
    for line in find(r"```mermaid\n(.*?)```", text, re.S).group(1).splitlines():
        parts = re.split(r"\s*(?:--|==|-\.-)>(?:\|([^|]*)\|)?\s*", line.strip())
        for i in range(0, len(parts) - 2, 2):
            out |= {
                (a.strip(), b.strip(), parts[i + 1] or "required")
                for a in parts[i].split("&")
                for b in parts[i + 2].split("&")
            }
    return out


# ---- Files
names = [
    "PRODUCT-VISION",
    "COMPETITIVE-RESEARCH",
    "PRODUCT-REQUIREMENTS",
    "LEARNING-METHODOLOGY",
    "CURRICULUM",
    "KNOWLEDGE-GRAPH",
    "SYSTEM-ARCHITECTURE",
    "LABORATORY-ENGINE",
    "LABORATORY-CATALOGUE",
    "PILOT-LAB-SPECIFICATIONS",
    "AI-MENTOR",
    "ADAPTIVE-LEARNING",
    "CODING-SANDBOX",
    "DESIGN-SYSTEM",
    "INSTRUCTOR-DASHBOARD",
    "STUDENT-PILOT",
    "SECURITY-AND-PRIVACY",
    "EVALUATION-PROTOCOL",
    "INFRASTRUCTURE-AND-COST",
    "IMPLEMENTATION-ROADMAP",
    "INDEPENDENT-GEMINI-AUDIT",
    "P01-IMPLEMENTATION-BRIEF",
]
found = sorted(p.name for p in PLAN.glob("[0-9]*.md"))
check(
    found == [f"{i:02d}-{n}.md" for i, n in enumerate(names)],
    "22 planning documents exist",
    len(found),
)
need = [
    "README.md",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "CHANGELOG.md",
    "AGENTS.md",
    ".gitignore",
    ".editorconfig",
    ".github/pull_request_template.md",
    "docs/adr/README.md",
    "docs/phases/P00-ACCEPTANCE.md",
]
report([f for f in need if not (ROOT / f).is_file()], "governance files exist", len(need))
check(len(list((ROOT / "docs/adr").glob("0*.md"))) == 11, "11 decision records")

# ---- Concept graph (document 05)
rows = re.findall(r"^\| ([A-Z]{2}-\d\d) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", doc(5), re.M)
report(repeated([r[0] for r in rows]), "concept IDs are unique", len(rows))
graph = {r[0]: [] if r[2] == "none" else r[2].split(", ") for r in rows}
taught = {r[3]: r[0] for r in rows if r[3] != "-"}
report(
    sorted({q for ps in graph.values() for q in ps if q not in graph}),
    "concept prerequisites exist",
    f"{sum(map(len, graph.values()))} edges",
)
report(cyclic(graph), "concept graph has no cycles", "ordered")
area = {(q[:2], c[:2]) for c in taught.values() for q in graph[c] if q[:2] != c[:2]}
drawn = {(a, b) for a, b, _ in arrows(doc(5))}
report(
    sorted(area ^ drawn), "concept diagram matches the table", f"{len(area)} links between areas"
)

# ---- Curriculum (document 04)
lessons = re.findall(r"^\| (L\d\d) [^|]*\|[^|]*\| ([A-Z]{2}-\d\d) \| (PL-\d\d) \|", doc(4), re.M)
ids = [les[0] for les in lessons]
concept = {les[0]: les[1] for les in lessons}
lab = {les[0]: les[2] for les in lessons}
check(ids == span("L", 1, 40), "40 lessons in order", len(ids))
check(taught == concept and len({*concept.values()}) == 40, "each lesson matches one pilot concept")
where = {c: les for les, c in concept.items()}
report(
    [
        f"{les} needs {q}"
        for les, c in concept.items()
        for q in graph.get(c, [])
        if where.get(q, "L99") >= les
    ],
    "pilot concepts are closed and lessons are in prerequisite order",
    "ordered",
)
tracks = {}
for title, body in re.findall(r"^#### Track (\d: [^\n]+)\n(.*?)(?=^#|\Z)", doc(4), re.S | re.M):
    tracks[title.replace(": ", ". ", 1)] = re.findall(r"^\| (L\d\d) ", body, re.M)
summary = re.findall(r"^\| (\d\. [^|]+) \| \d \| ([^|]+) \| ([^|]+) \|$", doc(4), re.M)
check(
    [(t, expand(ls), sorted(expand(pl))) for t, ls, pl in summary]
    == [(t, ls, sorted({lab[les] for les in ls})) for t, ls in tracks.items()]
    and len(tracks) == 6,
    "track summary matches the lesson tables",
    f"{len(tracks)} tracks",
)

# ---- Laboratories (documents 08 and 09) and exercises (document 12)
cat = re.findall(r"^\| (LC-[A-Z]{2}-\d\d) \| ([^|]+) \|[^|]*\|[^|]*\| ([^|]+) \|$", doc(8), re.M)
check(
    len(cat) == 210 and not repeated([c[0] for c in cat]) and not repeated([c[1] for c in cat]),
    "210 distinct laboratory concepts",
    len(cat),
)
parts = re.split(r"^### (PL-\d\d): .*$", doc(9), flags=re.M)
labs = span("PL-", 1, 30)
check(
    parts[1::2] == labs,
    "30 laboratory specifications, each once and in order",
    repeated(parts[1::2]) or len(parts) // 2,
)
check(
    sorted(c[2] for c in cat if c[2].startswith("PL-")) == labs,
    "catalogue marks the same 30 laboratories",
)
fields = [
    "Goal",
    "Predict",
    "Algorithm",
    "Controls",
    "Outputs",
    "Tolerance",
    "Reference",
    "Edge cases",
]
report(
    [
        f"{k}:{f}"
        for k, v in zip(parts[1::2], parts[2::2], strict=True)
        for f in fields
        if v.count(f"- **{f}:**") != 1
    ],
    "each laboratory has its 8 fields once",
    "complete",
)
check(sorted({*lab.values()}) == labs, "each laboratory serves a lesson")
ex = re.findall(r"^\| (EX-\d\d) \|[^|]+\| (L\d\d) \|", doc(12), re.M)
check(
    [e[0] for e in ex] == span("EX-", 1, 30) and all(e[1] in concept for e in ex),
    "30 coding exercises, each once, map to lessons",
    repeated([e[0] for e in ex]) or len(ex),
)

# ---- Roadmap (document 19)
road = doc(19)
parts = re.split(r"^### (P\d\d): .*$", road, flags=re.M)
check(
    parts[1::2] == span("P", 1, 19),
    "19 phases, each once and in order",
    repeated(parts[1::2]) or len(parts) // 2,
)
phases = dict(zip(parts[1::2], parts[2::2], strict=True))
need = [
    "Dependencies",
    "Objective",
    "Scope",
    "Exclusions",
    "Expected artifacts",
    "Functional acceptance",
    "Numerical acceptance",
    "Security acceptance",
    "Performance acceptance",
    "Documentation",
    "Rollback strategy",
    "Definition of done",
]
report(
    [f"{k}:{f}" for k, v in phases.items() for f in need if v.count(f"- **{f}:**") != 1]
    + [
        k
        for k, v in phases.items()
        if "**Primary agent:**" not in v or "**Independent reviewer:**" not in v
    ],
    "each phase has its required fields once",
    "complete",
)
deps: dict[tuple[str, str], str] = {}  # (from, to) -> kind
odd = []
for p, body in phases.items():
    line = re.search(r"- \*\*Dependencies:\*\* (.*)", body)
    for i, part in enumerate((line.group(1) if line else "").split(";")):
        kind = re.match(r"\s*(full pilot only|optional|may run beside)\b", part)
        if i and not kind and re.search(r"P\d\d", part):
            odd.append(f"{p}: {part.strip()}")
        if i and (not kind or kind.group(1) == "may run beside"):
            continue
        for q in re.findall(r"\bP\d\d\b", part):
            deps[q, p] = kind.group(1) if kind else "required"
report(odd, "every dependency says whether it is required", "ok")
known = {"P00", *phases}
report(sorted({q for q, _ in deps} - known), "phase dependencies exist", f"{len(deps)} links")
every = {p: [q for q, r in deps if r == p] for p in known}
report(cyclic(every), "phase dependencies have no cycles", "ordered")
diagram = arrows(road)
text_side = {(a, b, k) for (a, b), k in deps.items() if a != "P00"}
report(
    sorted(text_side ^ diagram), "roadmap diagram matches the phase text", f"{len(diagram)} arrows"
)
must = {p: [q for q, r in deps if r == p and deps[q, r] == "required"] for p in known}
full = {p: [q for q, r in deps if r == p and deps[q, r] != "optional"] for p in known}

table = re.findall(r"^\| (P\d\d) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", road, re.M)
owned = [(i, p) for p, *cells in table for c in cells for i in expand(c)]
owner = dict(owned)
check(
    sorted(i for i, _ in owned) == sorted([*concept, *labs, *span("EX-", 1, 30)]),
    "every lesson, laboratory and exercise is finished by one phase",
    repeated([i for i, _ in owned]) or len(owned),
)


def after(graph_: Graph, item: str, base: str) -> bool:
    mine, needed = owner.get(item, ""), owner.get(base, "")
    return needed == mine or needed in ancestors(graph_, mine)


report(
    [f"{les} before {lab[les]}" for les in ids if not after(full, les, lab[les])]
    + [f"{e} before {les}" for e, les in ex if not after(full, e, les)],
    "lessons follow their laboratories and exercises follow their lessons",
    "ordered",
)

core = expand(find(r"same nine lessons: (.*?)\.", doc(15)).group(1))
small = re.search(
    r"\*\*Reduced pilot:\*\* Tracks (\d) and (\d) plus (.*?): (\d+) lessons and (\d+) laboratories",
    doc(2),
)
reduced = (
    sorted(
        {les for t, ls in tracks.items() if t[0] in small.groups()[:2] for les in ls}
        | set(expand(small.group(3)))
    )
    if small
    else []
)


def gaps(chosen: Collection[str]) -> list[str]:
    return [
        f"{les}<-{q}"
        for les in chosen
        for q in graph.get(concept.get(les, ""), [])
        if where.get(q) not in chosen
    ]


report(
    gaps(core) + ([] if len(core) == 9 else [f"{len(core)} lessons"]),
    "pilot core has 9 lessons and is closed under prerequisites",
    " ".join(core),
)
check(
    small is not None
    and not gaps(reduced)
    and (len(reduced), len({lab[les] for les in reduced if les in lab}))
    == (int(small.group(4)), int(small.group(5))),
    "reduced pilot is closed under prerequisites and its counts are right",
    gaps(reduced) or len(reduced),
)
report([les for les in core if les not in reduced], "reduced pilot contains the pilot core", "yes")
for label, chosen, g in (
    ("pilot core", core, must),
    ("reduced pilot", reduced, must),
    ("full pilot", ids, full),
):
    for goal in ("P12", "P17", "P18"):
        late = sorted(
            {
                f"{owner.get(les)} ({les})"
                for les in chosen
                if owner.get(les) not in ancestors(g, goal)
            }
        )
        report(
            late,
            f"{label}: every phase that builds it comes before {goal}",
            f"{len(chosen)} lessons",
        )
report(
    [
        p
        for p in ("P03", "P05", "P10", "P11", "P12", "P13", "P16")
        if p not in ancestors(must, "P17")
    ],
    "accessibility, content, alpha and assessment phases come before P17",
    "yes",
)

# ---- References between documents
limit = {"L": 40, "PL-": 30, "EX-": 30, "P": 19}
areas = "|".join(sorted({c[:2] for c in graph}))
# Anything that looks like an identifier, however it is written ...
LIKE_ID = re.compile(
    rf"(?<![\w/-])(?:(?:LC-)?(?:{areas})|PL|EX|QR|FR|ADR|L|P)[-_\u2013]?\d\w*", re.I
)
# ... must have exactly one of these forms. L0, L1 and L2 are mathematics: norms and a probability.
IDENTIFIER = re.compile(
    rf"(?:LC-)?(?:{areas})-\d\d|(?:PL|EX|QR|FR)-\d\d|ADR-\d{{4}}|[LP]\d\d|L[012]"
)
stray, malformed = [], []
for path in [*PLAN.glob("*.md"), *(ROOT / "docs/adr").glob("*.md")]:
    body = path.read_text(encoding="utf-8")
    for p, n in re.findall(r"(?<![\w-])(PL-|EX-|L|P)(\d\d)(?![\w-])", body):
        if int(n) > limit[p] or (int(n) == 0 and p != "P"):
            stray.append(f"{path.name}: {p}{n}")
    malformed += [f"{path.name}: {i}" for i in LIKE_ID.findall(body) if not IDENTIFIER.fullmatch(i)]
report(stray, "identifiers in the text exist", "ok")
report(malformed, "identifiers have the expected format", "ok")


def git(*args: str) -> str:
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True).stdout


files = sorted(
    {f for f in git("ls-files", "-co", "--exclude-standard").splitlines() if (ROOT / f).is_file()}
)
text = {
    f: raw.decode("utf-8", errors="ignore")
    for f in files
    if b"\x00" not in (raw := (ROOT / f).read_bytes())
}
prose = {
    f: re.sub(r"^```.*?^```", "", t, flags=re.S | re.M)
    for f, t in text.items()
    if f.endswith(".md")
}


def anchors(body: str) -> set[str]:
    """GitHub heading anchors: lower case, no punctuation, spaces to hyphens, repeats numbered."""
    out: set[str] = set()
    seen: dict[str, int] = {}
    for h in re.findall(r"^#{1,6} +(.+?) *#*$", body, re.M):
        h = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", h)
        s = re.sub(r"[^\w\- ]", "", h.lower()).replace(" ", "-")
        out.add(f"{s}-{seen[s]}" if s in seen else s)
        seen[s] = seen.get(s, 0) + 1
    return out


broken = []
for f, body in prose.items():
    for link in re.findall(r"\]\(([^)\s]+)\)", body):
        if re.match(r"https?:", link):
            continue
        address, _, anchor = link.partition("#")
        target = (ROOT / f).parent / address if address else ROOT / f
        if not target.exists():
            broken.append(f"{f} -> {link}")
        elif anchor and anchor not in anchors(
            re.sub(r"^```.*?^```", "", target.read_text(encoding="utf-8"), flags=re.S | re.M)
        ):
            broken.append(f"{f} -> {link} (no such heading)")
report(broken, "internal links and headings resolve", f"{len(files)} files")

# ---- Privacy, secrets and scope
# Every email address is refused except GitHub's no-reply addresses and names reserved for examples
# (RFC 2606).
# A documented project contact may be added here, with the owner's approval. There is none now.
CONTACTS: set[str] = set()
EMAIL = re.compile(r"[\w.+%-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}")
ALLOWED = re.compile(
    r"noreply@github\.com$|.+@users\.noreply\.github\.com$"
    r"|.+[@.]example\.(?:com|org|net)$|.+\.(?:example|invalid|test)$",
    re.I,
)
SECRET = re.compile(
    r"AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|sk-[\w-]{20,}"
    r"|AIza[\w-]{35}|xox[abprs]-[\w-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY"
)


def emails(s: str) -> list[re.Match[str]]:
    return [
        m for m in EMAIL.finditer(s) if not ALLOWED.match(m.group(0)) and m.group(0) not in CONTACTS
    ]


report(
    [f"{f} line {t.count(chr(10), 0, m.start()) + 1}" for f, t in text.items() for m in emails(t)],
    "no email addresses outside the allowed list",
    "none",
)  # the address itself is not printed
report([f for f, t in text.items() if SECRET.search(t)], "no known credential patterns", "none")
log = [line.split() for line in git("log", "--format=%h %ae %ce").splitlines()]
report(
    [h for h, *who in log if any(map(emails, who))],
    "commit authors use no-reply addresses",
    f"{len(log)} commits",
)
# Each phase extends this list when its brief adds a folder.
ROOT_FILES = [
    ".gitignore",
    ".editorconfig",
    ".node-version",
    ".python-version",
    "biome.json",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "pyproject.toml",
    "tsconfig.base.json",
    "tsconfig.json",
    "uv.lock",
]
FOLDERS = (
    ".github/",
    "apps/web/",
    "benchmarks/",
    "docs/phases/screenshots/",
    "packages/kernels/",
    "packages/lab-ui/",
    "packages/runtime/",
    "packages/ui/",
    "reference/",
    "scripts/",
)
report(
    [f for f in files if not (f.endswith(".md") or f in ROOT_FILES or f.startswith(FOLDERS))],
    "only files that belong to phase P04 or earlier",
    len(files),
)
# mypy and pytest read only these folders, so Python anywhere else would go unchecked.
report(
    [
        f
        for f in files
        if re.search(r"\.(?:py\w?|ipynb)$", f, re.I)
        and not f.startswith(("reference/", "scripts/"))
    ],
    "Python only where it is type-checked",
    "reference/ and scripts/",
)

print(f"\n{len(errors)} failed")
sys.exit(bool(errors))
