"""The project's random generator, written separately from the TypeScript kernel (ADR-0004).

Python integers have no size limit, so every step is reduced modulo 2**32 in plain arithmetic.
The state is a tuple that is replaced, not four fields that are changed in place. A slip made in
one implementation is therefore unlikely to be repeated in the other.

NOT FOR SECURITY. Anyone who sees a few values can compute all later ones. Never use this for
passwords, recovery codes, session IDs, join codes, tokens or any other secret. Use the module
`secrets` for those.
"""

from collections.abc import Iterator
from itertools import batched, islice
from typing import Self

MOD = 2**32
STREAMS = ("data", "init", "shuffle")

type State = tuple[int, int, int, int]


def splitmix32(seed: int) -> Iterator[int]:
    """Yield splitmix32 outputs, used only to fill the starting state."""
    for i in range(1, MOD):
        z = (seed + i * 0x9E3779B9) % MOD
        z = (z ^ z // 2**16) * 0x21F0AAAD % MOD
        z = (z ^ z // 2**15) * 0x735A2D97 % MOD
        yield z ^ z // 2**15


def rotate_left(x: int, k: int) -> int:
    shift: int = 2**k
    high, low = divmod(x * shift, MOD)
    return high + low


def advance(state: State) -> tuple[int, State]:
    """One step of xoshiro128**: the output and the next state."""
    a, b, c, d = state
    output = rotate_left(b * 5 % MOD, 7) * 9 % MOD
    return output, (a ^ b ^ d, a ^ b ^ c, a ^ c ^ (b * 2**9 % MOD), rotate_left(b ^ d, 11))


class Rng:
    def __init__(self, seed: int) -> None:
        if type(seed) is not int or not 0 <= seed < MOD:
            raise ValueError("seed must be a whole number from 0 to 4294967295")
        a, b, c, d = islice(splitmix32(seed), 4)
        self._state: State = (a, b, c, d)

    def u32(self) -> int:
        """Return the next value, from 0 to 2**32 - 1."""
        output, self._state = advance(self._state)
        return output

    def uniform(self) -> float:
        """Return the next value divided by 2**32: at least 0 and always below 1."""
        return self.u32() / MOD

    @classmethod
    def from_state(cls, state: State) -> Self:
        if len(state) != 4 or not all(type(w) is int and 0 <= w < MOD for w in state):
            raise ValueError("a state is four whole numbers from 0 to 4294967295")
        if not any(state):
            raise ValueError("a state cannot be all zeros")
        rng = cls(0)
        rng._state = state
        return rng

    @property
    def state(self) -> State:
        return self._state


def streams(seed: int) -> dict[str, Rng]:
    """The independent streams of one experiment, each started by four outputs of splitmix32."""
    words = batched(islice(splitmix32(seed), 4 * len(STREAMS)), 4, strict=True)
    return {
        name: Rng.from_state((a, b, c, d))
        for name, (a, b, c, d) in zip(STREAMS, words, strict=True)
    }
