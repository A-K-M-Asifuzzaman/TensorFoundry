"""Writes the files in reference/fixtures that the TypeScript tests read.

    uv run --locked python reference/generate_fixtures.py

Everything is precomputed by the code in tf_reference. A test fails if a file is out of date.
"""

import json
import sys
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
from random import Random

from tf_reference import gradient_descent as gd
from tf_reference import statements
from tf_reference.rng import streams

FOLDER = Path(__file__).parent / "fixtures"
SEED = 20261215
NOTE = "precomputed by: uv run --locked python reference/generate_fixtures.py"

# name, surface, x0, y0, lr, steps, expected behaviour, kind of point within 0.1 of the last point.
# The expectations are written by hand from theory. They are not read from either program, and
# tests/test_gradient_descent.py checks each one against the exact run and what follows it.
CASES = [
    ("reference of document 09", "quadratic", 5, 1, 0.07, 20, "oscillates-shrinks", None),
    ("the same, longer", "quadratic", 5, 1, 0.07, 100, "oscillates-shrinks", "minimum"),
    ("smooth", "quadratic", 5, 1, 0.03, 200, "shrinks", "minimum"),
    ("just below 2/L", "quadratic", 0, 1, 0.0799, 500, "undecided", None),
    ("exactly 2/L", "quadratic", 0, 1, 0.08, 500, "cycles", None),
    ("exactly 2/L, hidden by a larger x", "quadratic", 10, 0.02, 0.08, 40, "cycles", None),
    ("exactly 2/L, but nothing in y", "quadratic", 10, 0, 0.08, 60, "shrinks", "minimum"),
    ("just above 2/L", "quadratic", 0, 1, 0.0801, 500, "grows", None),
    ("above 2/L, hidden by a larger x", "quadratic", 10, 0.002, 0.081, 40, "undecided", None),
    ("far above 2/L", "quadratic", 5, 1, 0.1, 500, "grows", None),
    ("starts at the minimum", "quadratic", 0, 0, 0.07, 50, "stationary", "minimum"),
    ("smallest step, still far away", "quadratic", 10, 10, 0.001, 500, "shrinks", None),
    ("valley, below 2/L", "valley", -0.5, 0.5, 0.03, 500, "shrinks", "minimum"),
    ("valley, starts at the minimum", "valley", 1, 1, 0.03, 50, "stationary", "minimum"),
    ("valley, just below 2/L", "valley", 1.05, 1.05, 0.039, 150, "oscillates-shrinks", "minimum"),
    ("valley, above 2/L, early", "valley", 1.05, 1.05, 0.041, 100, "undecided", "minimum"),
    ("valley, above 2/L, later", "valley", 1.05, 1.05, 0.041, 150, "undecided", "minimum"),
    ("valley, overflows", "valley", 10, -10, 0.1, 500, "grows", None),
    ("saddle, starts exactly on it", "saddle", 0, 0, 0.1, 50, "stationary", "saddle"),
    ("saddle, slides into it", "saddle", 1, 0, 0.1, 200, "shrinks", "saddle"),
    ("saddle, leaves it", "saddle", 1, 0.001, 0.1, 200, "grows", None),
    ("saddle, before it leaves", "saddle", 5, 0.001, 0.07, 50, "undecided", None),
    ("two minima, right", "two-minima", 2, 1, 0.1, 300, "shrinks", "minimum"),
    ("two minima, left", "two-minima", -2, 1, 0.1, 300, "shrinks", "minimum"),
    ("two minima, starts on the saddle", "two-minima", 0, 0, 0.1, 50, "stationary", "saddle"),
    ("two minima, ridge leads to saddle", "two-minima", 0, 2, 0.1, 300, "shrinks", "saddle"),
    ("two minima, before it leaves", "two-minima", 0.001, 5, 0.1, 45, "undecided", "saddle"),
    ("two minima, after it left", "two-minima", 0.001, 5, 0.1, 300, "shrinks", "minimum"),
    ("two minima, overflows", "two-minima", 10, 1, 0.1, 500, "grows", None),
]


def shown(step: int, last: int) -> bool:
    return step <= 20 or step % 50 == 0 or step == last


def gradient_descent() -> dict[str, object]:
    cases = []
    for name, surface, x0, y0, lr, steps, behaviour, near in CASES:
        rows = gd.run(surface, (x0, y0), lr, steps)
        last = len(rows) - 1
        cases.append(
            {
                "name": name,
                "config": {"surface": surface, "x0": x0, "y0": y0, "lr": lr, "steps": steps},
                "lastStep": last,
                "overflows": last < steps,
                "behaviour": behaviour,
                "near": near,
                # [step, x, y, loss, gx, gy], each rounded once to the nearest float64
                "rows": [[i, *map(float, row)] for i, row in enumerate(rows) if shown(i, last)],
            }
        )
    random = Random(SEED)  # noqa: S311 - test points
    gradients = []
    for surface, f in gd.SURFACES.items():
        for _ in range(20):
            x, y = random.uniform(-3, 3), random.uniform(-3, 3)
            exact = (gd.value(g, Fraction(x), Fraction(y)) for g in slopes(f))
            gradients.append([surface, x, y, *map(float, exact)])
    closed = []
    for _ in range(200):
        x, y, lr = random.uniform(-10, 10), random.uniform(-10, 10), random.uniform(0.001, 0.1)
        step = random.randint(1, 500)
        end = gd.closed_form("quadratic", (x, y), lr, step)
        closed.append([x, y, lr, step, *map(float, end)])
    return {
        "label": NOTE,
        "seed": SEED,
        "cases": cases,
        "gradients": gradients,
        "closedForm": closed,
    }


