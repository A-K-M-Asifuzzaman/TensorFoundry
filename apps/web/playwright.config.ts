import { defineConfig, devices } from "@playwright/test";

const address = "http://127.0.0.1:4173";
/** The page of test/island, which is built apart from the site. */
export const ISLAND = "http://127.0.0.1:4174/";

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
  // Serves the built files. Like a static host, it answers an unknown address with 404.html.
  // Without --ignore-lock, Astro goes to the background if a coding agent starts it.
  webServer: [
    { command: "astro preview --ignore-lock --host 127.0.0.1 --port 4173", url: address },
    {
      command: "astro preview --ignore-lock --root test/island --host 127.0.0.1 --port 4174",
      url: ISLAND,
    },
  ],
});
