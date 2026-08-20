# 09 — Phases

Format, validator, and text metrics first: everything downstream depends on them, and
changing them later invalidates saved documents. Nothing in an earlier phase is
rewritten by a later one.

A phase is not done until its exit criteria pass.

---

## Phase 0.5 — The contract

The published JSON Schema for both kinds, authored before anything else exists (DR-031).

**Scope**
- TypeBox-authored schema for each kind, `Static<typeof T>` generated types — no other
  code depends on this phase.
- `$schema` passed **explicitly** in both artifacts (DR-031). `yaml-language-server`
  silently falls back to draft-07 semantics without it, quietly ignoring
  `unevaluatedProperties` and `prefixItems` — the highest-risk detail in the stack.
- A fixture corpus validated with ajv.
- An inline `$schema` property resolving in VS Code, YAML and JSON alike (DR-048).

**Exit**
- A document can be authored in VS Code with completion and inline errors, and nothing
  else exists yet.
- A malformed fixture shows its error inline on the offending line.
- The committed artifacts match what the build generates — CI regenerates and diffs.
- Every artifact carries `$schema` — asserted by a test.
- Both kinds' artifacts validate standalone with no cross-`$ref` (DR-041).

---

## Phase 0 — Foundations, no UI

Headless library with tests. Runs in Node; canvas metrics stubbed.

**Scope**
- Repo scaffolding: pnpm, TypeScript strict, Vite, Vitest, ESLint, Prettier, stylelint,
  GitHub Actions CI (`11 §11.1a`).
- `Document` types for both kinds, TypeScript strict.
- `LIMITS` as single source of truth (`07 §7.1`).
- Canonical YAML serializer/deserializer with fixed key order (`01 §1.5`); JSON codec
  sharing it.
- Safe-parse layer: YAML options, unsafe-feature scan, prototype-pollution guard, depth
  limit, size gate (`07 §7.2`–§7.3). **Deferred**, with a hard gate: it must land before
  the first public deployment.
- Validation pipeline: the **precompiled ajv standalone module** (DR-035), every code in
  `04 §4.3`, mapped onto `path`, `target`, severity, and a **blocking flag** per row.
- Sanitizers: icon allowlist, numeric clamps. `safeColor` is specified but unreferenced
  while colour is deferred (DR-045).

**Exit**
- Round-trip property tests on 200+ generated documents: `serialize∘parse` and
  `parse∘serialize` idempotent.
- Every error code has a failing fixture asserting `code`, `severity`, `path`, `target`,
  and whether it blocks.
- The named exception list (DR-039) is exactly one row, `SET_EMPTY` — draws annotated,
  every other in-contract violation refuses. `SET_HEAD_UNCOVERED` also draws annotated, but
  by the cross-field route, not the exception list (DR-050).
- A schema-invalid document produces the read-only raw view rather than a diagram
  (DR-034).
- Every fixture is asserted twice, once through the published schema and once through
  the app, with an explicit list of codes expected to pass the schema and fail the app.
- Malicious suite rejected: billion-laughs, deep nesting, `__proto__`, duplicate keys,
  case-fold duplicate keys, 300MB paste, single-line 100MB document.
- CI runs green from a clean clone: typecheck, lint, stylelint, test, `pnpm audit`.

---

## Phase 1 — Editors and I/O, no diagram

A fully usable authoring tool that cannot yet draw (DR-024).

**Scope**
- App shell, hand-rolled routing, document index, dark mode.
- Store: immutable document, draft text layer, undo/redo (`05 §5.8`).
- Frame editor for both kinds (`05 §5.3`), including the grid picker — canvas bounds are
  **implicit** (DR-042).
- Interval set editor and division generators. **No custom validation** — the UI reports
  schema validation only; no live coverage strip (DR-036).
- Point editor with position-mode select. No live resolved value (DR-036).
- Generated data form, keyed by frame key, IME-safe inputs (`05 §5.5`). No unit counters
  (DR-036).
- Diagnostics panel: grouped, clickable. No quick fixes (`04 §4.5`).
- Import: file picker, drag-drop, paste, pre-import summary (`07 §7.7`).
- Export `.yaml` and `.json` with sanitized filenames.
- localStorage autosave with store-generated ids, quota handling, recovery prompt.
- Debounce budgets (`05 §5.6`).
- All UI strings externalized (`08 §8.7`).
- **Web Worker hosting parse and validate** (DR-023).

**Exit**
- Author a complete 8-node Map and a 3-set / 20-point Timeline entirely through the UI,
  export, reload, re-import, get a byte-identical export.
- Every diagnostic is clickable and scrolls to and focuses the offending field.
- No focus loss when adding, removing, or reordering entries while typing.
- Typing in a body field at 400 units shows no perceptible lag on a mid-range Android.
- A document engineered to hang the parser is terminated at `parseTimeoutMs` with the UI
  still interactive.
- Autosave quota exhaustion surfaces a visible warning, never a silent failure.

---

## Phase 2 — Map renderer

**Scope**
- Pure `layoutMap`; `TextMetrics` with `OffscreenCanvas`, LRU, script-aware wrapping,
  kinsoku.
