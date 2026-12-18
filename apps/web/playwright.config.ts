import { defineConfig, devices } from "@playwright/test";

/** First of three ports; TF_E2E_PORT lets a second checkout run its tests at the same time. */
const port = Number(process.env.TF_E2E_PORT ?? 4173);
const address = `http://127.0.0.1:${port}`;
/** The page of test/island, which is built apart from the site. */
export const ISLAND = `http://127.0.0.1:${port + 1}/`;
/** Internal P03 development specimens, built apart from production apps/web/out (P04 gate). */
export const SPECIMENS = `http://127.0.0.1:${port + 2}`;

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
    { command: `node ../../scripts/preview_server.ts --root out --port ${port}`, url: address },
    {
      command: `astro preview --ignore-lock --root test/island --host 127.0.0.1 --port ${port + 1}`,
      url: ISLAND,
    },
    {
      command: `astro preview --ignore-lock --root test/specimens --host 127.0.0.1 --port ${port + 2}`,
      url: `${SPECIMENS}/en/design-system/`,
    },
  ],
});
