import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Agent worktrees live here; their builds would reload this page. Absolute, so a worktree still watches itself.
  server: { watch: { ignored: [`${import.meta.dirname}/.claude/**`] } },
  // browser-tests/ belongs to Playwright.
  test: { include: ["src/**/*.test.ts"] },
});
