# CONTEXT

Web app for authoring and rendering narrative structure diagrams. Two kinds in v1: Theme
Map and Plot Structure. Each diagram is one portable document carrying its structure,
presentation, and content together.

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

| Term | YAML key | Code | Definition |
| ------ | ---------- | ------ | ------------ |
| **document** | — | `Document` | One complete portable config. One document = one diagram. Carries `frame`, `view`, `data` |
| **frame** | `frame` | `Frame` | What the diagram **asserts**. Slot metadata only, never content (DR-002) |
| **view** | `view` | `View` | How the diagram is **drawn**. Optional, fully defaulted, keyed by nothing. Can never change an assertion (DR-003) |
| **data** | `data` | `Data` | What the diagram **says**, keyed by frame key |
| **kind** | `kind` | `DiagramKind` | Discriminator. `theme-map` \| `plot-structure` |
| **published schema** | `$schema` | — | URL of the generated JSON Schema. Optional, preserved, never `UNKNOWN_TOP_KEY` (DR-030) |
| **version** | `version` | — | Format version integer. Not a document identity — there is no document id (DR-007) |
| **meta** | `meta` | `Meta` | Title, author, locale, notes, timestamps |
| **integrity** | `integrity` | `Integrity` | Optional self-asserted counts. Catches truncation |
| **key** | `key` | `EntryKey` | An entry's identifier, and its drawn name when it has no label. Grammar in `01 §1.3` |
| **label** | `label` | — | Optional. **Always** overrides `key` for display (DR-004) |
| **name** | — | — | The drawn string: `label ?? key`. Not a stored field |
| **description** | `description` | — | Frame-authored authoring guidance. Form help text, never drawn |
| **title** | `title` | — | User content, drawn on the diagram |
| **body** | `body` | — | User content, **never** drawn on the diagram |
| **empty-entry policy** | `emptyEntries` | `EmptyEntryPolicy` | `ghost` (draw faintly, default) \| `hide`. A `view` field: the entry exists either way |
| **unknown keys** | — | `UnknownKeys` | Unknown top-level keys. A warning, preserved verbatim so a round-trip loses nothing |

## 12.2 Theme Map

| Term | YAML key | Code | Definition |
| ------ | ---------- | ------ | ------------ |
| **Theme Map** | `theme-map` | `ThemeMapDocument` | Grid of positioned slots plus relation lines |
| **slot** | `slots[]` | `Slot` | A named position in the grid. Carries `at: [col, row]` |
| **slot type** | `slotTypes` | `SlotType` | Reusable visual and semantic category. Optional |
| **link** | `links[]` | `Link` | A relation line between two slots, by key, never coordinate (DR-008) |
| **relation** | `relation` | — | Free-text token naming what a link means. Used as the line label |
| **grid** | `grid` | `Grid` | `cols` × `rows` bounds. Sparse; empty cells render as nothing |
| **ghost** | — | — | Render state of an entry with no data: dashed border, reduced opacity |

## 12.3 Plot Structure

| Term | YAML key | Code | Definition |
| ------ | ---------- | ------ | ------------ |
| **Plot Structure** | `plot-structure` | `PlotDocument` | A normalized axis carrying interval sets and points |
| **plot axis** | `axis` | `Axis` | The normalized `0 → 1` line everything is positioned on. Carries `ticks` only (DR-028) |
| **interval set** | `intervalSets[]` | `IntervalSet` | A named collection of intervals partitioning the axis |
| **interval** | `intervals[]` | `Interval` | One span, `range: [start, end]` |
| **point** | `points[]` | `Point` | One position. Literal decimal or symbolic |
| **coverage** | `coverage` | `Coverage` | `complete` (default, must tile exactly) \| `sparse` |
| **position expression** | `at` | `PositionExpr` | `0.375` \| `{after: k}` \| `{before: k}` \| `{center: k}` |
| **resolved position** | — | `resolvedAt` | What a position expression evaluates to. The only thing renderers read |
| **track** | — | `Track` | One interval set's band, stacked away from the axis |
| **point rail** | `pointRail` | `PointRail` | Which side of the axis point labels occupy |
| **lane** | — | `Lane` | One row of the point rail, assigned greedily to avoid overlap |

## 12.4 Rendering and validation

| Term | Code | Definition |
| ------ | ------ | ------------ |
| **layout** | `ThemeMapLayout`, `PlotLayout` | Absolute geometry from a pure function of `(document, metrics, orientation)` |
| **text unit** | `textUnits()` | Script-weighted length. CJK grapheme = 2, else 1 (DR-015) |
| **recommended** | `LIMITS.text.*.recommended` | Advisory length shown in the counter. Produces **no diagnostic** (DR-006) |
| **maximum** | `LIMITS.text.*.max` | Enforced bound. Breach is an `error` |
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
| **coverage strip** | Live tiling preview inside an interval set card, gaps hatched red |
| **grid picker** | Clickable `cols × rows` matrix for placing and moving slots |
| **body popover** | The only place `body` is ever displayed |
| **template** | An app-provided starting frame with empty data. Never an implicit default |
| **fill state** | Per-entry chip: `empty` \| `partial` \| `filled` |

## 12.6 Reserved and forbidden

| Name | Status |
| ------ | -------- |
| `schema` | **Reserved for Zod schemas only.** The shape-definition group is `frame` (DR-001). The `$schema` *key* is the published-schema URL, a different thing (DR-030) |
| `style` | **Reserved** for the roadmap's per-entry override map. Not a synonym for `view` |
| `layout` | **Reserved for computed geometry.** Authored presentation is `view` |
| `template` | **Reserved for app-provided starting frames.** Never a synonym for `frame` |
| `structure` | **Avoid bare.** "Plot Structure" is a diagram kind |
| `frame` (animation sense) | **Forbidden.** Use `keyframe` or `tick` |
| `node` | **Avoid.** Informal for `slot`. Acceptable only in user-facing prose |
| `segment` | **Avoid.** Informal for `interval` |
| `typedef` | **Retired.** Former name for `frame` |
| `shortcode` | **Retired.** Merged into `key` (DR-004) |
| `story` | **Retired.** Former name for the Plot Structure kind |
| `narrative` (as a key) | **Retired.** The version key is `version` (DR-007) |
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

All pre-implementation — no migrations needed. Any rename after Phase 0 ships requires a
`version` bump, a migration function, and new golden files.
