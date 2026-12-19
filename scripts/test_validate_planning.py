"""Proves that scripts/validate_planning.py rejects bad planning documents.

Each case copies the repository to a temporary folder, makes one deliberate error, runs the
validator and requires that the named check is the one that fails. An unchanged copy must pass.

    uv run --locked python scripts/test_validate_planning.py

With --validator FILE it runs any other validator, and check names are not compared.
"""

import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Callable
from pathlib import Path

type Change = Callable[[str], str]

ROOT = Path(__file__).resolve().parent.parent
other = (
    Path(sys.argv[sys.argv.index("--validator") + 1]).resolve()
    if "--validator" in sys.argv
    else None
)
D = "docs/planning/"
CUR, KG, LAB, ARENA, ROAD = (
    D + n
    for n in (
        "04-CURRICULUM.md",
        "05-KNOWLEDGE-GRAPH.md",
        "09-PILOT-LAB-SPECIFICATIONS.md",
        "12-CODING-SANDBOX.md",
        "19-IMPLEMENTATION-ROADMAP.md",
    )
)
ADR_4 = "docs/adr/0004-deterministic-experiments.md"


def swap(old: str, new: str) -> Change:
    def change(t: str) -> str:
        assert old in t, f"fixture text not found: {old[:60]}"
        return t.replace(old, new, 1)

    return change


def again(pattern: str) -> Change:
    """Repeat the first text that matches."""

    def change(t: str) -> str:
        m = re.search(pattern, t, re.S | re.M)
        assert m, f"fixture text not found: {pattern}"
        return t[: m.end()] + m.group(0) + t[m.end() :]

    return change


def drop(pattern: str) -> Change:
    def change(t: str) -> str:
        out, n = re.subn(pattern, "", t, count=1, flags=re.S | re.M)
        assert n, f"fixture text not found: {pattern}"
        return out

    return change


def both(*changes: Change) -> Change:
    def change(t: str) -> str:
        for c in changes:
            t = c(t)
        return t

    return change


def add(s: str) -> Change:
    return lambda t: t + "\n" + s + "\n"


def depend(phase: str, old: str, new: str) -> Change:
    """Change a phase's Dependencies line."""
    return lambda t: re.sub(
        rf"(### {phase}: .*?\*\*Dependencies:\*\* ){old}", rf"\g<1>{new}", t, count=1, flags=re.S
    )


