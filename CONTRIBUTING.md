# Contributing

## Stack

React 19 + TypeScript, Vite, TypeBox (schema), Vitest + fast-check (tests), ESLint +
Prettier + Stylelint. See [`docs/specs/11-tech-stack.md`](docs/specs/11-tech-stack.md)
for rationale.

## Getting started

```bash
pnpm install
pnpm dev
```

## Scripts

| Command                             | Does                                              |
| ----------------------------------- | ------------------------------------------------- |
| `pnpm dev`                          | Start Vite dev server                             |
| `pnpm build`                        | Production build                                  |
| `pnpm typecheck`                    | `tsc --noEmit`                                    |
| `pnpm lint` / `pnpm lint:css`       | ESLint / Stylelint                                |
| `pnpm format` / `pnpm format:check` | Prettier write / check                            |
| `pnpm test` / `pnpm test:watch`     | Vitest                                            |
| `pnpm schema:emit`                  | Emit json schema artifacts from TypeBox           |
| `pnpm verify`                       | typecheck + lint + lint:css + format:check + test |

Pre-commit runs `lint-staged` via `simple-git-hooks`.

## Domain docs

Read [`CONTEXT.md`](CONTEXT.md) (glossary) and the relevant [`docs/adr/`](docs/adr) / [`docs/specs/`](docs/specs) files before working in an area. See [`docs/agents/domain.md`](docs/agents/domain.md).

## Issues and PRs

Issues and PRDs are tracked as GitHub issues via `gh` — see
[`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md). Triage label vocabulary:
see [`docs/agents/triage-labels.md`](docs/agents/triage-labels.md).
