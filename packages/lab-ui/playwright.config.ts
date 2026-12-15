import { defineConfig, devices } from "@playwright/test";

const address = "http://127.0.0.1:4174";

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
  webServer: {
    command: "pnpm exec vite preview page --host 127.0.0.1 --port 4174 --strictPort",
    url: address,
  },
});
