"""Fails unless every job of the CI workflow succeeded. A skipped job counts as a failure.

Reads the `needs` context of GitHub Actions as JSON from the variable NEEDS. The job names are
listed here as well, so that a job removed from the workflow is noticed.
"""

import json
import os
import sys

JOBS = {
    "check",
    "unit",
    "reference",
    "browser-packages",
    "browser",
    "build",
    "secrets",
    "dependencies",
    "codeql",
    "self-test",
}

needs: dict[str, dict[str, str]] = json.loads(os.environ["NEEDS"])
results = {job: needs.get(job, {}).get("result", "missing") for job in sorted(JOBS | set(needs))}
for job, result in results.items():
    print(f"{'PASS' if result == 'success' else 'FAIL'}  {job}: {result}")
unlisted = set(needs) - JOBS
if unlisted:
    print(f"FAIL  not listed in scripts/gate.py: {sorted(unlisted)}")
sys.exit(bool(unlisted) or any(result != "success" for result in results.values()))
