import { defineConfig, devices } from "@playwright/test";

const address = "http://127.0.0.1:4173";
/** The page of test/island, which is built apart from the site. */
export const ISLAND = "http://127.0.0.1:4174/";
/** Internal P03 development specimens, built apart from production apps/web/out (P04 gate). */
export const SPECIMENS = "http://127.0.0.1:4175";

export default defineConfig({
  testDir: "test",
  forbidOnly: true,
  reporter: [["list"], ["../../scripts/skip_policy.ts"]],
  use: { baseURL: address },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  // Production site is served with actual HTTP security response headers from out/_headers.
  webServer: [
    { command: "node ../../scripts/preview_server.ts --root out --port 4173", url: address },
    {
      command: "astro preview --ignore-lock --root test/island --host 127.0.0.1 --port 4174",
      url: ISLAND,
    },
    {
      command: "astro preview --ignore-lock --root test/specimens --host 127.0.0.1 --port 4175",
      url: `${SPECIMENS}/en/design-system/`,
    },
  ],
});