NO_P07 = both(
    depend("P12", "P05, P07, P09", "P05, P09"),
    depend("P17", "P07, P10", "P10"),
    swap("P05 & P07 & P09 --> P12", "P05 & P09 --> P12"),
    swap("P07 & P10 & P11 & P12", "P10 & P11 & P12"),
)
# P03, P05 and P10 reach P17 by several paths. Each fixture cuts all of them, in the text and in
# the diagram, so that no other check can report the error first.
NO_P03 = both(depend("P04", "P02, P03", "P02"), swap("P02 & P03 --> P04", "P02 --> P04"))
NO_P05 = both(
    depend("P06", "P05", "P04"),
    depend("P12", "P05, P07", "P07"),
    swap("--> P04 --> P05 --> P06 -->", "--> P04 --> P06 -->"),
    swap("  P05 & P07 & P09 --> P12\n", "  P04 --> P05\n  P07 & P09 --> P12\n"),
)
NO_P10 = both(
    depend("P11", "P10", "P06, P09"),
    depend("P17", "P07, P10", "P07"),
    swap("P06 & P09 --> P10 --> P11 -->", "P06 & P09 --> P10 & P11\n  P11 -->"),
    swap("P07 & P10 & P11", "P07 & P11"),
)
BEFORE_P17 = "accessibility, content, alpha and assessment phases come before P17"
FORMAT = "identifiers have the expected format"
at = "@"  # keeps this file free of the patterns it plants
CASES: list[tuple[str, str, Change, str]] = [  # name, file, change, check that must fail
    # The eight errors that the P00 validator missed (audit finding F-04)
    (
        "F-04.1 duplicate laboratory specification",
        LAB,
        again(r"^### PL-04: .*?(?=^### PL-05)"),
        "30 laboratory specifications, each once and in order",
    ),
    (
        "F-04.2 duplicate exercise",
        ARENA,
        again(r"^\| EX-01 \|[^\n]*\n"),
        "30 coding exercises, each once, map to lessons",
    ),
    (
        "F-04.3 duplicate phase",
        ROAD,
        again(r"^### P04: .*?(?=^### P05)"),
        "19 phases, each once and in order",
    ),
    (
        "F-04.4 wrong track summary",
        CUR,
        swap("| L01 to L08 | PL-01 to PL-06 |", "| L01 to L18 | PL-01 to PL-16 |"),
        "track summary matches the lesson tables",
    ),
    (
        "F-04.5 link to a missing heading",
        "README.md",
        add("[x](docs/planning/00-PRODUCT-VISION.md#no-such-heading)"),
        "internal links and headings resolve",
    ),
    (
        "F-04.6 dependency on a missing phase",
        ROAD,
        depend("P05", "P04", "P04, P99"),
        "phase dependencies exist",
    ),
    (
        "F-04.7 circular phase dependency",
        ROAD,
        depend("P02", "P01", "P01, P04"),
        "phase dependencies have no cycles",
    ),
    (
        "F-04.8 institutional email address",
        D + "15-STUDENT-PILOT.md",
        add("Contact student" + at + "university.edu.bd"),
        "no email addresses outside the allowed list",
    ),
    # The six errors that it already caught
    (
        "missing prerequisite",
        KG,
        swap(
            "| MA-03 | Eigenvalues and eigenvectors | MA-02 |",
            "| MA-03 | Eigenvalues and eigenvectors | MA-99 |",
        ),
        "concept prerequisites exist",
    ),
    (
        "circular prerequisite",
        KG,
        swap(
            "| MA-01 | Vectors, norms, dot products | none |",
            "| MA-01 | Vectors, norms, dot products | MA-03 |",
        ),
        "concept graph has no cycles",
    ),
    ("duplicate concept", KG, again(r"^\| MA-01 \|[^\n]*\n"), "concept IDs are unique"),
    (
        "missing laboratory",
        LAB,
        drop(r"^### PL-30: .*?(?=^## )"),
        "30 laboratory specifications, each once and in order",
    ),
    (
        "exercise for a missing lesson",
        ARENA,
        lambda t: re.sub(r"(\| EX-01 \|[^|]+\|) L01", r"\1 L99", t),
        "30 coding exercises, each once, map to lessons",
    ),
    (
        "link to a missing file",
        "README.md",
        add("[x](docs/planning/99-MISSING.md)"),
        "internal links and headings resolve",
    ),
    # Pilot readiness (audit finding F-01) and errors added in P00-C01
    (
        "F-01 P07 removed from P12 and P17, text and diagram",
        ROAD,
        NO_P07,
        "pilot core: every phase that builds it comes before P17",
    ),
    (
        "diagram and phase text differ",
        ROAD,
        depend("P17", "P07, P10", "P10"),
        "roadmap diagram matches the phase text",
    ),
    (
        "P08 made optional for the full pilot",
        ROAD,
        both(
            *[
                lambda t: t.replace("full pilot only: P08", "optional: P08"),
                lambda t: t.replace("P08 ==>|full pilot only|", "P08 -.->|optional|"),
            ]
        ),
        "full pilot: every phase that builds it comes before P17",
    ),
    (
        "unlabelled dependency",
        ROAD,
        depend("P15", "P07, P08", "P07; after P08"),
        "every dependency says whether it is required",
    ),
    (
        "lesson owned by two phases",
        ROAD,
        swap("| P04 | L05 |", "| P04 | L05, L06 |"),
        "every lesson, laboratory and exercise is finished by one phase",
    ),
    (
        "exercise before its lesson",
        ROAD,
        both(
            swap("EX-01 to EX-13 |", "EX-01 to EX-14 |"),
            swap("| EX-14 to EX-30 |", "| EX-15 to EX-30 |"),
        ),
        "lessons follow their laboratories and exercises follow their lessons",
    ),
    (
        "pilot core not closed",
        D + "15-STUDENT-PILOT.md",
        swap(
            "L01, L04, L05, L06, L07, L20, L21, L23 and L27.",
            "L02, L04, L05, L06, L07, L20, L21, L23 and L27.",
        ),
        "pilot core has 9 lessons and is closed under prerequisites",
    ),
    (
        "reduced pilot without scaling lessons",
        D + "02-PRODUCT-REQUIREMENTS.md",
        swap("plus L09, L10 and L14: 20 lessons", "plus L09 and L10: 19 lessons"),
        "reduced pilot is closed under prerequisites and its counts are right",
    ),
    (
        "concept diagram differs from the table",
        KG,
        swap("  LM --> RG\n", "  LM --> RG\n  TR --> LM\n"),
        "concept diagram matches the table",
    ),
    (
        "lesson before its prerequisite",
        KG,
        swap(
            "| ML-01 | Generalization and data splits | none | L20 |",
            "| ML-01 | Generalization and data splits | DL-01 | L20 |",
        ),
        "pilot concepts are closed and lessons are in prerequisite order",
    ),
    ("identifier that does not exist", CUR, add("See PL-31."), "identifiers in the text exist"),
    (
        "credential pattern",
        "README.md",
        add("gh" + "p_" + "A1b2" * 9),
        "no known credential patterns",
    ),
    (
        "code of a later phase",
        "services/api/main.py",
        lambda t: "app = None\n",
        "only files that belong to phase P04 or earlier",
    ),
    (
        "Python outside the checked folders",
        "apps/web/bad.py",
        lambda t: "import os\n",
        "Python only where it is type-checked",
    ),
    # Refinements from the final P00 audit (P00-R02), added in P01
    ("P03 no longer comes before P17", ROAD, NO_P03, BEFORE_P17),
    ("P05 no longer comes before P17", ROAD, NO_P05, BEFORE_P17),
    ("P10 no longer comes before P17", ROAD, NO_P10, BEFORE_P17),
    ("three digits in a laboratory ID", CUR, add("See PL-004."), FORMAT),
    ("three digits in a lesson ID", D + "15-STUDENT-PILOT.md", add("See L005."), FORMAT),
    ("three digits in a phase ID, in an ADR", ADR_4, add("See P017."), FORMAT),
    ("one digit in an exercise ID", ARENA, add("See EX-1."), FORMAT),
    ("missing hyphen in a laboratory ID", LAB, add("See PL04."), FORMAT),
    ("lower case laboratory ID", LAB, add("See pl-04."), FORMAT),
    ("letter after a catalogue ID", D + "08-LABORATORY-CATALOGUE.md", add("LC-MA-01b"), FORMAT),
    ("three digits in a decision ID, in an ADR", ADR_4, add("See ADR-004."), FORMAT),
    (
        "missing laboratory named in an ADR",
        ADR_4,
        add("See PL-31."),
        "identifiers in the text exist",
    ),
]


