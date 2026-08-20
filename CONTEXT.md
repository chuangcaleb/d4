# CONTEXT

Web app for authoring and rendering narrative structure diagrams. Two kinds in v1: **Map**
(spatial) and **Timeline** (temporal). Each diagram is one portable document carrying its
structure, presentation, and content together.

Decision records referenced as `DR-NNN` throughout the specs live at
`docs/adr/NNNN-*.md` — `DR-007` is `docs/adr/0007-*.md`.

## Glossary

**Single source of truth for naming.** Every term is defined here exactly once. Other
specs explain terms in depth; none redefine them.

A term does not exist until it is in this table. A new domain term or format key is added
here in the same change. Structural helper types are not terms — `LinkArrow` and
`FrameEntry` are spellings, not concepts, and listing them would drown the authority in
type names.

## 12.1 Format

Renaming any of these is a format break requiring a `version` bump (`11 §11.4`).

**Format keys are camelCase; enum values are kebab-case; matching is exact.** There is no
case-insensitive fallback, because the published schema cannot express one (DR-032).

| Term | YAML key | Code | Definition |
| ------ | ---------- | ------ | ------------ |
| **document** | — | `Document` | One complete portable config. One document = one diagram. Carries `frame`, `view`, `data` |
| **frame** | `frame` | `Frame` | What the diagram **asserts**. Slot metadata only, never content (DR-002) |
| **view** | `view` | `View` | How the diagram is **drawn**. Optional, fully defaulted, keyed by nothing. Can never change an assertion (DR-003) |
| **data** | `data` | `Data` | What the diagram **says**, keyed by frame key |
| **kind** | `kind` | `DiagramKind` | `map` (spatial) \| `timeline` (temporal). Kept in the document even though each artifact pins it with `const` (DR-040, DR-041) |
| **published schema** | `$schema` | — | URL of the normative JSON Schema, one self-contained artifact per kind. An **inline property**, in YAML and JSON alike — no modeline (DR-048). Optional, never `UNKNOWN_KEY` (DR-031, DR-041) |
| **version** | `version` | — | Format version integer. Not a document identity — there is no document id (DR-007) |
| **meta** | `meta` | `Meta` | Title, author, locale, notes, timestamps |
| **integrity** | `integrity` | `Integrity` | Optional self-asserted counts. Catches truncation |
| **key** | — | `EntryKey` | An entry's identifier, and its drawn name when it has no label. A **mapping key**, not a field (DR-044). Grammar in `01 §1.3` |
| **label** | `label` | — | Optional. **Always** overrides `key` for display (DR-004) |
| **name** | — | — | The drawn string: `label ?? key`. Not a stored field |
| **title** | `title` | — | User content, drawn on the diagram |
| **body** | `body` | — | User content, **never** drawn on the diagram |
| **empty-entry policy** | `emptyEntries` | `EmptyEntryPolicy` | `ghost` (draw faintly, default) \| `hide`. A `view` field: the entry exists either way |
| **preset** | `preset` | — | Names a published frame-only d4 document. Defines `frame` and nothing else; immutable in its key set. Reserved in the v1 schema, unused until Phase 5 (DR-033, DR-046) |
| **mapping** | — | — | A keyed object. Never called a "map" — that word is a diagram kind (DR-040) |
| **artifact** | — | — | A generated, committed, published file: a schema artifact, or the standalone validator. One self-contained schema artifact per kind, `$schema` inline (DR-041, DR-048). Diffed in CI, because codegen goes stale |
| **editor** | — | — | A third-party **schema-aware text editor**. Validates against the published artifact and nothing else — it has no cross-field knowledge, and a violation there is a squiggle, never a block (DR-039) |
| **app** | — | — | The d4 web app. Runs the contract validator *and* every cross-field check. Its own surfaces are the **Frame editor** and **Data editor** — never bare "editor" |

## 12.2 Map

