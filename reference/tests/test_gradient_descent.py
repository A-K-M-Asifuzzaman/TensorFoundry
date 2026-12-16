from decimal import Decimal
from fractions import Fraction
from itertools import pairwise
from pathlib import Path
from random import Random

import pytest

import generate_fixtures
from tf_reference import gradient_descent as gd

DOC_09 = next((Path(__file__).parents[2] / "docs/planning").glob("09-*.md")).read_text("utf-8")


def test_value_published_in_document_09() -> None:
    x, y = gd.closed_form("quadratic", (5, 1), 0.07, 20)
    assert f"20 steps: x={float(x):.6f}, y={float(y):.6f}" in DOC_09
    assert (f"{float(x):.6f}", f"{float(y):.6f}") == ("1.171194", "0.003171")


@pytest.mark.parametrize("surface", gd.SEPARATE)
@pytest.mark.parametrize("lr", [0.001, 0.07, 0.08, 0.1])
def test_run_equals_closed_form(surface: str, lr: float) -> None:
    for step, row in enumerate(gd.run(surface, (5, -1), lr, 100)):
        for got, want in zip(row[:2], gd.closed_form(surface, (5, -1), lr, step), strict=True):
            assert abs(Fraction(got) - want) <= abs(want) / 10**50


@pytest.mark.parametrize("surface", gd.SURFACES)
def test_gradient_equals_central_difference(surface: str) -> None:
    """In exact fractions, the error of a central difference is h^2 f''' / 6 and nothing else."""
    f, h = gd.SURFACES[surface], Fraction(1, 10**8)
    random = Random(1)  # noqa: S311 - test points
    for _ in range(20):
        x, y = (Fraction(random.uniform(-3, 3)) for _ in range(2))
        gx = (gd.value(f, x + h, y) - gd.value(f, x - h, y)) / (2 * h)
        gy = (gd.value(f, x, y + h) - gd.value(f, x, y - h)) / (2 * h)
        assert abs(gx - gd.value(gd.derivative(f, 0), x, y)) < Fraction(1, 10**12)
        assert abs(gy - gd.value(gd.derivative(f, 1), x, y)) < Fraction(1, 10**12)


@pytest.mark.parametrize(
    "surface, x, y, kind",
    [
        ("quadratic", 0, 0, "minimum"),
        ("valley", 1, 1, "minimum"),
        ("saddle", 0, 0, "saddle"),
        ("two-minima", 0, 0, "saddle"),
        ("two-minima", 1, 0, "minimum"),
        ("two-minima", -1, 0, "minimum"),
    ],
)
def test_stationary_points(surface: str, x: int, y: int, kind: str) -> None:
    f = gd.SURFACES[surface]
    assert [gd.value(gd.derivative(f, i), Fraction(x), Fraction(y)) for i in (0, 1)] == [0, 0]
    assert gd.curvature(surface, Fraction(x), Fraction(y)) == kind


def size(row: list[Decimal]) -> Decimal:
    return (row[3] ** 2 + row[4] ** 2).sqrt()


def flips(rows: list[list[Decimal]], keep: bool) -> int:
    """Most sign changes in a row of one coordinate of the gradient, perhaps of equal size."""
    most = 0
    for axis in (3, 4):
        count = 0
        for (*_, a), (*_, b) in pairwise([row[: axis + 1] for row in rows]):
            equal = abs(abs(a) - abs(b)) <= abs(a) * Decimal("1e-6")
            count = count + 1 if a * b < 0 and (equal or not keep) else 0
            most = max(most, count)
    return most


@pytest.mark.parametrize("case", generate_fixtures.CASES, ids=lambda case: case[0])
def test_expected_behaviour_is_true(
    case: tuple[str, str, float, float, float, int, str, str],
) -> None:
    """Each word is checked by its meaning, on a run with 60 digits that goes on for 400 steps.

    The kernel decides from the curvature. Here nothing is derived: a run that is said to shrink
    must really go on shrinking, and one that is said to hide something must show it later.
    """
    _, surface, x0, y0, lr, steps, behaviour, near = case
    longer = gd.run(surface, (x0, y0), lr, steps + 400)
    rows, later = longer[: steps + 1], longer[steps + 1 :]
    first, last = size(rows[0]), size(rows[-1])
    small = last <= first / 10
    goes_on = max(map(size, later), default=last) <= last
    swings = flips(rows, keep=False) >= 3
    if behaviour == "stationary":
        assert first == 0
    elif behaviour == "shrinks":
        assert small and goes_on and not swings
    elif behaviour == "oscillates-shrinks":
        assert small and goes_on and swings
    elif behaviour == "cycles":
        assert flips(rows[-11:], keep=True) == 10
    elif behaviour == "grows":
        assert len(rows) <= steps or (
            last > first and (rows[-1][2] > rows[0][2] or surface == "saddle")
        )
    else:
        assert behaviour == "undecided"
        assert last < first and not (small and goes_on) and flips(rows[-11:], keep=True) < 10
    close = [
        gd.curvature(surface, Fraction(a), Fraction(b))
        for a, b in ((0, 0), (1, 1), (1, 0), (-1, 0))
        if gd.value(gd.derivative(gd.SURFACES[surface], 0), Fraction(a), Fraction(b)) == 0
        and gd.value(gd.derivative(gd.SURFACES[surface], 1), Fraction(a), Fraction(b)) == 0
        and (rows[-1][0] - a) ** 2 + (rows[-1][1] - b) ** 2 <= Decimal("0.01")
    ]
    assert close == ([near] if near else [])


def test_fixtures_are_current() -> None:
    for name, text in generate_fixtures.files().items():
        assert (generate_fixtures.FOLDER / name).read_text("utf-8") == text, f"{name} is old"


def test_narrow_valley_500_steps_near_stability_limit() -> None:
    """Roadmap P04 condition: narrow valley from (1.05, 1.05), lr=0.039 over 500 steps.

    Compares the IEEE-754 float64 loop (matching packages/kernels/src/gradient-descent.ts bit for
    bit) against the 60-digit Decimal reference with a bound derived for 500 oscillatory steps near
    the stability boundary 2/L ≈ 0.0394 (general fixture tolerances remain unchanged).
    """
    x, y, lr = 1.05, 1.05, 0.039
    for _ in range(500):
        a = 1.0 - x
        b = y - x * x
        gx = -a - 20.0 * x * b
        gy = 10.0 * b
        x = x - lr * gx
        y = y - lr * gy
    a = 1.0 - x
    b = y - x * x
    loss = (a * a + 10.0 * b * b) / 2.0
    gx = -a - 20.0 * x * b
    gy = 10.0 * b

    # Bit-for-bit IEEE-754 float64 values verified against TypeScript PL-04 kernel
    assert (x, y, loss, gx, gy) == (
        0.9996814728406178,
        0.999350045962334,
        5.157492883786744e-08,
        -5.858641489238001e-05,
        -0.00013001178452931583,
    )

    # Compare against 60-digit Decimal reference within derived rounding-accumulation bounds
    dec_rows = gd.run("valley", (1.05, 1.05), 0.039, 500)
    assert len(dec_rows) == 501
    dx, dy, dloss, dgx, dgy = (float(v) for v in dec_rows[-1])
    assert abs(x - dx) <= 1e-15
    assert abs(y - dy) <= 1e-15
    assert abs(loss - dloss) <= 1e-18
    assert abs(gx - dgx) <= 2e-14
    assert abs(gy - dgy) <= 2e-14
