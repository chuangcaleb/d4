# 11 — Tech Stack

Criteria in order: correctness, low long-term maintenance, small dependency surface.
Trendiness is not one. Exclusions and their reasons: DR-025, DR-020, DR-021.

## 11.1 Dependencies

| Package | Why |
|---------|-----|
| `react` | UI |
| `typescript` | strict, `noUncheckedIndexedAccess` on |
| `vite` | build, dev server, worker bundling |
| `yaml` (eemeli) | the only YAML lib exposing `maxAliasCount`, `merge`, `customTags`, `uniqueKeys` as explicit options, which `07 §7.3` depends on |
| `@radix-ui/react-*` | popover, dialog, tabs, select, tooltip. Accessible, unstyled, individually installable |
| `vitest` | tests, shares Vite config |

That is the whole runtime list — everything that ships in the bundle. Pin exact versions;
audit the lockfile in CI. A client-side app that parses third-party pasted content has
real supply-chain exposure.

`zod` is deleted: the published JSON Schema is the normative contract, not a projection of
one, and ajv replaces Zod as the validator (DR-031). DR-025's runtime budget is amended by
DR-031 — the list drops from eight dependencies to seven. Nothing replaces `zod` in the
runtime bundle: ajv is a **devDependency**, and what ships is ajv's **standalone codegen
output**, a generated validator module, not the compiler — measured 2.0 KB gzip against
40.9 KB for shipping ajv itself (DR-035, provisional). Detail in `§11.1a`.

`@mdx-js/rollup` moves to `§11.1a` — it compiles the docs pages at build time and was
misfiled here as a runtime dependency.

## 11.1a Toolchain (dev dependencies)

Never bundled, so judged on a different budget from `11.1` (DR-027). Still pinned, still
audited.

| Package | Why |
|---------|-----|
| `pnpm` | Package manager, pinned via `packageManager`. Strict node_modules catches phantom dependencies, which is what keeps `core/` importable from Node and a worker |
| `typebox` | Pinned to `1.x`, ESM, TS 6. Authors `d4.map.schema.json` and `d4.timeline.schema.json`. A schema *builder*, not a validation library: the object it produces is real JSON Schema, and `JSON.stringify` emits it clean. Format types are `Static<typeof T>` (DR-031) |
| `ajv` | Validates. Compiles at **build time** via standalone codegen — `script-src 'self'` and `new Function` cannot coexist (DR-035, provisional). `ajv-formats` registers at compile time; nothing can be added later |
| `@mdx-js/rollup` | Compiles the five docs pages at build time |
| `eslint` + `typescript-eslint` | Flat config, type-aware. `react/no-danger` and the import-boundary rules of `11.2` are ESLint rules |
| `prettier` | Formatting. Not ESLint's job |
| `stylelint` + `stylelint-config-standard` | The logical-properties rule (`11.2`) |
| `fast-check` | Property tests: round-trip idempotence, generated key grammars (`11.3`) |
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

## 11.1b Generated artifacts

One **self-contained** artifact per kind — `d4.map.schema.json`, `d4.timeline.schema.json`
— plus `d4.<kind>.<preset>.schema.json` per preset. No umbrella, no router, no `$ref`
between artifacts, and there is no `d4.schema.json` (DR-041).

`$schema` must be **passed explicitly** in every emitted artifact. TypeBox never emits it,
and `yaml-language-server` silently falls back to draft-07 semantics when it is absent,
quietly ignoring `unevaluatedProperties` and `prefixItems`. A test asserts every emitted
artifact carries it — the highest-risk detail in the stack (DR-031).

The URI path matches the filename exactly: `/v1/d4.timeline.schema.json`. The schema URL
is a build-time constant emitted verbatim, so canonical serialization stays deterministic
(DR-031).

The ajv standalone validator is generated in the same step. Both the schema artifacts and
the validator are committed and **diffed in CI**, because a codegen step can go stale.

Preset artifacts are generated from published frame-only d4 documents at
`/v1/presets/<name>.d4.yaml`; a CI diff on a preset's key set is the breaking-change gate
(DR-046).

## 11.2 Module boundaries

A **module** is a top-level directory under `src/` with an enforced import boundary. The
modules and what each one is for are defined in `CONTEXT.md §12.8`; this section states the
tree and the rules that enforce it.

