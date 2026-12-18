"""The sentences of the first laboratory on runs worked out by hand, step by step.

statements.py is the reference that the website is compared with. These cases check the reference
itself, with points and steps written here from the update rule p - lr * grad f(p).
"""

from decimal import Decimal as D
from itertools import pairwise

import pytest

from tf_reference import statements


def explain(surface: str, x: str, y: str, lr: str, steps: int) -> set[str]:
    truth = statements.explanations(surface, D(x), D(y), D(lr), steps)
    return {k for k, v in truth.items() if v}


def predict(surface: str, x: str, y: str, lr: str, steps: int) -> set[str]:
    truth = statements.predictions(surface, D(x), D(y), D(lr), steps)
    return {k for k, v in truth.items() if v}


def test_through_the_floor_is_not_one_side() -> None:
    # Valley (1, 0), lr 0.1: grad (20, -10) gives (-1, 1), where y - x^2 = 0; grad (-2, 0) gives
    # (-0.8, 1), where y - x^2 = 0.36. df/dy = 10(y - x^2) is -10, 0, 3.6: below, on, above.
    true = explain("valley", "1", "0", "0.1", 2)
    assert true == {"floor"}


def test_touch_and_return_is_on_the_floor() -> None:
    # Valley (-0.5, -0.6), lr 0.1: df/dy = 10(-0.6 - 0.25) = -8.5; then y = -0.6 + 0.85 = 0.25 and
    # x = -0.5 - 0.1 * (-1.5 - 20 * (-0.5) * (-0.85)) = -0.5 + 0.1 * 10 = 0.5, so y - x^2 = 0.
    rows = statements.exact_run("valley", (D("-0.5"), D("-0.6")), D("0.1"), 2)
    assert rows[1][:2] == [D("0.5"), D("0.25")]
    assert rows[1][4] == 0
    true = explain("valley", "-0.5", "-0.6", "0.1", 2)
    assert "floor" in true
    assert "one-side" not in true  # a point on the floor is on neither side
    assert not true & {"cross-shrink", "cross-keep", "cross-some"}


def test_short_is_the_last_step_taken_not_the_next() -> None:
    # Bowl (0, 1), lr 0.02: y is multiplied by 1 - 25 * 0.02 = 0.5. The steps move y by 0.5,
    # 0.25, 0.125, 0.0625, ... Four steps: the last is 12.5 % of the first, not "much shorter".
    assert "shrinks" not in predict("quadratic", "0", "1", "0.02", 4)
    assert "shrinks" in predict("quadratic", "0", "1", "0.02", 5)  # 6.25 %


@pytest.mark.parametrize(
    ("lr", "short"),
    [("0.036", True), ("0.0359", False), ("0.0361", True)],
)
def test_much_shorter_at_ten_percent(lr: str, short: bool) -> None:
    # Two steps from (0, 1): the second is (1 - 25 lr) times the first. 1 - 25 * 0.036 = 0.1.
    assert ("shrinks" in predict("quadratic", "0", "1", lr, 2)) is short


def test_longer_is_the_last_step_against_the_first() -> None:
    # Valley (-1, 0), lr 0.085: the fourth step is shorter than the first.
    rows = statements.exact_run("valley", (D(-1), D(0)), D("0.085"), 4)
    moves = [((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2).sqrt() for a, b in pairwise(rows)]
    assert moves[-1] < moves[0]
    assert "grows" not in predict("valley", "-1", "0", "0.085", 4)


def test_two_minima_grows_without_overflow() -> None:
    # (5, 1), lr 0.1: x -> 5 - 0.1 * 5 * 24 = -7 -> -7 - 0.1 * (-7) * 48 = 26.6. Steps 12, 33.6.
    rows = statements.exact_run("two-minima", (D(5), D(1)), D("0.1"), 2)
    assert [r[0] for r in rows] == [D(5), D(-7), D("26.6")]
    assert len(rows) == 3  # both steps finite: the run ends on schedule, not by overflow
    assert "grows" in predict("two-minima", "5", "1", "0.1", 2)


def test_overflow_grows() -> None:
    assert "grows" in predict("valley", "10", "-10", "0.1", 500)


def test_still_start() -> None:
    assert predict("quadratic", "0", "0", "0.02", 1) == {"stationary"}