| Term | YAML key | Code | Definition |
| ------ | ---------- | ------ | ------------ |
| **Map** | `map` | `MapDocument` | Spatial kind. Positioned nodes plus relation lines (DR-040) |
| **node** | `nodes` | `Node` | A named position. Carries `at: [col, row]`, 1-indexed, each axis `1..10`. Identity-keyed mapping (DR-043, DR-044) |
| **edge** | `edges` | `Edge` | An unordered pair of node keys and nothing else. A list, since an edge has no identity (DR-043) |
| **ghost** | — | — | Render state of an entry with no data: dashed border, reduced opacity |

Canvas bounds are implicit — `cols = max(col)`, `rows = max(row)` (DR-042).

## 12.3 Timeline

| Term | YAML key | Code | Definition |
| ------ | ---------- | ------ | ------------ |
| **Timeline** | `timeline` | `TimelineDocument` | Temporal kind. A normalized axis carrying interval sets and points (DR-040) |
| **interval set** | `intervalSets` | `IntervalSet` | An ordered track of intervals tiling the axis. **Anonymous** — `{label?, intervals}`, no key, since nothing references a set. A list, because stacking order is semantic (DR-044) |
| **interval** | `intervals` | `Interval` | One span. Declares only `at`, where it starts; it ends where the next begins, and the last ends at `1` (DR-038) |
| **point** | `points` | `Point` | One position. Identity-keyed mapping; `at` is literal or symbolic |
| **position expression** | `at` | `PositionExpr` | `0.375` \| `{after: k}` \| `{before: k}` \| `{center: k}`. On an interval, always a literal |
| **resolved position** | — | `resolvedAt` | What a position expression evaluates to. The only thing renderers read |
| **key index** | — | — | Flat `key → entry` mapping built once at validation. What every orphan, duplicate, and reference check reads (DR-047) |
| **track** | — | `Track` | One interval set's band, stacked away from the axis |
| **point rail** | `pointRail` | `PointRail` | Which side of the axis point labels occupy |
| **lane** | — | `Lane` | One row of the point rail, assigned greedily to avoid overlap |

Tiling is structural, not declared — `coverage` retires with the `[start, end]` range (DR-038).
`ticks` lives in `view` (DR-045).

## 12.4 Rendering and validation

| Term | Code | Definition |
| ------ | ------ | ------------ |
| **layout** | `MapLayout`, `TimelineLayout` | Absolute geometry from a pure function of `(document, metrics, orientation)`. Computed in `core`, drawn by `render` (§12.8) |
| **text unit** | `textUnits()` | Script-weighted length. CJK grapheme = 2, else 1. **Layout only** — governs no limit (DR-036) |
| **absurdity cap** | `LIMITS.text.max` | The single uniform bound on every string. Breach is `TEXT_TOO_LONG`, an `error` (DR-036) |
| **diagnostic** | `Diagnostic` | One finding: `code`, `severity`, `path`, `pointer`, `target`, optional `fix` |
| **target** | `Diagnostic.target` | What a diagnostic highlights. Every error must have one |
| **error mark** | — | A diagnostic's drawn form: hatched band, red-stroked overlap, red X stub |
| **error ribbon** | — | Strip along the canvas edge when errors exist. Included in exports |
| **label density** | `labelDensity` | Ladder: `full` → `short` → `markers` → `markers+legend` |
| **kinsoku** | — | CJK rules for which characters may not begin or end a line |
| **canonical serialization** | `serialize()` | Deterministic emit with fixed key order |
| **validation result** | `ValidationResult` | What the pipeline returns: the document it could build, plus every diagnostic |

## 12.5 UI

| Term | Definition |
| ------ | ------------ |
| **surface** | One of three: Frame editor, Data editor, Diagram |
| **view panel** | Presentation controls on the Diagram surface. Edits `view` (`05 §5.4`) |
| **generated form** | The data form derived from the frame, never hand-authored |
| **coverage strip** | Live preview of an interval set's **derived** spans inside its card — each interval running to the next one's `at`, the last to `1`. Gaps and overlaps are unrepresentable (DR-038); the head band hatches red when nothing starts at `0` |
| **grid picker** | Clickable coordinate matrix for placing and moving nodes. Bounds are implicit (DR-042) |
| **body popover** | The only place `body` is ever displayed |
| **template** | The **copy** action on a published frame-only document — you own everything, no live link. "Preset" is the live reference (DR-046) |
| **fill state** | Per-entry chip: `empty` \| `partial` \| `filled` |

