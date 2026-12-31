import { createHash } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

// Each checkout gets its own port, so worktrees can run tests at the same time.
const checkoutHash = createHash("sha256")
  .update(import.meta.dirname)
  .digest();
const PORT = 20000 + (checkoutHash.readUInt16BE() % 10000);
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

const returningVisitor = {
  cookies: [],
  origins: [{ origin: BASE_URL, localStorage: [{ name: "d4.visited", value: "yes" }] }],
};

export default defineConfig({
  testDir: "browser-tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: process.env.CI ? "100%" : "50%",
  use: {
    baseURL: BASE_URL,
    storageState: returningVisitor,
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