def run(name: str, file: str = "", change: Change = str) -> tuple[int, list[str], str, str]:
    with tempfile.TemporaryDirectory() as folder:
        tmp = Path(folder)
        listed = subprocess.run(
            ["git", "-C", str(ROOT), "ls-files", "-co", "--exclude-standard"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        for f in listed.splitlines():
            if (ROOT / f).is_file():
                (tmp / f).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(ROOT / f, tmp / f)
        if file:
            target = tmp / file
            target.parent.mkdir(parents=True, exist_ok=True)
            before = target.read_text(encoding="utf-8") if target.exists() else ""
            after = change(before)
            assert after != before, f"{name}: the fixture changed nothing"
            target.write_text(after, encoding="utf-8")
        subprocess.run(["git", "init", "-q", str(tmp)], check=True)
        subprocess.run(["git", "-C", str(tmp), "add", "-A"], check=True)
        r = subprocess.run(
            [
                sys.executable,
                str(other or tmp / "scripts/validate_planning.py"),
                *([] if other else [str(tmp)]),
            ],
            cwd=tmp,
            capture_output=True,
            text=True,
        )
        return (
            r.returncode,
            re.findall(r"^FAIL  (.*?)(?:: .*)?$", r.stdout, re.M),
            r.stdout,
            r.stderr,
        )


if __name__ == "__main__":
    bad = 0
    code, _, out, err = run("unchanged copy")
    if not other:
        bad += code != 0
    print("accepted  unchanged copy" if code == 0 else f"REJECTED  unchanged copy\n{out}{err}")
    for name, file, change, label in CASES:
        code, failed, out, err = run(name, file, change)
        ok = code != 0 and (bool(other) or f"FAIL  {label}" in out)
        bad += not ok
        print(
            f"{'rejected' if ok else 'MISSED  '}  {name}"
            + (
                ""
                if other
                else f"  [{label}]"
                if ok
                else f"  expected [{label}], got {failed} {err[-300:]}"
            )
        )
    print(f"\n{len(CASES)} deliberate errors, {bad} problems")
    sys.exit(bool(bad))
