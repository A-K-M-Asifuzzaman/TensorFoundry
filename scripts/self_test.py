"""Proves that every CI gate can fail.

    uv run --locked python scripts/self_test.py [word in the case name]

The repository is copied to a temporary folder. The real commands must pass there first. Then one
fault at a time is added, the real command must fail with the expected message, and the fault is
removed. Secrets are tested in throwaway repositories. Nothing here is ever committed to this one.
"""

import json
import os
import re
import secrets
import shutil
import string
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORD = sys.argv[1] if len(sys.argv) > 1 else ""
KERNEL = "packages/kernels/src/rng.ts"
KERNEL_TEST = "packages/kernels/test/rng.test.ts"
REFERENCE = "reference/tf_reference/rng.py"
FROZEN = "pnpm install --frozen-lockfile"
RUNTIME = "pnpm --filter @tensorfoundry/runtime test"
BROWSER = "pnpm --filter @tensorfoundry/kernels test:browser"
DIGEST = "gives the published digest"
LIGHT = "uv run --locked python scripts/test_reference.py"
PURITY = "node scripts/check_boundaries.ts"
PAGES = "pnpm --filter @tensorfoundry/web test:e2e"
problems = 0


def sh(command: str, cwd: Path, env: dict[str, str] | None = None) -> tuple[int, str]:
    """Run a fixed command line and return its exit code and its text without colours."""
    # A parent `uv run` or `pnpm` must not choose the environment of the copy.
    clean = {k: v for k, v in os.environ.items() if k != "VIRTUAL_ENV" and "npm_" not in k.lower()}
    done = subprocess.run(
        command.split(),
        cwd=cwd,
        env=clean | (env or {}),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        encoding="utf-8",
    )
    return done.returncode, re.sub(r"\x1b\[[0-9;]*m", "", done.stdout)


def expect(
    name: str, command: str, cwd: Path, texts: list[str], fails: bool = True, **env: str
) -> None:
    """The command must fail (or pass), and its output must contain every text."""
    global problems
    start = time.monotonic()
    code, out = sh(command, cwd, env)
    missing = [text for text in texts if text not in out]
    ok = (code != 0) == fails and not missing
    problems += not ok
    verb = "failed" if code else "passed"
    seconds = time.monotonic() - start
    command = command.replace(f"{ROOT}/", "").replace(sys.executable, "python")
    print(f"{'ok   ' if ok else 'WRONG'}  {name}: `{command}` {verb} ({seconds:.0f} s)", flush=True)
    if not ok:
        print(f"       not found in the output: {missing}\n{out[-3000:]}", flush=True)