A **preset** and a **template** are the same artifact — a published frame-only d4 document —
consumed two ways: referenced live by `preset:`, or copied. They differ in how complete the
frame is, which is a difference in content, not in kind (DR-046). v1 ships neither; every v1
document describes its `frame` in full.

## 12.6 Reserved and forbidden

| Name | Status |
| ------ | -------- |
| `schema` | **Reserved for the TypeBox schema sources** that author the published artifacts (DR-031). The shape-definition group is `frame` (DR-001). The `$schema` *key* is the published-schema URL, a different thing |
| `style` | **Reserved** for the roadmap's per-entry override map. Not a synonym for `view` |
| `layout` | **Reserved for computed geometry.** Authored presentation is `view` |
| `template` | **Reserved for the copy action** on a published frame-only document. Never a synonym for `frame`, never an implicit default (DR-046) |
| `preset` | **Reserved as a known optional top-level key** in the v1 schema, typed `string`, unused until Phase 5. Reserved now so shipping presets does not force a `version` bump (DR-033, DR-046) |
| `map` | **Reserved for the diagram kind.** A keyed object is a *mapping* or an *object*, never a "map". Bare `Map` is not a d4 identifier; the JS constructor stays legal as a value (DR-040) |
| `structure` | **Avoid bare.** Ambiguous now that the kind is `timeline` |
| `editor` | **Avoid bare for the app.** Bare `editor` means a third-party schema-aware text editor. The app's surfaces are `Frame editor` and `Data editor`, always qualified (§12.1) |
| `layout` (graphical sense) | **Avoid.** `layout` is computed geometry, and its own module. Drawing is `render` (§12.8, DR-049) |
| `modeline` | **Retired.** The schema is attached by an inline `$schema` property. Canonical serialization emits no comments (DR-048) |
| `frame` (animation sense) | **Forbidden.** Use `keyframe` or `tick` |
| `slot` | **Retired.** Renamed to `node`. Its sense — a positioned hole you fill from `data` — now lives in this prose, since `node` does not carry it (DR-043) |
| `segment` | **Avoid.** Informal for `interval` |
| `typedef` | **Retired.** Former name for `frame` |
| `shortcode` | **Retired.** Merged into `key` (DR-004) |
| `story` | **Retired.** Former name for the Timeline kind |
| `plot-structure` | **Retired.** Former value for the Timeline kind (DR-040) |
| `theme-map` | **Retired.** Former value for the Map kind (DR-040) |
| `grid` | **Retired.** Canvas bounds are implicit in node positions (DR-042) |
| `slotTypes` | **Retired.** Every node is defined individually (DR-043) |
| `relation` | **Retired.** Edges carry no data. The distinction it named rides `label` (DR-043) |
| `arrow` | **Retired.** An edge is unordered, so `forward`/`back` have no referent (DR-043) |
| `coverage` | **Retired.** Tiling is structural under start-only intervals (DR-038) |
| `range` | **Retired.** An interval declares `at` only (DR-038) |
| `expectUnlinked` | **Retired.** `SLOT_UNLINKED` is gone; isolation is the author's prerogative (DR-043) |
| `description` | **Retired.** Frame entries carry `label` only (DR-043) |
| `narrative` (as a key) | **Retired.** The version key is `version` (DR-007) |
| `UnknownKeys` | **Retired.** Unknown keys are errors and are dropped, not preserved (DR-033) |
| `recommended` (as a limit) | **Retired.** No length feedback at any threshold (DR-036) |
| `id` (on a document) | **Retired.** Storage identity is the local store's concern (DR-007) |
| `render` (per-entry flag) | **Retired.** An entry nobody wants drawn is an entry nobody should declare (DR-028) |
| `axis.direction` | **Retired.** v1 has no axis reversal (DR-028) |
| `project` (as a `kind`) | **Retired.** No project wrapper in v1 (DR-028) |