def slopes(f: gd.Polynomial) -> tuple[gd.Polynomial, gd.Polynomial]:
    return gd.derivative(f, 0), gd.derivative(f, 1)


def rng_streams() -> dict[str, object]:
    seeds: dict[str, object] = {}
    for seed in (0, 1, 42, 123456789, 4294967295):
        entry = {}
        for name, rng in streams(seed).items():
            start, first = rng.state, [rng.u32() for _ in range(4)]
            for _ in range(996):
                rng.u32()
            entry[name] = {"start": start, "first": first, "after1000": rng.state}
        seeds[str(seed)] = entry
    return {"label": NOTE, "seeds": seeds}


# Starts and rates where an answer changes, for each surface.
STARTS = {
    "quadratic": ["5 1", "0 1", "5 0", "0 0", "-3 -2", "10 0.001"],
    "valley": ["1 1", "-1 1", "1.05 1.05", "-0.5 0.5", "0 0", "2 4", "0.9 0.9", "3 -3"],
    "saddle": ["1 0", "0 0", "0 1", "1 0.001", "-4 -0.5"],
    "two-minima": ["0 0", "1 0", "-1 0", "1 3", "0 2", "0.05 0", "9 1", "-9 0", "6 2", "0.001 5"],
}
# Runs that have shown a wrong sentence, or sit on a threshold of one. Written by hand, each with
# the reason it is here; the truth of every sentence for them comes from statements.py as for all.
WITNESSES = [
    ("valley", "1", "0", "0.1", 2),  # R04-01: below, onto the floor, above
    ("valley", "1", "-0.5", "0.05", 2),  # R04-01: the same through the floor
    ("valley", "0.5", "-0.8", "0.1", 2),  # R04-01: the same through the floor
    ("valley", "-1", "0.1", "0.1", 2),  # lands on the floor and stays there
    ("valley", "-1", "1", "0.1", 2),  # starts on the floor and leaves it
    ("valley", "-0.5", "-0.6", "0.1", 2),  # touches the floor and returns below
    ("valley", "-1", "1.1", "0.1", 2),  # touches the floor and returns above
    ("valley", "-1", "1.1", "0.1", 3),  # touches, returns, then crosses
    ("quadratic", "0", "1", "0.02", 4),  # R04-02: last step 12.5 % of the first, next 6.25 %
    ("quadratic", "0", "1", "0.02", 5),  # last step 6.25 % of the first
    ("quadratic", "0", "1", "0.036", 2),  # last step exactly 10 % of the first
    ("quadratic", "0", "1", "0.0359", 2),  # just above 10 %
    ("quadratic", "0", "1", "0.0361", 2),  # just below 10 %
    ("valley", "-1", "0", "0.085", 4),  # R04-02: last step 44 % of the first, next gradient 127 %
    ("two-minima", "5", "1", "0.1", 2),  # R04-02: grows, but the run ends on schedule
    ("quadratic", "0", "0", "0.02", 1),  # R04-06: one step where nothing moves
    ("quadratic", "5", "1", "0.08", 30),  # the zigzag of y keeps its size
]
RATES = ["0.001", "0.0125", "0.025", "0.03", "0.0394", "0.04", "0.041", "0.055", "0.07", "0.08"]
RATES += ["0.081", "0.1"]
RANDOM_RUNS = 100  # for each surface


def sentences() -> dict[str, object]:
    """Which sentences are true for a run. Read by the tests of the explanations on the website."""
    random = Random(SEED)  # noqa: S311 - test configurations
    rows, unsure = [], 0
    for surface, starts in STARTS.items():
        settings: list[tuple[str, str, str, int]] = [
            (x, y, lr, n) for x, y in map(str.split, starts) for lr in RATES for n in (5, 60)
        ]
        settings += [(x, y, lr, n) for name, x, y, lr, n in WITNESSES if name == surface]
        for _ in range(RANDOM_RUNS):
            reach = random.choice([2, 10])
            x, y = (f"{random.uniform(-reach, reach):.2f}" for _ in range(2))
            steps = random.choice([2, 5, 20, 100, 500])
            settings.append((x, y, f"{random.uniform(0.001, 0.1):.4f}", steps))
        for x, y, lr, steps in settings:
            start = (surface, Decimal(x), Decimal(y), Decimal(lr), steps)
            if surface == "valley" and statements.rounding_decides(*start):
                unsure += 1
                continue
            answers = [statements.explanations(*start), statements.predictions(*start)]
            true = [" ".join(k for k, holds in a.items() if holds) for a in answers]
            rows.append([surface, float(x), float(y), float(lr), steps, *true])
    return {
        "label": NOTE,
        "seed": SEED,
        "columns": ["surface", "x0", "y0", "lr", "steps", "explanations", "predictions"],
        "leftOutBecauseChaotic": unsure,
        "rows": rows,
    }


def text(data: dict[str, object]) -> str:
    """JSON with one row or object on a line, so that a change can be read in a diff."""
    return json.dumps(data).replace("], [", "],\n[").replace("}, ", "},\n") + "\n"


def files() -> dict[str, str]:
    return {
        "pl-04.json": text(gradient_descent()),
        "pl-04-sentences.json": text(sentences()),
        "rng-streams.json": text(rng_streams()),
    }


if __name__ == "__main__":
    for name, content in files().items():
        (FOLDER / name).write_text(content, encoding="utf-8")
    sys.exit(0)
