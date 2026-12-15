"""Scans the whole Git history for secrets with gitleaks and its default rules.

    uv run --locked python scripts/secret_scan.py [repository] [--allow-shallow]

The program is downloaded at a fixed version and runs only if its SHA-256 matches. Findings are
redacted. The scan fails if it covers fewer commits than the repository has, and in a shallow clone,
because Git then hides that older commits exist.

--allow-shallow exists for one purpose: scripts/self_test.py uses it on a throwaway clone to show
what a scan of one commit misses. Its result never counts as a scan of the history.
"""

import argparse
import hashlib
import io
import platform
import re
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.request import urlopen

VERSION = "8.30.1"
SHA256 = {  # from gitleaks_8.30.1_checksums.txt in the release
    "darwin_arm64": "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
    "darwin_x64": "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
    "linux_arm64": "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
    "linux_x64": "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
}
# git log shows no changes for a merge commit unless asked, so a secret added while resolving a
# conflict would be missed.
LOG = "--full-history --all --diff-merges=first-parent"


def install(folder: Path) -> Path:
    machine = "arm64" if platform.machine() in ("arm64", "aarch64") else "x64"
    target = f"{platform.system().lower()}_{machine}"
    name = f"gitleaks_{VERSION}_{target}.tar.gz"
    address = f"https://github.com/gitleaks/gitleaks/releases/download/v{VERSION}/{name}"
    with urlopen(address, timeout=60) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != SHA256[target]:
        sys.exit(f"FAIL  {name} does not have the expected SHA-256")
    with tarfile.open(fileobj=io.BytesIO(data)) as archive:
        archive.extract("gitleaks", folder, filter="data")
    return folder / "gitleaks"


def main(repository: Path, allow_shallow: bool) -> int:
    def git(*args: str) -> str:
        command = ["git", "-C", str(repository), *args]
        return subprocess.run(command, capture_output=True, text=True, check=True).stdout

    shallow = git("rev-parse", "--is-shallow-repository").strip() == "true"
    if shallow and not allow_shallow:
        print("FAIL  this is a shallow clone, so older commits cannot be scanned")
        print("      get them with: git fetch --unshallow")
        return 1
    total = int(git("rev-list", "--count", "--all"))
    log = git("log", *LOG.split(), "--format=%x00", "--name-only")
    changed = sum(bool(files.strip()) for files in log.split("\0"))
    with tempfile.TemporaryDirectory() as folder:
        options = ["--no-banner", "--no-color", "--redact", "--verbose", f"--log-opts={LOG}"]
        command = [str(install(Path(folder))), "git", *options, "."]
        scan = subprocess.run(command, capture_output=True, text=True, cwd=repository)
    print(scan.stdout + scan.stderr)
    counted = re.search(r"(\d+) commits scanned", scan.stderr)
    scanned = int(counted.group(1)) if counted else 0
    print(f"{total} commits, {total - changed} of them without changes, {scanned} scanned")
    if shallow:
        print("INCOMPLETE  shallow clone: older commits were NOT scanned")
    if scanned < changed:
        print("FAIL  the scan did not cover every commit")
    return int(scan.returncode != 0 or scanned < changed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("repository", nargs="?", type=Path, default=Path(__file__).parent.parent)
    parser.add_argument("--allow-shallow", action="store_true")
    arguments = parser.parse_args()
    sys.exit(main(arguments.repository, arguments.allow_shallow))