- `textUnits`, grapheme segmentation, script weighting (`08 §8.1`) — layout inputs only
  (DR-036).
- **Cross-field validation ships here**, with the marks that draw it: reference
  resolution (point `at` → `resolvedAt`, edge endpoints), coordinate collisions,
  `DATA_ORPHAN`, `KEY_DUPLICATE` across collections, duplicate `at` within an interval
  set, `integrity` deltas.
- SVG renderer: nodes, edge geometry with rect clipping, ghost placeholders, body
  indicators. Edges carry nothing else — no relation labels, no markers (DR-043).
- Three `textOverflow` modes with row-height growth for `wrap`.
- `emptyEntries` ghost and hide.
- Error marks: ghosted nodes, red-X edge stubs (`EDGE_UNKNOWN_NODE`), error ribbon.
- Body popover from the diagram.
- View panel on the Diagram surface with reset-to-defaults (`05 §5.4`). Ships with the
  first renderer — presentation controls with nothing to preview are not usable.
- Desktop split view with resizable divider.
- SVG and PNG export with token→hex resolution and background toggle.
- Hidden accessible table equivalent.

**Exit**
- Golden images stable across three consecutive runs for all `08 §8.8` fixtures.
- `textUnits` matches hand-computed values for all `08 §8.8` fixtures.
- Exported PNG pixel-identical to the on-screen canvas at scale 1.
- Serialized SVG contains no `script`, `on*=`, `href`, `@import`, or `url(`.
- No text below 11px in any fixture.
- A 60-node / 80-edge document renders under 100ms with the layout cache warm.

---

## Phase 3 — Timeline horizontal renderer

**Scope**
- Pure `layoutTimeline`, horizontal path.
- Axis, tick marks. `ticks` and `tickFormat` are both `view` now (DR-045).
- Stacked interval tracks; `pointRail` leading and trailing.
- Point rail, leader lines, greedy lane assignment.
- Coincident point stacking with count badges.
- Error marks: only the surviving three — `SET_HEAD_UNCOVERED` hatched head band,
  `INTERVAL_RANGE_INVALID` red pin for a zero-width interval, `POINT_OUT_OF_AXIS`
  outward chevron. Hatch `<pattern>` defs, greyscale-legible.
- SVG and PNG export for this kind.

**Exit**
- The three surviving marks each render and are identifiable in a greyscale printout.
- 50 points at `full` density produce no overlapping label boxes.
- All four position expression forms resolve correctly, including after retiming a set
  (quarters → thirds, points follow).
- Golden images stable for all i18n fixtures.

---

## Phase 4 — Responsive and vertical variant

**Scope**
- Mobile bottom tab bar, surface swap, swipe, persisted tab.
- Container-query breakpoints.
- Vertical renderer: axis on the long dimension, sets as columns, rail gutter labels.
- `labelDensity: auto` ladder, all four levels, with legend generation.
- Scroll fallback with sticky mini-axis and a notice naming the active density.
- Debounce flush on surface switch.
- Bidi: resolved-direction runs in SVG, `dir="auto"` on content fields, logical CSS
  audit.

**Exit**
- A 3-set / 20-point document is fully legible without scrolling at 360×640 at some
  density, and the active density is disclosed.
- Ladder transitions are deterministic — same document and viewport, same level.
- Arabic and Hebrew fixtures render with correct run ordering in both orientations.
- No `left`/`right` in layout CSS — lint rule.

---

## Phase 5 — Templates, docs, hardening

**Scope**
- Preset library: semiotic square, four-corner opposition, three-act, four-act quarters
  plus eighths, Save the Cat beats, hero's journey, Harmon's story circle. Each preset a
  published **frame-only d4 document** at `/v1/presets/<name>.d4.yaml`, from which its
  schema artifact is generated at build time (DR-046). The immutability rule is a CI
  diff on a published preset's key set — a rename or removal of a key is a **new preset
  name**, never a new version of an old one.
- Presets and templates are one artifact consumed two ways: referenced live by `preset:`,
  or copied (DR-046).
- Template picker on new-document, blank option first.
- The five docs pages (`05 §5.11`), deep-linked from diagnostics, plus `/docs/map` and
  `/docs/timeline`. The error reference and limits table are **generated** from the
  registry and `LIMITS`, not transcribed.
- Layout joins the Worker.
- CSP shipped and CI-verified (`07 §7.4`).
- Full keyboard audit including the grid picker; `prefers-reduced-motion`; a11y audit
  against the hidden table and `role="img"` labels.

**Exit**
- Every preset loads, validates clean, renders in both orientations.
- Every error code has a docs entry reachable in one click from its diagnostic, and a
  build-time check fails if a registered code has none.
- CSP produces zero console violations in Chrome, Firefox, Safari.
- Full keyboard-only authoring of a complete document, verified by a manual script.
- Main thread never blocked more than 50ms by any document at the caps in `07 §7.1`.

---

## Sequencing

- Phases 2 and 3 are independent after Phase 1 and can be parallelized.
- Phase 4 depends on both renderers, since the responsive shell serves both.
- If anything in Phases 2–5 requires changing the Phase 0 format, that signals the
  contract (Phase 0.5) was underspecified: fix the spec and fixtures, not the renderer.
