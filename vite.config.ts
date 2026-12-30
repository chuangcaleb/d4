import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // browser-tests/ belongs to Playwright.
  test: { include: ["src/**/*.test.ts"] },
});
