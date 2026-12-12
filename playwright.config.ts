import { defineConfig, devices } from "@playwright/test";

const SANDBOX_URL = process.env.SANDBOX_URL || "http://127.0.0.1:4101";

export default defineConfig({
  testDir: "./tests/playwright/e2e",
  timeout: 25_000,
  retries: 0,
  reporter: [
    ["list"],
    ["html", { outputFolder: "evidence-vault/playwright-report", open: "never" }]
  ],
  use: {
    baseURL: SANDBOX_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "mobile-pixel",
      use: { ...devices["Pixel 7"] }
    }
  ]
});