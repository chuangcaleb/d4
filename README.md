# d4 — data-driven drama diagrams

Plaintext syntax and web editor for authoring and rendering narrative structure diagrams.

> **Status:** restarting from scratch. The previous codebase is archived in the [`archive/v0`](https://github.com/chuangcaleb/d4/tree/archive/v0) branch.

## Problem

**Drama diagrams** are great at identifying patterns of effective narratives. We can chart how all the important characters relate to each other, or why certain plot beats felt off because they just occurred too late. And it's much quicker and intuitive to glance at a visual diagram, versus reading long blocks of prose.

Such diagrams are trivial to express hand-drawn on physical paper. But in this digital age, we author on laptops instead of typewriters. We share clipboard snippets rather than sticky notes.

Digital diagramming/whiteboard tools exist, and serve their purpose well. However, they are not portable — once they get exported to image, and the original project file is deleted, they are stuck and uneditable. Their storage formats are also not easy to read.

Also, there are so many different narrative frameworks that a diagram must freely represent. Harmon's _Story Circle_ divides cleanly eight even segments. Snyder's _Save the Cat_ has three irregularly-sized Acts, and THEN fifteen sporadic beats within those acts.

## Solution

> Provisional vision, not decided.

### JSON Schema

At its core, `d4` is a JSON object schema. JSON is structured text data, which means you can write into a normal text file, and then everyday text editors (like Notepad++ or VS Code) will give you automatic structure **parsing** and shape **validation**.

Writing in plaintext means no weird/proprietary format, fully portable, and stupid simple to learn (inspired by [Fountain](https://fountain.io)!).

`d4` accommodates for a variety of narrative frameworks. The `shape` segment lets you define your diagram's lanes and entries. The `data` segment is your story's actual information. You have infinite personal customisability.

But instead of defining the `shape` every time, you will get `presets` — pre-defined `shape` configurations for popular frameworks, so all you need to do is fill in the blanks in `data`.

See [Timeline format](docs/format.md) for what works today.

### Diagram Engine

A diagram engine takes your text content, and exports your diagram as HTML or image.

<!-- TODO: presentation/layout options, themes, colors, etc. -->
<!-- TODO: consuming: plaintext, web editor, Obsidian plugin renderer -->

### Web Editor

The web editor offers a user-friendly interface to author and preview your diagrams. Use any browser — even on your phone — and fill in your analysis while walking out of the cinema.

## Development

- `pnpm check`: format, lint, types and unit tests. The pre-commit hook runs it.
- `pnpm test:browser`: Playwright tests of the web editor in Chromium, Firefox and WebKit. Run `pnpm exec playwright install` once first. If another worktree is using the port, set `TEST_PORT` to a free one.
- `pnpm dev`, then open `/gallery.html`: the component gallery of the design system. It is not deployed.

## Deployment

The web editor is served at [d4.chuangcaleb.com](https://d4.chuangcaleb.com) as static assets on Cloudflare Workers. Cloudflare's Git integration builds and deploys every push to `main`; [`wrangler.jsonc`](wrangler.jsonc) holds the configuration, including the custom domain.

The build settings live in the Cloudflare dashboard:

- Build command: `pnpm check && pnpm build`, so a failing check blocks the deploy
- Deploy command: `pnpm dlx wrangler@4 deploy`

Check the configuration without deploying: `pnpm build && pnpm dlx wrangler@4 deploy --dry-run`.

## License

[MIT](LICENSE), except the font.

The web editor's font, [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime), is copyright 2015 The Courier Prime Project Authors and licensed under the [SIL Open Font License 1.1](public/fonts/courier-prime/OFL.txt), not MIT.
