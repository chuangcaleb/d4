# 11 — Tech Stack

Criteria in order: correctness, low long-term maintenance, small dependency surface.
Trendiness is not one. Exclusions and their reasons: DR-025, DR-020, DR-021.

## 11.1 Dependencies

| Package | Why |
|---------|-----|
| `react` | UI |
| `typescript` | strict, `noUncheckedIndexedAccess` on |
| `vite` | build, dev server, worker bundling |
| `zod` | runtime validation with discriminated unions; parses untrusted input into typed documents |
| `yaml` (eemeli) | the only YAML lib exposing `maxAliasCount`, `merge`, `customTags`, `uniqueKeys` as explicit options, which `07 §7.3` depends on |
| `@radix-ui/react-*` | popover, dialog, tabs, select, tooltip. Accessible, unstyled, individually installable |
| `@mdx-js/rollup` | dev dependency. Compiles the five docs pages at build time |
| `vitest` | tests, shares Vite config |

That is the whole runtime list — everything that ships in the bundle. Pin exact versions;
audit the lockfile in CI. A client-side app that parses third-party pasted content has
real supply-chain exposure.

## 11.1a Toolchain (dev dependencies)

Never bundled, so judged on a different budget from `11.1` (DR-027). Still pinned, still
audited.

| Package | Why |
|---------|-----|
| `pnpm` | Package manager, pinned via `packageManager`. Strict node_modules catches phantom dependencies, which is what keeps `core/` importable from Node and a worker |
| `eslint` + `typescript-eslint` | Flat config, type-aware. `react/no-danger` and the import-boundary rules of `11.2` are ESLint rules |
| `prettier` | Formatting. Not ESLint's job |
| `stylelint` + `stylelint-config-standard` | The logical-properties rule (`11.2`) |
| `fast-check` | Property tests: round-trip idempotence, random tilings (`11.3`) |
| `@playwright/test` | Golden images from Phase 2, plus `@axe-core/playwright` for the per-surface a11y pass |
| `lint-staged` + `simple-git-hooks` | Pre-commit format and lint on changed files. Two tiny packages, no daemon |

TypeScript is pinned to the **6.x** line: `typescript-eslint` does not support the TS 7
API, and type-aware lint is what enforces `§11.2`. Move to 7 when it does.

Node: latest LTS, pinned in `package.json` `engines` and in CI. CI is GitHub Actions:
typecheck, lint, stylelint, test, `pnpm audit`, build. Hosting is not decided and Phase 0
does not need it.

Biome was the runner-up for lint plus format in one binary and was rejected — the rules
`11.2` names are ESLint and stylelint rules, and Biome's CSS coverage does not reach the
logical-properties one (DR-027).

Excluded by decision: graph/flow libraries, `d3`, chart libraries, `html-to-image`,
CSS-in-JS, form libraries, i18n frameworks, state libraries, `lodash`, date libraries,
icon packages, docs frameworks, routers, Vite+. Reasons in DR-025, DR-020, DR-021.

## 11.2 Module boundaries

