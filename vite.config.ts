import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Absolute: a relative glob would also match a server running inside one of these worktrees.
const nestedWorktrees = `${import.meta.dirname}/.claude/worktrees/**`;

export default defineConfig({
  plugins: [react()],
  server: { watch: { ignored: [nestedWorktrees] } },
  // browser-tests/ belongs to Playwright.
  test: { include: ["src/**/*.test.ts"] },
});
