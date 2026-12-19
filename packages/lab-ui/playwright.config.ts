import { defineConfig, devices } from "@playwright/test";

/** One above TF_E2E_PORT (default 4173), as the island of apps/web; it runs before that suite. */
const port = Number(process.env.TF_E2E_PORT ?? 4173) + 1;
const address = `http://127.0.0.1:${port}`;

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
    command: `pnpm exec vite preview page --host 127.0.0.1 --port ${port} --strictPort`,
    url: address,
  },
});