## 12.7 Rename log

Format-affecting renames, so old exports and old conversations stay decodable.

| Date | From | To | Notes |
| ------ | ------ | ---- | ------- |
| 2026-07-31 | `typedef` | `frame` | Format key |
| 2026-07-31 | Story Structure / `story-structure` | Plot Structure / `plot-structure` | Kind name and value; `layoutStory`→`layoutPlot`, `StoryDocument`→`PlotDocument`, `StorySvg`→`PlotSvg`, `schema/story.ts`→`plot.ts`, "story axis"→"plot axis" |
| 2026-07-31 | `frame.layout` | `view` (top level) | Presentation hoisted to a third group. `axis.tickFormat` moved; `axis.direction`/`.ticks` stayed. Per-entry `color`/`icon` stayed |
| 2026-07-31 | `shortcode` | *(removed)* | Merged into `key`; `label` always overrides for display. `view.showLabels` deleted |
| 2026-07-31 | `narrative` | `version` | Version key. `narrativeProject` folded into `kind: project` |
| 2026-07-31 | `id` | *(removed)* | Storage identity moved to the local store |
| 2026-07-31 | soft/hard limits | recommended/max | `recommended` is advisory only; all `*_OVER_SOFT` codes deleted |
| 2026-08-18 | `axis.direction` | *(removed)* | No axis reversal in v1 (DR-028) |
| 2026-08-18 | `render` | *(removed)* | Per-entry render flag dropped; delete the entry instead (DR-028) |
| 2026-08-18 | `kind: project` | *(removed)* | Project wrapper dropped; `documents`, `ProjectFile`, `projectDocuments` with it (DR-028) |
| 2026-08-19 | `recommended` | *(removed)* | No length feedback at any threshold. `LIMITS.text.*` collapses to one uniform cap (DR-036) |
| 2026-08-19 | seven `*_TOO_LONG` codes | `TEXT_TOO_LONG` | One code for one uniform bound (DR-036) |
| 2026-08-19 | `UNKNOWN_TOP_KEY`, `VIEW_UNKNOWN_KEY` | `UNKNOWN_KEY` | One code carrying its `path`; unknown keys are errors everywhere (DR-033) |
| 2026-08-19 | `UnknownKeys` | *(removed)* | Unknown keys are dropped, not preserved. The app never writes back to an imported file (DR-033) |
| 2026-08-19 | `VIEW_VALUE_CLAMPED` | `VIEW_VALUE_OUT_OF_RANGE` | `view` bounds are published and rejected, not clamped (DR-031) |
| 2026-08-19 | template library | preset library | Phase 5's six named structures are presets; `template` is the blank starting frame |
| 2026-08-20 | Theme Map / `theme-map` | Map / `map` | Kind name and value. `ThemeMapDocument`→`MapDocument`. "map" now means the kind — a keyed object is a *mapping* (DR-040) |
| 2026-08-20 | Plot Structure / `plot-structure` | Timeline / `timeline` | Kind name and value. `PlotDocument`→`TimelineDocument`, `layoutPlot`→`layoutTimeline`, `PlotSvg`→`TimelineSvg`, `schema/plot.ts`→`timeline.ts`, "plot axis"→"timeline axis" (DR-040) |
| 2026-08-20 | `slots` | `nodes` | Format key; `Slot`→`Node`. `slot`'s "fillable hole" sense moves to prose (DR-043) |
| 2026-08-20 | `links` | `edges` | Format key; `Link`→`Edge`. `from`/`to` collapse into one unordered pair (DR-043) |
| 2026-08-20 | `interval.range` | `interval.at` | Start only; the next interval's start ends it (DR-038) |
| 2026-08-20 | `frame.axis.ticks` | `view.ticks` | Gridlines are decoration. `frame.axis` deleted (DR-045) |
| 2026-08-20 | `data.intervals` / `data.points` | `data` | One flat mapping in both kinds (DR-047) |
| 2026-08-20 | `key` (field) | *(mapping key)* | Frame collections are identity-keyed mappings; `key` is no longer a property (DR-044) |
| 2026-08-20 | `coverage`, `grid`, `slotTypes`, `type`, `shape`, `color`, `description`, `relation`, `arrow`, `style`, `expectUnlinked`, `intervalSets[].key` | *(removed)* | See §12.6. Colour is deferred to a later phase, not designed away (DR-038, DR-042, DR-043, DR-044, DR-045) |
| 2026-08-20 | `SET_GAP`, `SET_OVERLAP`, `SET_TAIL_UNCOVERED`, `SLOT_OUT_OF_GRID`, `SLOT_TYPE_UNKNOWN`, `SLOT_UNLINKED`, `LINK_DUPLICATE`, `LINK_SELF` | *(removed)* | Unrepresentable, in-contract, or the author's prerogative (DR-038, DR-042, DR-043) |
| 2026-08-20 | `slotWidth`, `slotHeight` | `nodeWidth`, `nodeHeight` | `view` keys follow `slots`→`nodes`; `slot` is retired as a term (DR-043) |
| 2026-08-20 | `SLOT_COORD_COLLISION` | `NODE_COORD_COLLISION` | Code follows the `slots`→`nodes` rename (DR-043) |
| 2026-08-20 | `LINK_UNKNOWN_SLOT` | `EDGE_UNKNOWN_NODE` | Code follows the `links`→`edges` and `slots`→`nodes` renames (DR-043) |
| 2026-08-20 | `SLOT_OUT_OF_GRID` | `NODE_AT_OUT_OF_RANGE` | Not a removal after all: the `1..10` bound survives as `at`'s own in-contract maxima, so the code is renamed rather than retired (DR-042) |
| 2026-08-20 | *(new)* | `PRESET_UNKNOWN` | `preset` names no published preset. In contract only in a preset artifact, where `const` pins it (DR-046) |
| 2026-08-20 | *(new)* | `YAML_PROFILE_VIOLATION` | Outside the d4 YAML profile (DR-032) |
| 2026-08-21 | `# yaml-language-server: $schema=` modeline | inline `$schema` property | Sole attachment mechanism, YAML and JSON alike. Canonical serialization emits no comments (DR-048) |

