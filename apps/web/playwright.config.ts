import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// This sandbox ships a fixed, pre-installed Chromium revision under
// PLAYWRIGHT_BROWSERS_PATH rather than whatever @playwright/test's own
// version happens to bundle — resolve it by directory name instead of
// hardcoding a revision number that will drift.
function preinstalledChromiumPath(): string | undefined {
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (!root || !existsSync(root)) return undefined;
  const dir = readdirSync(root).find((name) => /^chromium-\d+$/.test(name));
  if (!dir) return undefined;
  const executable = join(root, dir, "chrome-linux", "chrome");
  return existsSync(executable) ? executable : undefined;
}

const executablePath = preinstalledChromiumPath();

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], ...(executablePath ? { launchOptions: { executablePath } } : {}) },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm exec next start -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
