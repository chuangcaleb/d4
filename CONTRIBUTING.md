# Contributing

## Development

- `pnpm check`: format, lint, types and unit tests. The pre-commit hook runs it.
- `pnpm test:browser`: Playwright tests of the web editor in Chromium, Firefox and WebKit. Run `pnpm exec playwright install` once first. If its port is taken, set `TEST_PORT` to a free one.
- `pnpm screenshot <url>`: light and dark screenshots of a running page on a phone and a desktop width, saved in `screenshots/`. Add `--source file.toml` to open that timeline.
- `pnpm clean:worktrees`: removes merged worktrees that nothing is using, and their branches.
- `pnpm dev`, then open `/gallery.html`: the component gallery of the design system. It is not deployed.

The About Page at `/about` is built from `README.md`, which must start with a `# d4 — <title>` heading and a one-paragraph subtitle. Its examples are in `src/about/examples`; keep their text short, because the page has no "More" button. While `pnpm dev` runs, refresh to see changes.

## Dependencies

Dependabot opens update PRs each month, and security PRs when needed. See [Keeping dependencies up to date](docs/dependencies.md) for what to do with them.

## Deployment

The web editor is served at [d4.chuangcaleb.com](https://d4.chuangcaleb.com) as static assets on Cloudflare Workers. Cloudflare's Git integration builds and deploys every push to `main`; [`wrangler.jsonc`](wrangler.jsonc) holds the configuration, including the custom domain.

The build settings live in the Cloudflare dashboard:

- Build command: `pnpm check && pnpm build`, so a failing check blocks the deploy
- Deploy command: `pnpm dlx wrangler@4 deploy`

Check the configuration without deploying: `pnpm build && pnpm dlx wrangler@4 deploy --dry-run`.
