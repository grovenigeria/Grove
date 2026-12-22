import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:3099",
    channel: "chrome",
    headless: true,
  },
  webServer: {
    command: "npx next start -p 3099",
    url: "http://127.0.0.1:3099/api/health",
    reuseExistingServer: true,
    env: {
      MOCK_PAYMENTS: "true",
      ALLOW_MOCK_IN_PROD: "true",
      SECURITY_SOFT_MODE: "true",
    },
  },
});
