"""PL-04, written separately from the TypeScript kernel.

The kernel has a hand-written loss and gradient for each surface, in float64. Here a surface is a
table of polynomial coefficients, one rule differentiates them all, and a run uses exact fractions
(closed form) or decimals with 60 digits. A copied formula or a rounding problem in the kernel
therefore shows up as a difference.
"""

from decimal import Decimal, localcontext
from fractions import Fraction
from math import prod

type Polynomial = dict[tuple[int, int], Fraction]  # (power of x, power of y) -> coefficient

HALF = Fraction(1, 2)
SURFACES: dict[str, Polynomial] = {
    # (x^2 + 25 y^2) / 2
    "quadratic": {(2, 0): HALF, (0, 2): 25 * HALF},
    # ((1 - x)^2 + 10 (y - x^2)^2) / 2, multiplied out
    "valley": {
        (0, 0): HALF,
        (1, 0): Fraction(-1),
        (2, 0): HALF,
        (0, 2): Fraction(5),
        (2, 1): Fraction(-10),
        (4, 0): Fraction(5),
    },
    # (x^2 - y^2) / 2
    "saddle": {(2, 0): HALF, (0, 2): -HALF},
    # (x^2 - 1)^2 / 4 + y^2 / 2, multiplied out
    "two-minima": {(4, 0): HALF**2, (2, 0): -HALF, (0, 0): HALF**2, (0, 2): HALF},
}
# The axes of these surfaces do not influence each other: (f_xx, f_yy).
SEPARATE = {"quadratic": (1, 25), "saddle": (1, -1)}
DIGITS = 60
LARGEST = Decimal((2**53 - 1) * 2**971)  # the largest float64


def derivative(f: Polynomial, axis: int) -> Polynomial:
    out: Polynomial = {}
    for powers, c in f.items():
        if n := powers[axis]:
            lower = (powers[0] - 1, powers[1]) if axis == 0 else (powers[0], powers[1] - 1)
            out[lower] = n * c
    return out


def value[T: (Fraction, Decimal)](f: Polynomial, x: T, y: T) -> T:
    number = type(x)
    total = number(0)
    for (i, j), c in f.items():
        total += (
            number(c.numerator) / number(c.denominator) * prod([x] * i + [y] * j, start=number(1))
        )
    return total


def closed_form(surface: str, start: tuple[float, float], lr: float, step: int) -> list[Fraction]:
    """Position after `step` steps where each axis is multiplied by 1 - lr * curvature each time."""
    rate = Fraction(lr)
    curvatures = SEPARATE[surface]
    return [Fraction(p) * (1 - rate * k) ** step for p, k in zip(start, curvatures, strict=True)]


def run(surface: str, start: tuple[float, float], lr: float, steps: int) -> list[list[Decimal]]:
    """Rows [x, y, loss, gx, gy] for steps 0, 1, ... It ends before a value leaves float64."""
    f = SURFACES[surface]
    fx, fy = derivative(f, 0), derivative(f, 1)
    with localcontext(prec=DIGITS):
        x, y, rate = Decimal(start[0]), Decimal(start[1]), Decimal(lr)
        rows: list[list[Decimal]] = []
        for _ in range(steps + 1):
            gx, gy = value(fx, x, y), value(fy, x, y)
            row = [x, y, value(f, x, y), gx, gy]
            if any(abs(v) > LARGEST for v in row):
                break
            rows.append(row)
            x, y = x - rate * gx, y - rate * gy
        return rows


def curvature(surface: str, x: Fraction, y: Fraction) -> str:
    """Kind of a stationary point by the second-derivative test."""
    f = SURFACES[surface]
    fx, fy = derivative(f, 0), derivative(f, 1)
    a, b, c = (value(g, x, y) for g in (derivative(fx, 0), derivative(fx, 1), derivative(fy, 1)))
    determinant = a * c - b * b
    if determinant < 0:
        return "saddle"
    return "minimum" if determinant > 0 and a > 0 else "unclear"
