import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.TEST_PORT ?? 4817);
const BASE_URL = `http://localhost:${PORT}`;

const browsers = {
  chromium: devices["Desktop Chrome"],
  firefox: devices["Desktop Firefox"],
  webkit: devices["Desktop Safari"],
};
const viewports = {
  wide: { width: 1280, height: 720 },
  narrow: { width: 360, height: 740 },
};

export default defineConfig({
  testDir: "browser-tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? "100%" : "50%",
  use: {
    baseURL: BASE_URL,
    // A returning visitor, whom "/" doesn't send to the About Page.
    storageState: {
      cookies: [],
      origins: [{ origin: BASE_URL, localStorage: [{ name: "d4.visited", value: "yes" }] }],
    },
  },
  projects: Object.entries(browsers).flatMap(([browser, device]) =>
    Object.entries(viewports).map(([width, viewport]) => ({
      name: `${browser}-${width}`,
      use: { ...device, viewport },
    })),
  ),
  // The built site, so tests see what is deployed and the dev server cannot reload mid-test.
  webServer: {
    command: `pnpm build && pnpm exec vite preview --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: false,
  },
});
