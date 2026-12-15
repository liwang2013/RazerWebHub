import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 30000,
  use: {
    viewport: { width: 1440, height: 950 },
    launchOptions: {
      channel: process.env.CI ? "chromium" : "chrome",
      args: ["--enable-unsafe-swiftshader"],
    },
    screenshot: "only-on-failure",
  },
});
