"""Writes the files in reference/fixtures that the TypeScript tests read.

    uv run --locked python reference/generate_fixtures.py

Everything is precomputed by the code in tf_reference. A test fails if a file is out of date.
"""

import json
import sys
from fractions import Fraction
from pathlib import Path
from random import Random

from tf_reference import gradient_descent as gd
from tf_reference.rng import streams

FOLDER = Path(__file__).parent / "fixtures"
SEED = 20261215
NOTE = "precomputed by: uv run --locked python reference/generate_fixtures.py"

# name, surface, x0, y0, lr, steps, expected behaviour, kind of point that the run ends near.
# The expectations are written by hand from theory. They are not read from either program.
CASES = [
    ("reference of document 09", "quadratic", 5, 1, 0.07, 20, "oscillates-converges", "minimum"),
    ("oscillates and settles", "quadratic", 5, 1, 0.07, 100, "oscillates-converges", "minimum"),
    ("smooth", "quadratic", 5, 1, 0.03, 200, "converges", "minimum"),
    ("just below 2/L", "quadratic", 0, 1, 0.0799, 500, "undecided", None),
    ("exactly 2/L", "quadratic", 0, 1, 0.08, 500, "undecided", None),
    ("just above 2/L", "quadratic", 0, 1, 0.0801, 500, "diverges", None),
    ("far above 2/L", "quadratic", 5, 1, 0.1, 500, "diverges", None),
    ("starts at the minimum", "quadratic", 0, 0, 0.07, 50, "stationary", "minimum"),
    ("smallest step", "quadratic", 10, 10, 0.001, 500, "converges", "minimum"),
    ("valley, settles", "valley", -0.5, 0.5, 0.03, 500, "converges", "minimum"),
    ("valley, starts at the minimum", "valley", 1, 1, 0.03, 50, "stationary", "minimum"),
    ("valley, overflows", "valley", 10, -10, 0.1, 500, "diverges", None),
    ("saddle, starts exactly on it", "saddle", 0, 0, 0.1, 50, "stationary", "saddle"),
    ("saddle, slides into it", "saddle", 1, 0, 0.1, 200, "converges", "saddle"),
    ("saddle, leaves it", "saddle", 1, 0.001, 0.1, 200, "diverges", None),
    ("two minima, right", "two-minima", 2, 1, 0.1, 300, "converges", "minimum"),
    ("two minima, left", "two-minima", -2, 1, 0.1, 300, "converges", "minimum"),
    ("two minima, starts on the saddle", "two-minima", 0, 0, 0.1, 50, "stationary", "saddle"),
    ("two minima, ridge leads to saddle", "two-minima", 0, 2, 0.1, 300, "converges", "saddle"),
    ("two minima, overflows", "two-minima", 10, 1, 0.1, 500, "diverges", None),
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


def text(data: dict[str, object]) -> str:
    """JSON with one row or object on a line, so that a change can be read in a diff."""
    return json.dumps(data).replace("], [", "],\n[").replace("}, ", "},\n") + "\n"


def files() -> dict[str, str]:
    return {
        "pl-04.json": text(gradient_descent()),
        "rng-streams.json": text(rng_streams()),
    }


if __name__ == "__main__":
    for name, content in files().items():
        (FOLDER / name).write_text(content, encoding="utf-8")
    sys.exit(0)
