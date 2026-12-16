"""Fails the run if a test was skipped, or failed as expected, without a reason on the list.

The list is scripts/allowed-skips.json, shared with the TypeScript tests.
"""

import json
from pathlib import Path

import pytest

ALLOWED = json.loads((Path(__file__).parents[2] / "scripts/allowed-skips.json").read_text())


def pytest_sessionfinish(session: pytest.Session) -> None:
    terminal = session.config.pluginmanager.get_plugin("terminalreporter")
    assert terminal is not None
    skipped = [r.nodeid for kind in ("skipped", "xfailed") for r in terminal.stats.get(kind, [])]
    bad = sorted(set(skipped) - set(ALLOWED))
    for name in bad:
        terminal.write_line(f"FAIL  skipped test: {name}")
    if bad:
        session.exitstatus = pytest.ExitCode.TESTS_FAILED
