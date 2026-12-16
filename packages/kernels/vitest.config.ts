import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { noSkipsInVitest } from "../../scripts/skip_policy.ts";

export default defineConfig({
  // The shared vectors are outside this package.
  server: { fs: { allow: ["../.."] } },
  test: {
    allowOnly: false,
    reporters: ["default", noSkipsInVitest],
    projects: [
      { extends: true, test: { name: "node", environment: "node" } },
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