```
src/
  core/                    ← the format. No React, no DOM at all. Node, worker, or CI (DR-049)
    types.ts               Diagnostic and friends — everything no schema describes
    limits.ts              LIMITS — single source of truth
    schema/
      common.ts            key grammar, base entry, meta
      view.ts              per-kind view schema + defaults
      map.ts                MapDocument — TypeBox source for d4.map.schema.json
      timeline.ts           TimelineDocument — TypeBox source for d4.timeline.schema.json
      document.ts           per-kind document types (Static<>) and the `kind` dispatch
                             the app uses to pick a parser — no discriminated union
      emit.ts               TypeBox emit step — the published artifact (DR-031)
      d4.map.schema.json          generated, committed, diffed in CI
      d4.timeline.schema.json     generated, committed, diffed in CI
      validator.js                generated ajv standalone validator, committed, diffed in CI
    codec/
      parseYaml.ts         safe options + unsafe-feature scan
      parseJson.ts         proto-pollution guard
      serialize.ts         canonical emitter
      keyOrder.ts          canonical order tables
    validate/
      pipeline.ts          stage orchestration, diagnostic accumulation
      keyIndex.ts          flat `key → entry` index, built once; every orphan,
                           duplicate, and reference check reads it (DR-047)
      references.ts        point `at` resolution, edge endpoints
      limits.ts             count + maximum checks
      sanitize.ts          icon allowlist, numeric clamps; safeColor is specified but
                           unreferenced while colour is deferred (DR-045)
      codes.ts             error-code registry — docs generate from this
  layout/                  ← pure geometry. Imports core. No React, no window (DR-049)
    map.ts                 layoutMap — pure
    timeline.ts            layoutTimeline — pure, orientation param
    lanes.ts               greedy lane assignment
    density.ts             labelDensity ladder
    text/                  layout-only (DR-015 narrowed by DR-036) — no consumer outside wrapping
      units.ts             textUnits, NFC normalization
      segment.ts           grapheme + word segmentation wrappers
      kinsoku.ts           CJK line-break tables
      wrap.ts              script-aware wrapping
      metrics.ts           TextMetrics interface, injected; OffscreenCanvas impl + LRU
  render/                  ← React, SVG only. Imports layout and core
    MapSvg.tsx
    TimelineSvg.tsx
    marks/                 hatch patterns, error marks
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
    map.mdx
    timeline.mdx
    errors.mdx             generated from validate/codes.ts
    text-and-languages.mdx generated in part from LIMITS
    DocsLayout.tsx
  i18n/
    en.ts                  flat record, ICU patterns
    format.ts
  worker/
    documentWorker.ts      parse + validate (+ layout from Phase 2)
```

`validate/coverage.ts` is deleted: tiling is structural under start-only intervals, so
there is nothing to validate (DR-038).

### Enforced rules

- `core/` imports **nothing**. No React, no DOM — not even text metrics. It must run in
  Node, in a worker, and in someone else's CI script, because using d4 for the format alone
  should not pull in a canvas (DR-049).
- `layout/` imports `core/` only. It computes **numbers** — coordinates, rects, segments,
  pre-wrapped text runs — and draws nothing. `TextMetrics` is an injected interface, so tests
  pass a stub and the one `OffscreenCanvas` implementation stays worker-safe.
- No pixel is emitted in `core/` or `layout/`; no arithmetic happens in `render/`
  (`CONTEXT.md §12.8`).
- `render/` imports `layout/` and `core/`. No store access — it takes a layout object and props.
- `layout/` is pure functions of `(document, metrics, orientation)`. No React, no `window`,
  no clock, no randomness. This is what makes golden tests and export fidelity possible.
- `LIMITS` is imported, never inlined. No magic numbers in validators or renderers.
- **The published JSON Schema is the normative declaration of the format** (DR-031).
  TypeBox authors it; format types are `Static<typeof T>`. `core/types.ts` holds only what
  no schema describes.
- ajv errors are **mapped onto `04 §4.3`'s codes** and localized messages, never handed to
  `ajv-i18n` — no Hebrew, no Hindi, no `unevaluatedProperties` message. Classification keys
  on ajv's `schemaPath`, stable because the schema is generated by our own build. Each row
  carries a severity and a **blocking flag** (DR-035, DR-039). `Diagnostic.path` stays an
  **array**, because `data` keys may contain `.` and `/`.
- Text units (`08 §8.1`, DR-036) are **layout only**: no length feedback, no counter, no
  limit goes through `textUnits()`. There is no consumer outside wrapping.
- No `left`/`right`/`margin-left` in layout CSS — stylelint logical-properties rule.
- `react/no-danger` as an error, no exceptions.

## 11.3 Testing

| Layer | Approach |
|-------|----------|
| Codec | Golden files, byte-compared. Property tests for round-trip idempotence |
| Schema | One fixture per error code asserting `code`, `severity`, `path`, `target`, and whether it blocks |
| Contract conformance | Every fixture asserted twice — once through the published schema, once through the app — with an explicit list of codes expected to pass the schema and fail the app. This is the convergence guarantee behind DR-031 |
| Artifacts | The emitted schema carries `$schema`; the committed artifacts and the standalone validator match what the build generates; every preset document validates against its kind's base artifact and its key set is unchanged |
| Text units | Table-driven against hand-computed values for every `08 §8.8` fixture |
| Wrapping | Snapshot line arrays per script; no orphaned combining marks, no broken ZWJ |
| Layout | Snapshot the layout object as JSON, not the SVG. Cheap, readable, no browser |
| Render | Golden images via Playwright, per fixture per orientation per density. Three CI runs to catch instability |
| Export | Assert serialized SVG has no `script`/`on*=`/`href`/`@import`/`url(`. Assert PNG byte-stability |
| Security | Malicious suite: billion-laughs, deep nesting, `__proto__`, duplicate keys, case-fold duplicates, oversized paste, single-huge-line, inline SVG in icon, NaN coordinates. CSS injection via colour is pending the deferred colour phase (DR-045) |
| A11y | axe-core per surface, plus a manual keyboard-only script per phase |

Golden-image tests are the expensive ones and the ones that matter — they are the only
thing catching a wrapping or layout regression. Keep the fixture set small and
meaningful.

## 11.4 Maintenance

- **`CONTEXT.md` is the naming authority.** A new domain term or format key lands there in
  the same change. Structural helper types do not — they are spellings, not concepts.
- **`docs/adr/` is append-only.** A reversal is a new record superseding an old
  one, never an edit.
- **The format is the asset.** Any change to the schema artifacts (`core/schema`) or
  `codec/keyOrder` is a format change requiring a `version` bump, a migration, and new
  golden files.
- **Renderers are replaceable.** Layout is pure and snapshot-tested, so a renderer
  rewrite is verifiable against existing snapshots.
- **Dependency count is the maintenance budget.** Adding one requires naming what it
  replaces and what it costs at its next major version.