```
src/
  core/                    ← no React, no DOM (except metrics), fully unit-tested
    types.ts               Diagnostic and friends — everything no schema parses
    limits.ts              LIMITS — single source of truth
    schema/
      common.ts            key grammar, base entry, meta
      view.ts              per-kind view schema + defaults
      themeMap.ts
      plot.ts
      document.ts          discriminated union on `kind`; exports the inferred types
      jsonSchema.ts        z.toJSONSchema emit — the published artifact (DR-030)
      d4.schema.json       generated, committed, diffed in CI
    text/
      units.ts             textUnits, NFC normalization
      segment.ts           grapheme + word segmentation wrappers
      kinsoku.ts           CJK line-break tables
      wrap.ts              script-aware wrapping
      metrics.ts           TextMetrics interface + OffscreenCanvas impl + LRU
    codec/
      parseYaml.ts         safe options + unsafe-feature scan
      parseJson.ts         proto-pollution guard
      serialize.ts         canonical emitter
      keyOrder.ts          canonical order tables
    validate/
      pipeline.ts          stage orchestration, diagnostic accumulation
      references.ts        point `at` resolution, link endpoints, slot types
      coverage.ts          interval tiling
      limits.ts            count + maximum checks
      sanitize.ts          safeColor, icon allowlist, numeric clamps
      codes.ts             error-code registry — docs generate from this
    layout/
      themeMap.ts          layoutThemeMap — pure
      plot.ts              layoutPlot — pure, orientation param
      lanes.ts             greedy lane assignment
      density.ts           labelDensity ladder
  render/                  ← React, SVG only
    ThemeMapSvg.tsx
    PlotSvg.tsx
    marks/                 hatch patterns, arrow markers, error marks
    export/
      toSvg.ts             XMLSerializer + token→hex resolution
      toPng.ts             canvas rasterization
      filename.ts
  app/                     ← React, stateful
    store/                 reducer, draft layer, history, selection
    frame-editor/
    view-panel/
    data-form/
    diagnostics/
    io/                    import dialog, drag-drop, export menu
    shell/                 routing, split view, mobile tabs, container queries
    persist/               localStorage, quota, recovery
  docs/                    ← five MDX pages, lazy-loaded
    concepts.mdx
    theme-map.mdx
    plot-structure.mdx
    errors.mdx             generated from validate/codes.ts
    text-and-languages.mdx generated in part from LIMITS
    DocsLayout.tsx
  i18n/
    en.ts                  flat record, ICU patterns
    format.ts
  worker/
    documentWorker.ts      parse + validate (+ layout from Phase 2)
```

### Enforced rules

- `core/` imports nothing from `render/` or `app/`. It must run in Node and in a worker.
- `render/` imports `core/` only. No store access — it takes a layout object and props.
- `layout/` is pure functions of `(document, metrics, orientation)`. No React, no
  `window`, no clock, no randomness. This is what makes golden tests and export fidelity
  possible.
- `LIMITS` is imported, never inlined. No magic numbers in validators or renderers.
- **The Zod schemas are the format declaration; format types are `z.infer` of them**
  (DR-029). `core/types.ts` holds only what no schema parses.
- Text units (`08 §8.1`, DR-015) are an application rule, not a lint rule: every
  counter, limit check, and diagnostic goes through `textUnits()`. A mechanical guard
  against `.length` on user text is a convenience, not the enforcement.
- No `left`/`right`/`margin-left` in layout CSS — stylelint logical-properties rule.
- `react/no-danger` as an error, no exceptions.

## 11.3 Testing

| Layer | Approach |
|-------|----------|
| Codec | Golden files, byte-compared. Property tests for round-trip idempotence |
| Schema | One fixture per error code asserting `code`, `severity`, `path`, `target` |
| Coverage | Property tests: random tilings with injected gaps/overlaps/inversions, assert detection and zero false positives |
| Text units | Table-driven against hand-computed values for every `08 §8.8` fixture |
| Wrapping | Snapshot line arrays per script; no orphaned combining marks, no broken ZWJ |
| Layout | Snapshot the layout object as JSON, not the SVG. Cheap, readable, no browser |
| Render | Golden images via Playwright, per fixture per orientation per density. Three CI runs to catch instability |
| Export | Assert serialized SVG has no `script`/`on*=`/`href`/`@import`/`url(`. Assert PNG byte-stability |
| Security | Malicious suite: billion-laughs, deep nesting, `__proto__`, duplicate keys, case-fold duplicates, oversized paste, single-huge-line, CSS injection via colour, inline SVG in icon, NaN coordinates |
| A11y | axe-core per surface, plus a manual keyboard-only script per phase |

Golden-image tests are the expensive ones and the ones that matter — they are the only
thing catching a wrapping or layout regression. Keep the fixture set small and
meaningful.

## 11.4 Maintenance

- **`CONTEXT.md` is the naming authority.** A new domain term or format key lands there in
  the same change. Structural helper types do not — they are spellings, not concepts.
- **`docs/adr/` is append-only.** A reversal is a new record superseding an old
  one, never an edit.
- **The format is the asset.** Any change to `core/schema` or `codec/keyOrder` is a
  format change requiring a `version` bump, a migration, and new golden files.
- **Renderers are replaceable.** Layout is pure and snapshot-tested, so a renderer
  rewrite is verifiable against existing snapshots.
- **Dependency count is the maintenance budget.** Adding one requires naming what it
  replaces and what it costs at its next major version.
