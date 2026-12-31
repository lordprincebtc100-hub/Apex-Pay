import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const chromePath = process.env.CHROME_BIN || "/usr/local/bin/google-chrome";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "off",
    ...(existsSync(chromePath) ? { launchOptions: { executablePath: chromePath } } : {}),
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000/api/health",
    reuseExistingServer: true,
    timeout: 120000,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
