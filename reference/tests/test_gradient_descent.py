from fractions import Fraction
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


def test_fixtures_are_current() -> None:
    for name, text in generate_fixtures.files().items():
        assert (generate_fixtures.FOLDER / name).read_text("utf-8") == text, f"{name} is old"
