import {
  createServer,
  type EnvironmentModuleNode,
  type Plugin,
  type ResolvedConfig,
  type ViteDevServer,
} from "vite";

const PAGE = "/src/about/render.tsx";
const PLACEHOLDER = "<!-- about page -->";
const STYLES = "virtual:about-page-styles";
const RESOLVED_STYLES = `\0${STYLES}`;

/** Writes the About Page into about.html, so the browser gets finished HTML and no React. */
export function aboutPage(): Plugin {
  let config: ResolvedConfig;
  let devServer: ViteDevServer | undefined;
  let buildServer: Promise<ViteDevServer> | undefined;

  const loadPage = async () => {
    const server =
      devServer ??
      (await (buildServer ??= createServer({
        configFile: false,
        root: config.root,
        appType: "custom",
        optimizeDeps: { noDiscovery: true },
        server: { middlewareMode: true, ws: false, watch: null },
      })));
    const { renderAboutPage } = await server.ssrLoadModule(PAGE);
    const page = await server.environments.ssr.moduleGraph.getModuleByUrl(PAGE);
    return { html: renderAboutPage(), styles: page ? stylesheetsOf(page) : [] };
  };

  return {
    name: "about-page",
    enforce: "post",
    configResolved(resolved) {
      config = resolved;
    },
    configureServer(server) {
      devServer = server;
    },
    resolveId: (id) => (id === STYLES ? RESOLVED_STYLES : undefined),
    async load(id) {
      if (id !== RESOLVED_STYLES) return;
      const { styles } = await loadPage();
      return styles.map((url) => `import ${JSON.stringify(url)};`).join("\n");
    },
    // Only the finished HTML uses these class names, so the bundler would drop their styles.
    transform: {
      filter: { id: /\.module\.css$/ },
      handler: () => ({ moduleSideEffects: "no-treeshake" }),
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, { path }) {
        if (path !== "/about.html") return html;
        const clientModules = devServer?.environments.client.moduleGraph;
        const staleStyles = clientModules?.getModuleById(RESOLVED_STYLES);
        if (staleStyles) clientModules?.invalidateModule(staleStyles);
        const page = await loadPage();
        return html.replace(PLACEHOLDER, () => page.html);
      },
    },
    async buildEnd() {
      await (await buildServer)?.close();
      buildServer = undefined;
    },
  };
}

/** The stylesheets a module and its imports use, in the order they load. */
function stylesheetsOf(page: EnvironmentModuleNode): string[] {
  const visited = new Set<EnvironmentModuleNode>();
  const visit = (module: EnvironmentModuleNode): string[] => {
    if (visited.has(module)) return [];
    visited.add(module);
    const imported = [...module.importedModules].flatMap(visit);
    return module.url.endsWith(".css") ? [...imported, module.url] : imported;
  };
  return visit(page);
}
