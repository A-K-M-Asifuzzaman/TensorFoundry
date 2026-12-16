"""The example at the end of docs/kernel-development.md works as printed."""

from pathlib import Path

ROOT = Path(__file__).parents[2]
GUIDE = (ROOT / "docs/kernel-development.md").read_text(encoding="utf-8")


def test_python_example_gives_the_printed_value() -> None:
    code = GUIDE.split("## A complete example")[1].split("```python\n")[1].split("```")[0]
    names: dict[str, object] = {}
    exec(code, names)  # noqa: S102 - our own guide
    average = names["average"]
    assert callable(average)
    assert average(42, 20) == 0.5434789672377519
    assert GUIDE.count("0.5434789672377519") == 2


def test_printed_kernel_is_the_tested_one() -> None:
    kernel = (ROOT / "packages/kernels/test/average.ts").read_text(encoding="utf-8")
    assert f"```ts\n{kernel}```" in GUIDE
