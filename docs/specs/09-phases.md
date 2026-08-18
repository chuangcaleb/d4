# 09 — Phases

Format, validator, and text metrics first: everything downstream depends on them, and
changing them later invalidates saved documents. Nothing in an earlier phase is
rewritten by a later one.

A phase is not done until its exit criteria pass.

---

## Phase 0 — Foundations, no UI

Headless library with tests. Runs in Node; canvas metrics stubbed.

**Scope**
- Repo scaffolding: pnpm, TypeScript strict, Vite, Vitest, ESLint, Prettier, stylelint,
  GitHub Actions CI (`11 §11.1a`).
- `Document` types for both kinds, TypeScript strict.
- Schemas discriminated on `kind`, for all three groups.
- Published JSON Schema generated from them, committed as an artifact (DR-030).
- `view` schema with per-kind defaults, merge-over-defaults, unknown-key dropping.
- `LIMITS` as single source of truth (`07 §7.1`).
- `textUnits`, grapheme segmentation, script weighting (`08 §8.1`).
- Canonical YAML serializer/deserializer with fixed key order (`01 §1.5`); JSON codec
  sharing it.
- Safe-parse layer: YAML options, unsafe-feature scan, prototype-pollution guard, depth
  limit, size gate (`07 §7.2`–§7.3).
- Validation pipeline, every code in `04 §4.3`, with `path` and `target`.
- Reference resolution: point `at` → `resolvedAt`, link endpoints, slot types.
- Coverage tiling validator.
- Sanitizers: `safeColor`, icon allowlist, numeric clamps.

**Exit**
- Round-trip property tests on 200+ generated documents: `serialize∘parse` and
  `parse∘serialize` idempotent.
- Every error code has a failing fixture asserting `code`, `severity`, `path`, `target`.
- Coverage validator: random tilings with injected gaps and overlaps always detected,
  zero false positives on valid tilings.
- No `view` value, valid or garbage, produces an `error` — fuzz-tested.
- No text length below `max` produces any diagnostic — the recommendation is inert.
- `textUnits` matches hand-computed values for all `08 §8.8` fixtures.
- Malicious suite rejected: billion-laughs, deep nesting, `__proto__`, duplicate keys,
  case-fold duplicate keys, 300MB paste, single-line 100MB document.
- Every user-text length in `core/` comes from `textUnits()`; no code path measures user
  text with `String.length` (`11 §11.2`).
- CI runs green from a clean clone: typecheck, lint, stylelint, test, `pnpm audit`.
- The committed JSON Schema matches what the schemas generate — CI regenerates and diffs.
- A malformed fixture opened in VS Code with the `$schema` header shows the error inline.

---

## Phase 1 — Editors and I/O, no diagram

A fully usable authoring tool that cannot yet draw (DR-024).

**Scope**
- App shell, hand-rolled routing, document index, dark mode.
- Store: immutable document, draft text layer, undo/redo (`05 §5.8`).
- Frame editor for both kinds (`05 §5.3`), including the grid picker.
- Interval set editor with live coverage strip and division generators.
- Point editor with position-mode select and live resolved value.
- Generated data form, keyed by frame key, unit counters, IME-safe inputs (`05 §5.5`).
- Diagnostics panel: grouped, clickable, with quick fixes (`04 §4.5`).
- Import: file picker, drag-drop, paste, pre-import summary (`07 §7.7`).
- Export `.yaml` and `.json` with sanitized filenames.
- localStorage autosave with store-generated ids, quota handling, recovery prompt.
- Debounce budgets (`05 §5.6`).
- All UI strings externalized (`08 §8.7`).
- **Web Worker hosting parse and validate** (DR-023).

**Exit**
- Author a complete 8-slot Theme Map and a 3-set / 20-point Plot Structure entirely
  through the UI, export, reload, re-import, get a byte-identical export.
- Every diagnostic is clickable and scrolls to and focuses the offending field.
- No focus loss when adding, removing, or reordering entries while typing.
- Typing in a body field at 400 units shows no perceptible lag on a mid-range Android.
- A document engineered to hang the parser is terminated at `parseTimeoutMs` with the UI
  still interactive.
- Autosave quota exhaustion surfaces a visible warning, never a silent failure.

---

## Phase 2 — Theme Map renderer

**Scope**
- Pure `layoutThemeMap`; `TextMetrics` with `OffscreenCanvas`, LRU, script-aware
  wrapping, kinsoku.
- SVG renderer: slots, link geometry with rect clipping, relation labels, markers, ghost
  placeholders, body indicators.
- Three `textOverflow` modes with row-height growth for `wrap`.
- `emptyEntries` ghost and hide.
- Error marks: ghosted slots, red-X link stubs, error ribbon.
- Body popover from the diagram.
- View panel on the Diagram surface with reset-to-defaults (`05 §5.4`). Ships with the
  first renderer — presentation controls with nothing to preview are not usable.
- Desktop split view with resizable divider.
- SVG and PNG export with token→hex resolution and background toggle.
- Hidden accessible table equivalent.

**Exit**
- Golden images stable across three consecutive runs for all `08 §8.8` fixtures.
- Exported PNG pixel-identical to the on-screen canvas at scale 1.
- Serialized SVG contains no `script`, `on*=`, `href`, `@import`, or `url(`.
- No text below 11px in any fixture.
- A 60-slot / 80-link document renders under 100ms with the layout cache warm.

---

## Phase 3 — Plot Structure horizontal renderer

**Scope**
- Pure `layoutPlot`, horizontal path.
- Axis, ticks, `tickFormat`.
- Stacked interval tracks; `pointRail` leading and trailing.
- Point rail, tick marks, leader lines, greedy lane assignment.
- Coincident point stacking with count badges.
- Error marks: hatched gap bands with span labels, cross-hatched overlaps, red pins,
  outward chevrons. Hatch `<pattern>` defs, greyscale-legible.
- SVG and PNG export for this kind.

**Exit**
- All five coverage conditions render their specified mark and are identifiable in a
  greyscale printout.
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
- Template library: semiotic square, four-corner opposition, three-act, four-act quarters
  plus eighths, Save the Cat beats, hero's journey. Each a complete frame with empty
  data, each documented.
- Template picker on new-document, blank option first.
- The five docs pages (`05 §5.11`), deep-linked from diagnostics. The error reference and
  limits table are **generated** from the registry and `LIMITS`, not transcribed.
- `integrity` generation on export, mismatch reporting on import.
- Layout joins the Worker.
- CSP shipped and CI-verified (`07 §7.4`).
- Full keyboard audit including the grid picker; `prefers-reduced-motion`; a11y audit
  against the hidden table and `role="img"` labels.

**Exit**
- Every template loads, validates clean, renders in both orientations.
- Every error code has a docs entry reachable in one click from its diagnostic, and a
  build-time check fails if a registered code has none.
- CSP produces zero console violations in Chrome, Firefox, Safari.
- Full keyboard-only authoring of a complete document, verified by a manual script.
- Main thread never blocked more than 50ms by any document at the caps in `07 §7.1`.

---

## Sequencing

- Phases 2 and 3 are independent after Phase 1 and can be parallelized.
- Phase 4 depends on both renderers, since the responsive shell serves both.
- If anything in Phases 2–5 requires changing the Phase 0 format, that signals Phase 0
  was underspecified: fix the spec and fixtures, not the renderer.