All pre-implementation — no migrations needed. Any rename after Phase 0 ships requires a
`version` bump, a migration function, and new golden files.

## 12.8 Modules

Appended rather than inserted: renumbering `§12.6` or `§12.7` would break citations in
committed, append-only records.

A **module** is a top-level directory under `src/` with an **enforced** import boundary
(`11 §11.2`). Not a file, not a bundle.

| Module | Definition | May import |
| -------- | ------------ | ------------ |
| **`core`** | The format and nothing else: codec, validation, `LIMITS`. **No React, no DOM at all.** Importable from Node, a worker, a CI script, or another tool — using d4 for the schema alone requires no drawing code (DR-049) | nothing |
| **`layout`** | Pure geometry: absolute coordinates, rects, line segments, pre-wrapped text runs. Plus the text measurement it needs — units, segmentation, kinsoku, wrapping. No React, no `window`; `TextMetrics` is an injected interface (DR-014, DR-049) | `core` |
| **`render`** | React, SVG only. Turns computed geometry into elements. Holds no state, performs no arithmetic | `layout`, `core` |
| **`app`** | React, stateful. Store, surfaces, I/O, persistence | all |
| **`worker`** | Hosts parse and validate, and layout from Phase 2 (DR-023) | `core`, `layout` |
| **`docs`**, **`i18n`** | MDX pages compiled at build time; UI strings | `core` |

No pixel is emitted in `core` or `layout`; no arithmetic happens in `render`. That split is
what makes golden tests and export fidelity possible (DR-014). `layout` is a module of its
own because geometry is neither format nor drawing, and because `core` should carry no canvas
for a consumer who only wants the schema (DR-049). `§12.6` reserves the word for exactly this
sense — the graphical one stays forbidden.
