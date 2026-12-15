"""Fails if a CodeQL report holds a finding of high or critical severity.

    python3 scripts/check_sarif.py FOLDER EXPECTED_REPORTS

CodeQL itself succeeds when it finds something. GitHub's severity scale is used: a
security-severity of 7.0 or more is high, 9.0 or more is critical. A rule without that number is
judged by its level, and "error" fails.
"""

import json
import sys
from pathlib import Path
from typing import Any

HIGH = 7.0


def blocking(report: dict[str, Any]) -> list[str]:
    found = []
    for run in report["runs"]:
        tools = [run["tool"]["driver"], *run["tool"].get("extensions", [])]
        rules = {rule["id"]: rule for tool in tools for rule in tool.get("rules", [])}
        for result in run["results"]:
            rule = rules.get(result["ruleId"], {})
            score = rule.get("properties", {}).get("security-severity")
            default = rule.get("defaultConfiguration", {}).get("level", "warning")
            level = result.get("level", default)
            if float(score) >= HIGH if score else level == "error":
                place = result["locations"][0]["physicalLocation"]
                line = place.get("region", {}).get("startLine", 1)
                found.append(f"{result['ruleId']} at {place['artifactLocation']['uri']}:{line}")
    return found


if __name__ == "__main__":
    reports = sorted(Path(sys.argv[1]).glob("*.sarif"))
    bad = []
    for path in reports:
        report = json.loads(path.read_text(encoding="utf-8"))
        here = blocking(report)
        bad += here
        findings = sum(len(run["results"]) for run in report["runs"])
        print(f"{path.name}: {findings} findings, {len(here)} high or critical")
    for finding in bad:
        print(f"FAIL  {finding}")
    if len(reports) != int(sys.argv[2]):
        print(f"FAIL  expected {sys.argv[2]} reports, found {len(reports)}")
    sys.exit(bool(bad) or len(reports) != int(sys.argv[2]))