def copy_repository(target: Path) -> None:
    _, listed = sh("git ls-files -co --exclude-standard", ROOT)
    for name in listed.splitlines():
        if (ROOT / name).is_file():
            (target / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(ROOT / name, target / name)
    start_repository(target)


def commit(repository: Path, message: str) -> None:
    sh("git add -A", repository)
    identity = "-c user.name=self-test -c user.email=self-test@example.invalid"
    code, out = sh(f"git {identity} -c commit.gpgsign=false commit -m {message}", repository)
    if code:
        sys.exit(f"could not prepare a test repository\n{out}")


def start_repository(folder: Path) -> None:
    sh("git init -q -b main", folder)
    commit(folder, "start")


# name, file, text to replace ("" appends to the file or creates it), new text (None deletes the
# file), command, expected
CASES: list[tuple[str, str, str, str | None, str, list[str]]] = [
    (
        "failing TypeScript test",
        KERNEL_TEST,
        "",
        '\nit("planted", () => {\n  expect(1).toBe(2);\n});\n',
        "pnpm test",
        ["planted", "expected 1 to be 2"],
    ),
    (
        "failing Python test",
        "reference/tests/test_planted.py",
        "",
        "def test_planted() -> None:\n    assert 1 == 2\n",
        "pnpm test",
        ["FAILED reference/tests/test_planted.py::test_planted"],
    ),
    (
        "TypeScript type error",
        KERNEL,
        "",
        '\nexport const planted: number = "text";\n',
        "pnpm check",
        ["src/rng.ts", "TS2322"],
    ),
    (
        "Python type error",
        REFERENCE,
        "",
        '\n\nPLANTED: int = "text"\n',
        "pnpm check",
        ["rng.py", "Incompatible types in assignment"],
    ),
    (
        "TypeScript lint error",
        KERNEL,
        "",
        "\nexport function planted() {\n  debugger;\n}\n",
        "pnpm check",
        ["noDebugger"],
    ),
    (
        "Python lint error",
        REFERENCE,
        "from itertools import batched, islice\n",
        "from itertools import batched, count, islice\n",
        "pnpm check",
        ["F401", "itertools.count"],
    ),
    (
        "TypeScript format error",
        KERNEL,
        "const MAX_U32 = 0xffffffff;",
        "const   MAX_U32 = 0xffffffff;",
        "pnpm check",
        ["packages/kernels/src/rng.ts format"],
    ),
    (
        "Python format error",
        REFERENCE,
        "MOD = 2**32",
        "MOD   = 2**32",
        "pnpm check",
        ["would be reformatted"],
    ),
    (
        "broken planning document",
        "docs/planning/04-CURRICULUM.md",
        "",
        "\nSee PL-31.\n",
        "pnpm check",
        ["FAIL  identifiers in the text exist"],
    ),
    (
        "changed constant in the TypeScript generator",
        KERNEL,
        "0x9e3779b9",
        "0x9e3779b8",
        "pnpm test",
        [f"seed 42 {DIGEST}"],
    ),
    (
        "changed constant in the TypeScript generator, real browsers",
        KERNEL,
        "0x9e3779b9",
        "0x9e3779b8",
        BROWSER,
        [f"browser ({engine})" for engine in ("chromium", "firefox", "webkit")] + [DIGEST],
    ),
    (
        "changed constant in the Python generator",
        REFERENCE,
        "0x9E3779B9",
        "0x9E3779B8",
        "pnpm test",
        ["FAILED reference/tests/test_rng.py::test_digest[42]"],
    ),
    (
        "changed coefficient in PL-04",
        "packages/kernels/src/gradient-descent.ts",
        "gx: x, gy: 25 * y }",
        "gx: x, gy: 25.00000001 * y }",
        "pnpm test",
        ["equals the exact gradient", "reference of document 09"],
    ),
    (
        "changed coefficient in the Python reference",
        "reference/tf_reference/gradient_descent.py",
        "(0, 2): 25 * HALF}",
        "(0, 2): 24 * HALF}",
        "pnpm test",
        ["test_run_equals_closed_form", "test_fixtures_are_current"],
    ),
    (
        "seek that does not restore the random streams",
        "packages/runtime/src/core/experiment.ts",
        "      this.#streams = streams;\n      this.#step",
        "      this.#step",
        RUNTIME,
        ["replay of a stochastic kernel", "differs"],
    ),
    (
        "answers of an old run are used",
        "packages/runtime/src/browser/client.ts",
        "if (message.run !== this.#run) return;",
        "",
        RUNTIME,
        ["of an old run are ignored"],
    ),
    (
        "import without a check of the size",
        "packages/runtime/src/core/record.ts",
        "source.length > MAX_RECORD_BYTES || utf8Length(source) > MAX_RECORD_BYTES",
        "false",
        RUNTIME,
        ["more than 1 MB, counted in bytes"],
    ),
    (
        "answers to an overtaken request are used",
        "packages/runtime/src/browser/client.ts",
        "const newest = message.request === this.#request;",
        "const newest = true;",
        RUNTIME,
        ["an answer to an older request of the same run does not end a newer one"],
    ),
    (
        "refusal without a check of the protocol version",
        "packages/runtime/src/core/protocol.ts",
        '"message"]);\n    if (m.protocol !== PROTOCOL) refuse("protocol version");',
        '"message"]);',
        RUNTIME,
        ["refused of another protocol version are refused"],
    ),
    (
        "events of a step shared with the page",
        "packages/runtime/src/core/experiment.ts",
        "summary,\n      events: deepCopy<Plain>(this.#events) as unknown as "
        "readonly KernelEvent[],",
        "summary,\n      events: this.#events,",
        RUNTIME,
        ["share nothing with what the outside gets"],
    ),
    (
        "trace without a limit for the metrics",
        "packages/runtime/src/core/trace.ts",
        "if (end > room()) {",
        "if (end < 0) {",
        RUNTIME,
        ["leave the metrics within the budget"],
    ),
    (
        "import that keeps the last of two equal names",
        "packages/runtime/src/core/record.ts",
        'if (inside.names.has(name)) throw new RecordError(inside.last, "appears more than once");',
        "",
        RUNTIME,
        ["a name is reported as double exactly when it is"],
    ),
    (
        "import of names that JavaScript gives a meaning to",
        "packages/runtime/src/core/record.ts",
        'if (RESERVED.has(key)) throw new RecordError(at, "is a reserved name");',
        "",
        RUNTIME,
        ["a reserved name also for a kernel that is not known here"],
    ),
    (
        "small steps near a saddle called shrinking",
        "packages/kernels/src/gradient-descent.ts",
        "if (isSmall(state) && !holds(state, config)) {",
        "if (isSmall(state)) {",
        "pnpm --filter @tensorfoundry/kernels test",
        ["saddle, before it leaves", "3,000 more steps do not enlarge them again"],
    ),
    (
        "browser API in the core of the runtime",
        "packages/runtime/src/core/machine.ts",
        "",
        "\nexport const planted = performance.now();\n",
        PURITY,
        ["machine.ts", 'global "performance"'],
    ),
    (
        "package.json edited without its lockfile",
        "packages/kernels/package.json",
        '"vitest": "5.1.2"',
        '"vitest": "5.1.1"',
        FROZEN,
        ["ERR_PNPM_OUTDATED_LOCKFILE"],
    ),
    (
        "pyproject.toml edited without its lockfile",
        "pyproject.toml",
        '"pytest==9.2.0"',
        '"pytest==9.1.0"',
        "uv sync --locked",
        ["needs to be updated"],
    ),
    (
        "test page in the production site",
        "apps/web/src/pages/rng-test.astro",
        "",
        "<p>planted</p>\n",
        "pnpm build",
        ["unexpected file: out/rng-test/index.html"],
    ),
    (
        "test laboratory and its worker in the production site",
        "apps/web/src/pages/404.astro",
        'import Page from "../layouts/Page.astro";\n---\n\n',
        'import Page from "../layouts/Page.astro";\n'
        'import { LabIsland } from "../../test/island/src/lab";\n---\n\n'
        "<LabIsland client:load />\n",
        "pnpm build",
        ["unexpected file: out/_astro/lab.worker-", "out/404.html loads a script"],
    ),
    (
        "script on the status page",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        "<h1>{SITE_NAME}</h1>\n  <script>document.title;</script>",
        "pnpm build",
        ["out/index.html loads a script, and it needs none"],
    ),
    (
        "file from another site on the status page",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        '<h1>{SITE_NAME}</h1>\n  <img src="https://example.com/a.png" alt="" />',
        "pnpm build",
        ["out/index.html loads from another site: https://example.com/a.png"],
    ),
    (
        "single-quoted file from another site on the status page",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        "<h1>{SITE_NAME}</h1>\n"
        "  <Fragment set:html={\"<img src='https://example.com/b.png' alt=''>\"} />",
        "pnpm build",
        ["out/index.html loads from another site: https://example.com/b.png"],
    ),
    (
        "meta refresh redirect to another site on the status page",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        "<h1>{SITE_NAME}</h1>\n"
        '  <meta http-equiv="refresh" content="0;url=https://example.com/r" />',
        "pnpm build",
        ["out/index.html redirects to another site: https://example.com/r"],
    ),
    (
        "duplicate client runtime in the production site",
        "apps/web/public/_astro/client.EXTRA123.js",
        "",
        "// planted\n",
        "pnpm build",
        ["unexpected duplicate runtime file: out/_astro/client."],
    ),
    (
        "mixed-case script tag with trailing whitespace before closing bracket (F01)",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        '<h1>{SITE_NAME}</h1>\n  <Fragment set:html={"<SCRIPT>1</SCRIPT >"} />',
        "pnpm build",
        ["out/index.html loads a script, and it needs none: <script"],
    ),
    (
        "HTML entity-encoded foreign URL on the status page (F26)",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        "<h1>{SITE_NAME}</h1>\n"
        '  <Fragment set:html={"<img src=\\"&#104;ttps://example.com/e.png\\" alt=\\"\\">"} />',
        "pnpm build",
        ["out/index.html loads from another site: https://example.com/e.png"],
    ),
    (
        "foreign srcset image on the status page (F26)",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        '<h1>{SITE_NAME}</h1>\n  <img srcset="https://example.com/s.png 2x" alt="" />',
        "pnpm build",
        ["out/index.html loads from another site: https://example.com/s.png"],
    ),
    (
        "meta refresh without url= prefix to another site (F26)",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        "<h1>{SITE_NAME}</h1>\n"
        '  <meta http-equiv="refresh" content="0; https://example.com/bare" />',
        "pnpm build",
        ["out/index.html redirects to another site: https://example.com/bare"],
    ),
    (
        "altered font bytes in the production site (F26)",
        "apps/web/public/fonts/jetbrains-mono-var-latin.woff2",
        "",
        "X",
        "pnpm build",
        ["font or license digest mismatch for out/fonts/jetbrains-mono-var-latin.woff2"],
    ),
    (
        "weakened CSP allowing unsafe-inline (F25/F26)",
        "apps/web/astro.config.ts",
        "\"default-src 'self'\"",
        '"default-src *" ',
        "pnpm build",
        ["CSP directive default-src must be \"'self'\""],
    ),
    (
        "development specimen published into production site (P04)",
        "apps/web/src/pages/en/design-system.astro",
        "",
        '---\n---\n<html lang="en"><body>specimen</body></html>\n',
        "pnpm build",
        [
            "development specimen must not be published in production: "
            "out/en/design-system/index.html"
        ],
    ),
    (
        "frame-ancestors removed from HTTP security headers (P04)",
        "scripts/security_headers.ts",
        "return base.includes(\"frame-ancestors\") ? base : `${base}; frame-ancestors 'none'`;",
        "return base;",
        "pnpm build",
        ["out/_headers for / is missing frame-ancestors 'none'"],
    ),
    (
        "page for unknown addresses removed",
        "apps/web/src/pages/404.astro",
        "",
        None,
        "pnpm build",
        ["missing file: out/404.html"],
    ),
    (
        "type error in an Astro page",
        "apps/web/src/pages/index.astro",
        "<Page title={SITE_NAME}>",
        "<Page title={1}>",
        "pnpm check",
        ["index.astro", "'number' is not assignable to type 'string'"],
    ),
    (
        "test file in the production site",
        "apps/web/public/rng.test.js",
        "",
        "// planted\n",
        "pnpm build",
        ["unexpected file: out/rng.test.js"],
    ),
    (
        "page with an accessibility violation",
        "apps/web/src/pages/index.astro",
        "<h1>{SITE_NAME}</h1>",
        '<h1>{SITE_NAME}</h1>\n  <img src="data:," />',
        PAGES,
        ["image-alt"],
    ),
    (
        "browser API in a kernel",
        KERNEL,
        "",
        "\nexport const planted = window.location.href;\n",
        "pnpm check",
        ["src/rng.ts", "TS2304", "'window'"],
    ),
    (
        "Math.random in a kernel",
        KERNEL,
        "",
        "\nexport const planted = Math.random();\n",
        "pnpm check",
        ["rng.ts", "Math.random: uncontrolled randomness"],
    ),
    *(
        (f"{name} in a kernel", KERNEL, "", f"\n{code}\n", PURITY, [text])
        for name, code, text in [
            ("Math.random over three lines", "Math\n  .random\n  ();", "Math.random: uncontrolled"),
            (
                "Math under another name",
                "const m = Math;\nm.random();",
                "Math.random: uncontrolled",
            ),
            ("Math.random under another name", "const { random: r } = Math;", "Math.random: uncon"),
            ("Math.random by text", 'Math["random"]();', "Math.random: uncontrolled"),
            ("Math.random by computed text", 'Math[["ran", "dom"].join("")];', "only be used as"),
            ("Math as a value", "Object.values(Math);", "only be used as Math.name"),
            ("clock", "new Date();", 'global "Date"'),
            ("global object", "globalThis;", 'global "globalThis"'),
            ("code from text", '(0, eval)("1");', 'global "eval"'),
            ("function from text", '[].constructor.constructor("1");', "can build code from text"),
            ("network", 'fetch("/");', 'global "fetch"'),
            ("React", 'import { useState } from "react";', 'import of "react"'),
            ("Astro, exported again", 'export * from "astro/config";', 'import of "astro/config"'),
            ("import from another folder", 'import "../test/rng.test";', "import from outside"),
            ("import at run time", 'import("./rng");', "dynamic import"),
            ("switched-off check", "// @ts-ignore", "a check is switched off"),
        ]
    ),
    (
        "focused test, found by lint",
        KERNEL_TEST,
        "",
        '\ndescribe.only("planted", () => {});\n',
        "pnpm check",
        ["noFocusedTests"],
    ),
    (
        "focused test, found by the run",
        KERNEL_TEST,
        'describe("seeds"',
        'describe.only("seeds"',
        "pnpm test",
        ["Unexpected .only modifier"],
    ),
    (
        "skipped test, found by lint",
        KERNEL_TEST,
        "",
        '\ndescribe.skip("planted", () => {});\n',
        "pnpm check",
        ["noSkippedTests"],
    ),
    (
        "test that skips itself during the run",
        KERNEL_TEST,
        "",
        '\nit("planted", (context) => context.skip());\n',
        "pnpm test",
        ["FAIL  skipped test: planted"],
    ),
    (
        "page test that skips itself during the run",
        "apps/web/test/page.spec.ts",
        "",
        '\ntest("planted", () => {\n  test.skip(true);\n});\n',
        PAGES,
        ["FAIL  skipped test: planted"],
    ),
    (
        "skipped Python test",
        "reference/tests/test_planted.py",
        "",
        'import pytest\n\n\ndef test_planted() -> None:\n    pytest.skip("planted")\n',
        "pnpm test",
        ["FAIL  skipped test: reference/tests/test_planted.py::test_planted"],
    ),
    (
        "Python outside the checked folders",
        "apps/web/bad.py",
        "",
        'planted: int = "text"\n',
        "pnpm check",
        ["Python only where it is type-checked"],
    ),
    (
        "changed value in the scientific document",
        "docs/planning/09-PILOT-LAB-SPECIFICATIONS.md",
        "theta=-0.224965808",
        "theta=-0.224965809",
        "pnpm test:reference",
        ["FAIL  test_document_09_matches_script"],
    ),
]


def repository_cases(copy: Path) -> None:
    expect("unchanged copy", FROZEN, copy, [], fails=False)
    for command in ("uv sync --locked", "pnpm check", "pnpm test", BROWSER, "pnpm build"):
        expect("unchanged copy", command, copy, [], fails=False)
    expect("light reference run", LIGHT, copy, ["SKIP  test_second", "2 skipped"], fails=False)
    expect("full reference run", "pnpm test:reference", copy, [" 0 skipped"], fails=False)
    if problems:
        sys.exit("The unchanged copy does not pass, so the faults would prove nothing.")
    for name, file, old, new, command, texts in CASES:
        if WORD not in name:
            continue
        path = copy / file
        path.parent.mkdir(parents=True, exist_ok=True)
        if new is None:
            path.unlink()
        elif not old and path.suffix == ".woff2" and path.exists():
            path.write_bytes(path.read_bytes() + new.encode("utf-8"))
        else:
            before = path.read_text(encoding="utf-8") if path.exists() else ""
            if before.count(old) != 1 and old:
                sys.exit(f"{name}: the text to replace is not in {file} exactly once")
            path.write_text(before.replace(old, new) if old else before + new, encoding="utf-8")
        expect(name, command, copy, texts)
        sh("git checkout -q -- .", copy)
        sh("git clean -fdq", copy)


def foreign_package_cases(copy: Path) -> None:
    """Packages in a folder above the repository must not get into the build (audit, P02-F05)."""
    config = copy / "apps/web/astro.config.ts"
    above = copy.parent / "node_modules"

    def plant(names: set[str]) -> None:
        for name in names:
            (above / name).mkdir(parents=True)
            (above / name / "package.json").write_text('{"version": "0.0.1", "main": "index.js"}')
            (above / name / "index.js").write_text(f"throw new Error('foreign package {name}');\n")

    def without_the_setting(name: str, new: str, texts: list[str]) -> None:
        old = "noExternal: true"
        text = config.read_text(encoding="utf-8")
        if text.count(old) != 1:
            sys.exit(f"{name}: the text to replace is not in {config.name} exactly once")
        config.write_text(text.replace(old, new), encoding="utf-8")
        expect(name, "pnpm build", copy, texts)
        sh("git checkout -q -- .", copy)

    plant({"cookie"})
    expect("foreign package cookie above", "pnpm build", copy, ["0 problems"], fails=False)
    without_the_setting("the same without the correction", "noExternal: []", ["parseCookie"])
    shutil.rmtree(above)

    # Any package of the build could be the next one, so every installed name is planted.
    installed = (copy / "node_modules/.pnpm").glob("*/node_modules/*/package.json")
    scoped = (copy / "node_modules/.pnpm").glob("*/node_modules/@*/*/package.json")
    names = {p.parent.name for p in installed}
    names |= {f"{p.parent.parent.name}/{p.parent.name}" for p in scoped}
    plant(names)
    many = f"{len(names)} foreign packages above"
    expect(many, "pnpm build", copy, ["0 problems"], fails=False)
    only = 'noExternal: ["cookie"]'
    without_the_setting(
        "the same, corrected for cookie alone", only, ["does not provide an export"]
    )
    shutil.rmtree(above)


def dependency_cases(copy: Path) -> None:
    """Published versions with known high-severity advisories. They are resolved, not installed."""
    audit = "pnpm check:deps"
    expect("unchanged dependencies", audit, copy, [], fails=False)
    manifest = copy / "package.json"
    text = manifest.read_text(encoding="utf-8")
    vulnerable = text.replace(
        '"devDependencies": {', '"devDependencies": {\n    "lodash": "4.17.20",'
    )
    manifest.write_text(vulnerable, encoding="utf-8")
    sh("pnpm install --lockfile-only --no-frozen-lockfile", copy)
    expect("vulnerable JavaScript package", audit, copy, ["lodash", "high"])
    sh("git checkout -q -- .", copy)
    sh("uv add --dev --no-sync jinja2==2.11.2", copy)
    expect("vulnerable Python package", audit, copy, ["jinja2", "2.11.2"])
    sh("git checkout -q -- .", copy)


def secret_cases(tmp: Path) -> None:
    scan = f"{sys.executable} {ROOT / 'scripts/secret_scan.py'}"
    # Assembled at run time. It is random, belongs to nobody and exists only in this folder.
    letters = string.ascii_letters + string.digits
    token = "gh" + "p_" + "".join(secrets.choice(letters) for _ in range(36))
    repository = tmp / "history"
    repository.mkdir()
    (repository / "a.txt").write_text("a\n")
    start_repository(repository)
    expect("history without a secret", f"{scan} {repository}", tmp, ["1 scanned"], fails=False)
    (repository / "b.txt").write_text(f"key = {token}\n")
    commit(repository, "add")
    (repository / "b.txt").unlink()
    (repository / "c.txt").write_text("c\n")
    commit(repository, "remove")
    expect(
        "secret added and later deleted", f"{scan} {repository}", tmp, ["github-pat", "3 scanned"]
    )
    shallow = tmp / "shallow"
    sh(f"git clone -q --depth 1 file://{repository} {shallow}", tmp)
    expect("shallow clone is refused", f"{scan} {shallow}", tmp, ["FAIL  this is a shallow clone"])
    expect(
        "the same secret with a history of one commit is missed",
        f"{scan} {shallow} --allow-shallow",
        tmp,
        ["1 scanned", "INCOMPLETE  shallow clone"],
        fails=False,
    )

    merged = tmp / "merged"
    merged.mkdir()
    (merged / "a.txt").write_text("a\n")
    start_repository(merged)
    sh("git checkout -q -b side", merged)
    (merged / "b.txt").write_text("b\n")
    commit(merged, "side")
    sh("git checkout -q main", merged)
    (merged / "c.txt").write_text("c\n")
    commit(merged, "main")
    sh("git merge -q --no-commit --no-ff side", merged)
    (merged / "d.txt").write_text(f"key = {token}\n")
    commit(merged, "merge")
    expect("secret added inside a merge commit", f"{scan} {merged}", tmp, ["github-pat"])


def gate_cases(tmp: Path) -> None:
    gate = f"{sys.executable} {ROOT / 'scripts/gate.py'}"
    jobs = [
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
    ]
    good = {job: {"result": "success"} for job in jobs}
    expect("gate, all jobs succeeded", gate, tmp, [], fails=False, NEEDS=json.dumps(good))
    for result in ("failure", "cancelled", "skipped"):
        needs = json.dumps(good | {"unit": {"result": result}})
        expect(f"gate, one job {result}", gate, tmp, [f"FAIL  unit: {result}"], NEEDS=needs)
    fewer = json.dumps({job: good[job] for job in jobs if job != "secrets"})
    expect("gate, one job removed", gate, tmp, ["FAIL  secrets: missing"], NEEDS=fewer)
    more = json.dumps(good | {"deploy": {"result": "success"}})
    expect("gate, one job it does not know", gate, tmp, ["not listed"], NEEDS=more)


def sarif_cases(tmp: Path) -> None:
    def report(score: str) -> str:
        rule = {"id": "js/planted", "properties": {"security-severity": score}}
        place = {"physicalLocation": {"artifactLocation": {"uri": "a.ts"}}}
        result = {"ruleId": "js/planted", "locations": [place]}
        run = {"tool": {"driver": {"rules": [rule]}}, "results": [result]}
        return json.dumps({"runs": [run]})

    folder = tmp / "sarif"
    folder.mkdir()
    check = f"{sys.executable} {ROOT / 'scripts/check_sarif.py'} {folder}"
    expect("CodeQL wrote no report", f"{check} 1", tmp, ["expected 1 reports, found 0"])
    (folder / "a.sarif").write_text(report("6.9"))
    expect("CodeQL medium finding", f"{check} 1", tmp, ["0 high or critical"], fails=False)
    (folder / "a.sarif").write_text(report("7.0"))
    expect("CodeQL high finding", f"{check} 1", tmp, ["FAIL  js/planted at a.ts:1"])


if __name__ == "__main__":
    begin = time.monotonic()
    with tempfile.TemporaryDirectory() as name:
        tmp = Path(name).resolve()
        gate_cases(tmp)
        sarif_cases(tmp)
        secret_cases(tmp)
        copy = tmp / "copy"
        copy.mkdir()
        copy_repository(copy)
        repository_cases(copy)
        foreign_package_cases(copy)
        dependency_cases(copy)
    print(f"\n{problems} problems, {time.monotonic() - begin:.0f} s")
    sys.exit(bool(problems))
