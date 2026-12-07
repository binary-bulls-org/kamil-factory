import { defineConfig, devices } from "@playwright/test";

const backendPort = process.env.E2E_BACKEND_PORT ?? "8001";
const frontendPort = process.env.E2E_FRONTEND_PORT ?? "5174";

export default defineConfig({
  testDir: "./specs",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${frontendPort}`,
    // Set PW_CHANNEL=chrome to use the system Google Chrome instead of Playwright's Chromium.
    channel: process.env.PW_CHANNEL || undefined,
    locale: "en-GB",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL || undefined } }],
  webServer: [
    {
      command: "./start-backend.sh",
      url: `http://127.0.0.1:${backendPort}/api/auth/config/`,
      env: { E2E_BACKEND_PORT: backendPort },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm --prefix ../../frontend run dev -- --port ${frontendPort} --strictPort --host 127.0.0.1`,
      url: `http://127.0.0.1:${frontendPort}`,
      env: { VITE_BACKEND_URL: `http://127.0.0.1:${backendPort}` },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
