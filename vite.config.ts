import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { aboutPage } from "./src/about/vitePlugin.ts";

// Absolute: a relative glob would also match a server running inside one of these worktrees.
const nestedWorktrees = `${import.meta.dirname}/.claude/worktrees/**`;

export default defineConfig({
  plugins: [react(), aboutPage()],
  build: { rolldownOptions: { input: ["index.html", "about.html"] } },
  server: { watch: { ignored: [nestedWorktrees] } },
  // browser-tests/ belongs to Playwright.
  test: { include: ["src/**/*.test.ts"] },
});
