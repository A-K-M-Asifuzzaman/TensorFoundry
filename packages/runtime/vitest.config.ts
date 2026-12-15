import { playwright } from "@vitest/browser-playwright";
import { configDefaults, defineConfig } from "vitest/config";
import { noSkipsInVitest } from "../../scripts/skip_policy.ts";

export default defineConfig({
  // The shared fixtures are outside this package.
  server: { fs: { allow: ["../.."] } },
  test: {
    allowOnly: false,
    reporters: ["default", noSkipsInVitest],
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          exclude: [...configDefaults.exclude, "test/browser.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "browser",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }, { browser: "firefox" }, { browser: "webkit" }],
          },
        },
      },
    ],
  },
});
