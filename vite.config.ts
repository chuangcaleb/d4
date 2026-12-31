import react from "@vitejs/plugin-react";
import { createServer, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

// Absolute: a relative glob would also match a server running inside one of these worktrees.
const nestedWorktrees = `${import.meta.dirname}/.claude/worktrees/**`;

/** Writes the About Page into about.html, so the browser gets finished HTML and no React. */
function aboutPage(): Plugin {
  return {
    name: "about-page",
    enforce: "post",
    // Only the finished HTML uses these class names, so the bundler would drop their styles.
    transform: {
      filter: { id: /\.module\.css$/ },
      handler: () => ({ moduleSideEffects: "no-treeshake" }),
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, { path, server: devServer }) {
        if (path !== "/about.html") return html;
        const server =
          devServer ??
          (await createServer({
            configFile: false,
            root: import.meta.dirname,
            appType: "custom",
            server: { middlewareMode: true, ws: false, watch: null },
          }));
        try {
          const { renderAboutPage } = await server.ssrLoadModule("/src/about/render.tsx");
          return html.replace("<!-- about page -->", () => renderAboutPage());
        } finally {
          if (server !== devServer) await server.close();
        }
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), aboutPage()],
  build: { rolldownOptions: { input: ["index.html", "about.html"] } },
  server: { watch: { ignored: [nestedWorktrees] } },
  // browser-tests/ belongs to Playwright.
  test: { include: ["src/**/*.test.ts"] },
});
