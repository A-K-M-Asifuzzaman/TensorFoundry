"""Recomputes and verifies every precomputed numerical example in the L05 lesson.

Compares the printed values in ``apps/web/src/content/gradient-descent-lesson.ts``
(English and Bangla) against the accepted 60-digit Decimal Python reference
``reference.tf_reference.gradient_descent`` (closes A1, A2, A6).

Usage:
    uv run --locked python scripts/verify_lesson_examples.py
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "reference"))

from tf_reference.gradient_descent import run  # noqa: E402

LESSON_TS = ROOT / "apps/web/src/content/gradient-descent-lesson.ts"
BN_DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


def main() -> int:
    text = LESSON_TS.read_text(encoding="utf-8")
    problems: list[str] = []

    def check(cond: bool, msg: str) -> None:
        if not cond:
            problems.append(msg)

    # 1. Recompute Exercise 2 log from 60-digit PL-04 reference (quadratic, (5, 1), lr = 0.09)
    rows = run("quadratic", (5.0, 1.0), 0.09, 4)
    expected: list[tuple[int, str, str]] = []
    for step, row in enumerate(rows):
        y_val = float(row[1])
        loss_val = float(row[2])
        sign = "\u2212" if y_val < 0 else "+"
        y_str = f"{y_val:.4f}" if step == 0 else f"{sign}{abs(y_val):.4f}"
        expected.append((step, y_str, f"{loss_val:.4f}"))

    found_raw = re.findall(
        r'\{\s*step:\s*(\d+),\s*y:\s*"([^"]+)",\s*loss:\s*"([^"]+)"\s*\}',
        text,
    )
    found = [(int(s), y, loss) for s, y, loss in found_raw]
    check(
        found == expected,
        f"PRECOMPUTED_EXERCISE2_LOG mismatch:\n  expected={expected}\n  found   ={found}",
    )

    en_losses = " → ".join(loss for _, _, loss in expected)
    bn_losses = en_losses.translate(BN_DIGITS)
    check(en_losses in text, f"English precomputed fallback missing exact losses: {en_losses}")
    check(bn_losses in text, f"Bangla precomputed fallback missing exact losses: {bn_losses}")

    check('provenance: "precomputed"' in text, "Exercise 2 table missing precomputed provenance")
    check(
        "scripts/verify_lesson_examples.py" in text,
        "Exercise 2 provenance must cite scripts/verify_lesson_examples.py",
    )

    # 2. Verify no default-experiment spoilers exist in lesson copy (A2)
    for raw_spoiler in ("1.171194", "0.003171"):
        for spoiler in (raw_spoiler, raw_spoiler.translate(BN_DIGITS)):
            check(spoiler not in text, f"Default-run spoiler found in lesson copy: {spoiler}")

    # 3. Verify bounded two-minima basin claim and counterexample (A6)
    xs = (-1.5, -1.0, -0.5, -0.2, -0.05, 0.05, 0.2, 0.5, 1.0, 1.5)
    ys = (-1.5, 0.0, 1.0, 1.5)
    lrs = (0.02, 0.05, 0.08, 0.1)
    for x0 in xs:
        for y0 in ys:
            for lr in lrs:
                tm_rows = run("two-minima", (x0, y0), lr, 200)
                x_end = float(tm_rows[-1][0])
                check(
                    (x0 > 0 and x_end > 0) or (x0 < 0 and x_end < 0),
                    f"Two-minima basin failed for ({x0}, {y0}), lr={lr}: ended at x={x_end}",
                )

    c_rows = run("two-minima", (3.5, 1.0), 0.1, 100)
    check(
        float(c_rows[-1][0]) < -0.9,
        f"Two-minima counterexample (3.5, 1, 0.1) did not cross to -1: x={c_rows[-1][0]}",
    )

    if problems:
        for p in problems:
            print(f"FAIL  {p}")
        return 1

    print(
        f"PASS  L05 lesson examples verified against 60-digit PL-04 reference "
        f"({len(expected)} precomputed log rows, 0 spoilers, "
        f"{len(xs) * len(ys) * len(lrs)} two-minima basin cases + counterexample)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
