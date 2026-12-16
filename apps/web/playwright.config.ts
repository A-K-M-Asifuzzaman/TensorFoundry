import { defineConfig, devices } from "@playwright/test";

const address = "http://127.0.0.1:4173";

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
  // Serves the exported files themselves, as a static host would.
  webServer: {
    command: "uv run --locked python -m http.server 4173 --bind 127.0.0.1 --directory out",
    url: address,
    stderr: "ignore", // the request log
  },
});
