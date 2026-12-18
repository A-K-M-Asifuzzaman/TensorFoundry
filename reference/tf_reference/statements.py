"""Which sentences of the first laboratory are true for a run, written separately from the website.

The website decides with rules (truth-model.ts). Here every sentence is read literally and checked
against a run with 60 digits: "in every step" looks at every step. The learner sees and types
decimal numbers, so 0.08 means exactly 8/100 here and not the nearest float64.
"""

from collections.abc import Callable
from decimal import Decimal, localcontext
from itertools import pairwise
from typing import cast

from . import gradient_descent as gd

type Rows = list[list[Decimal]]  # x, y, loss, gx, gy

LONG = 500  # a sentence about "every step" is checked this far, however short the run was
TINY = Decimal("1e-9")  # below this, the sign of a computed float64 slope can be a rounding error
KEPT = Decimal("1e-5")  # relative change of a swing that still counts as "keeps its size"
SEEN = Decimal("1e-3")  # relative difference that four shown digits can hide


def exact_run(surface: str, start: tuple[Decimal, Decimal], lr: Decimal, steps: int) -> Rows:
    """gd.run with decimals. It converts its arguments with Decimal(), which keeps them exact."""
    return gd.run(surface, cast(tuple[float, float], start), cast(float, lr), steps)


def rounding_decides(surface: str, x0: Decimal, y0: Decimal, lr: Decimal, steps: int) -> bool:
    """True for a chaotic run: rounding each step to 16 digits makes it end in another place."""
    x, y = x0, y0
    exact = exact_run(surface, (x0, y0), lr, steps)
    with localcontext(prec=16):
        for _ in range(len(exact) - 1):
            row = exact_run(surface, (x, y), lr, 0)
            if not row:
                return True
            x, y = x - lr * +row[0][3], y - lr * +row[0][4]
    last = exact[-1]
    return any(
        abs(a - b) > KEPT * max(Decimal(1), abs(b)) for a, b in zip((x, y), last[:2], strict=True)
    )


def flipped(a: Decimal, b: Decimal) -> bool:
    return a * b < 0


def every(values: list[Decimal], holds: Callable[[Decimal, Decimal], bool]) -> bool:
    return all(holds(a, b) for a, b in pairwise(values))


def window(rows: Rows) -> tuple[int, int]:
    """The valley question names the last ten steps before the slope across the floor is tiny."""
    last = next((t for t in range(len(rows) - 1, 0, -1) if abs(rows[t][4]) > TINY), len(rows) - 1)
    return max(1, last - 9), last


def explanations(
    surface: str, x0: Decimal, y0: Decimal, lr: Decimal, steps: int
) -> dict[str, bool]:
    """Truth of each sentence that the question after a run can offer."""
    rows = exact_run(surface, (x0, y0), lr, steps)
    far = exact_run(surface, (x0, y0), lr, LONG)
    xs, ys = [row[0] for row in far], [row[1] for row in far]
    still = rows[0][3] == rows[0][4] == 0
    if surface == "quadratic":
        k = 1 - 25 * lr
        return {
            "still": still,
            "y-idle": all(y == 0 for y in ys) and x0 != 0,
            "y-smooth": 0 < k < 1 and every(ys, lambda a, b: a * b > 0 and abs(b) < abs(a)),
            "y-once": k == 0 and ys[0] != 0 and ys[1] == 0,
            "y-flip-shrink": -1 < k < 0
            and every(ys, lambda a, b: flipped(a, b) and abs(b) < abs(a)),
            "y-flip-keep": k == -1 and every(ys, lambda a, b: flipped(a, b) and abs(b) == abs(a)),
            "y-flip-grow": k < -1 and every(ys, lambda a, b: flipped(a, b) and abs(b) > abs(a)),
        }
    if surface == "saddle":
        return {
            "still": still,
            "ridge-in": y0 == 0
            and all(y == 0 for y in ys)
            and every(xs, lambda a, b: abs(b) < abs(a)),
            "away": y0 != 0 and every(ys, lambda a, b: abs(b) > abs(a)),
            "both-shrink": every(xs, lambda a, b: abs(b) < abs(a))
            and every(ys, lambda a, b: abs(b) < abs(a)),
            "x-flip": every(xs, flipped),
        }
    if surface == "two-minima":
        ratio = xs[1] / xs[0] if x0 != 0 and len(xs) > 1 else None
        return {
            "still": still,
            "ridge": x0 == 0
            and all(x == 0 for x in xs)
            and y0 != 0
            and every(ys, lambda a, b: abs(b) < abs(a)),
            "same-side": x0 != 0 and every(xs, lambda a, b: a * b > 0),
            "lands": ratio == 0 and all(x == 0 for x in xs[1:]),
            "jump-over": ratio is not None and -1 < ratio < 0,
            "jump-keep": ratio == -1 and every(xs, lambda a, b: a == -b),
            "jump-grow": ratio is not None
            and ratio < -1
            and every(xs, lambda a, b: flipped(a, b) and abs(b) > abs(a)),
        }
    first, last = window(rows)
    slopes = [rows[t][4] for t in range(first - 1, last + 1)]
    crossed = sum(flipped(a, b) for a, b in pairwise(slopes))
    before, after = abs(slopes[0]), abs(slopes[-1])
    same = abs(after - before) <= SEEN * before  # then neither "smaller" nor "not smaller" is false
    return {
        "still": still,
        "one-side": crossed == 0,
        "cross-shrink": crossed == len(slopes) - 1 and (after < before or same),
        "cross-keep": crossed == len(slopes) - 1 and (after >= before or same),
        "cross-some": 0 < crossed < len(slopes) - 1,
        "overflow": len(rows) - 1 < steps,
    }


def predictions(surface: str, x0: Decimal, y0: Decimal, lr: Decimal, steps: int) -> dict[str, bool]:
    """Truth of each sentence that can be predicted, with the definitions shown beside them."""
    rows = exact_run(surface, (x0, y0), lr, steps)
    size = [(row[3] ** 2 + row[4] ** 2).sqrt() for row in rows]
    still = size[0] == 0
    short = not still and size[-1] <= size[0] / 10
    zigzag = kept = False
    for axis in (3, 4):
        values = [row[axis] for row in rows]
        turns = [flipped(a, b) for a, b in pairwise(values)]
        zigzag |= any(all(turns[i : i + 3]) for i in range(len(turns) - 2))
        tail = values[-4:]
        kept |= len(tail) == 4 and every(
            tail, lambda a, b: flipped(a, b) and abs(abs(a) - abs(b)) <= abs(a) * KEPT
        )
    return {
        "stationary": still,
        "shrinks": short and not zigzag,
        "oscillates-shrinks": short and zigzag and not kept,
        "cycles": kept,
        "grows": not still and size[-1] > size[0],
    }
