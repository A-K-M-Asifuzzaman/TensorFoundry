/**
 * Fails a test run if a test was skipped and scripts/allowed-skips.json does not name it.
 *
 * That file maps the full name of a test to the reason why it may be skipped. The linter already
 * refuses `.only` and `.skip`; this also sees skips that are decided while the tests run.
 * A run that is narrowed on purpose, with a name filter, is not judged.
 */
import allowed from "./allowed-skips.json" with { type: "json" };

function judge(skipped: Iterable<string>): boolean {
  const bad = [...skipped].filter((name) => !Object.hasOwn(allowed, name));
  for (const name of bad) console.error(`FAIL  skipped test: ${name}`);
  return bad.length === 0;
}

// Only the parts of both reporter interfaces that are used, so that this file needs neither package.
type Module = { children: { allTests(state: "skipped"): Iterable<{ fullName: string }> } };
let filtered = false;

export const noSkipsInVitest = {
  onInit(vitest: { config: { testNamePattern?: RegExp | undefined } }) {
    filtered = vitest.config.testNamePattern !== undefined;
  },
  onTestRunEnd(modules: ReadonlyArray<Module>) {
    const skipped = modules.flatMap((m) => [...m.children.allTests("skipped")]);
    if (!filtered && !judge(skipped.map((t) => t.fullName))) process.exitCode = 1;
  },
};

type Status = "passed" | "failed" | "timedout" | "interrupted";

export default class NoSkipsInPlaywright {
  #skipped = new Set<string>();

  onTestEnd(test: { titlePath(): string[] }, result: { status: string }) {
    if (result.status === "skipped") this.#skipped.add(test.titlePath().slice(3).join(" > "));
  }

  onEnd(result: { status: Status }): { status: Status } {
    return { status: judge(this.#skipped) ? result.status : "failed" };
  }

  printsToStdio() {
    return false;
  }
}
