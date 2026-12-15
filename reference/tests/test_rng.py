import hashlib
import json
import struct
from pathlib import Path
from typing import Any

import pytest

from tf_reference.rng import MOD, Rng, State, advance, splitmix32, streams

ROOT = Path(__file__).parents[2]
VECTORS: dict[str, Any] = json.loads((ROOT / "reference/rng-vectors.json").read_text())
DOC_09 = (ROOT / "docs/planning/09-PILOT-LAB-SPECIFICATIONS.md").read_text(encoding="utf-8")


@pytest.mark.parametrize("seed", VECTORS["sha256"])
def test_digest(seed: str) -> None:
    rng = Rng(int(seed))
    count = VECTORS["count"]
    data = struct.pack(f">{count}I", *(rng.u32() for _ in range(count)))
    assert hashlib.sha256(data).hexdigest() == VECTORS["sha256"][seed]


@pytest.mark.parametrize("seed", VECTORS["firstValues"])
def test_first_values(seed: str) -> None:
    rng = Rng(int(seed))
    expected = VECTORS["firstValues"][seed]
    assert [rng.u32() for _ in expected] == expected


def test_vectors_equal_document_09() -> None:
    assert set(VECTORS["sha256"]) == {"0", "1", "42", "123456789", "4294967295"}
    for seed, digest in VECTORS["sha256"].items():
        assert f"| {seed} | `{digest}` |" in DOC_09
    for values in VECTORS["firstValues"].values():
        assert ", ".join(map(str, values)) in DOC_09


def test_core_equals_the_authors_implementation() -> None:
    """Outputs of the authors' C code from state 1, 2, 3, 4, as published by the rand_xoshiro
    crate (src/xoshiro128starstar.rs, test `reference`). This project did not produce them."""
    state: State = (1, 2, 3, 4)
    got = []
    for _ in range(10):
        value, state = advance(state)
        got.append(value)
    assert got == [
        11520, 0, 5927040, 70819200, 2031721883,
        1637235492, 1287239034, 3734860849, 3729100597, 4258142804,
    ]  # fmt: skip


def test_uniform_is_exact_and_below_one() -> None:
    whole, unit = Rng(42), Rng(42)
    for _ in range(10_000):
        u = unit.uniform()
        assert u * MOD == whole.u32()
        assert 0 <= u < 1


@pytest.mark.parametrize("raw, expected", [(0, 0.0), (MOD - 1, 1 - 2**-32)])
def test_uniform_extremes(raw: int, expected: float) -> None:
    class Fixed(Rng):
        def u32(self) -> int:
            return raw

    assert Fixed(0).uniform() == expected


@pytest.mark.parametrize("seed", [-1, MOD, 0.5, 42.0, float("nan"), "42", None, True])
def test_invalid_seed(seed: object) -> None:
    with pytest.raises(ValueError, match="whole number"):
        Rng(seed)  # type: ignore[arg-type]


def test_generators_are_independent() -> None:
    alone = Rng(1)
    expected = [alone.u32(), alone.u32()]
    first, other = Rng(1), Rng(2)
    mixed = [first.u32(), other.u32(), first.u32()]
    assert [mixed[0], mixed[2]] == expected


def test_restored_generator_goes_on_identically() -> None:
    rng = Rng(42)
    for _ in range(100):
        rng.u32()
    copy = Rng.from_state(rng.state)
    assert [copy.u32() for _ in range(1000)] == [rng.u32() for _ in range(1000)]


@pytest.mark.parametrize("state", [(0, 0, 0, 0), (1, 2, 3), (1, 2, 3, MOD), (1, 2, 3, -1)])
def test_invalid_state(state: State) -> None:
    with pytest.raises(ValueError, match="state"):
        Rng.from_state(state)


def test_streams() -> None:
    made = streams(42)
    assert made["data"].state == Rng(42).state  # the published sequence
    words = splitmix32(42)
    assert [w for rng in made.values() for w in rng.state] == [next(words) for _ in range(12)]
    drawn = {name: tuple(rng.u32() for _ in range(1000)) for name, rng in made.items()}
    assert len(set(drawn.values())) == 3
