# Architecture Decision Records

Rationale lives here. The specs (`docs/specs/`) state what the system *is*; these records
state why, and what was rejected.

**Append-only.** A record is never edited once written — a reversal is a new record that
supersedes it, so the reasoning that led somewhere wrong stays visible.

Format: **Context** (the forcing question) · **Decision** · **Rejected** ·
**Consequences**, only where each has something to say.

## Decisions at a glance

| # | Decision |
|---|----------|
| [DR-001](0001-frame-view-data.md) | The shape-definition group is `frame`, not `schema` — collision, not concept |
| [DR-002](0002-frame-carries-metadata-only.md) | `frame` carries slot metadata only. Content lives in `data` |
| [DR-003](0003-three-groups-in-one-document.md) | Three groups — `frame`, `view`, `data` — always in one document. `view` can never change an assertion |
| [DR-004](0004-key-plus-optional-label.md) | `key` plus optional `label`. No `shortcode`. Drawn name is `label ?? key` |
| [DR-005](0005-loose-key-grammar-casefold-collisions-rejected.md) | Keys may be long and mixed-case. Case-fold collisions are an error |
| [DR-006](0006-advisory-recommendations-enforced-maxima.md) | Recommended lengths are advisory and produce no diagnostic. Only maxima are enforced |
| [DR-007](0007-no-document-id.md) | `version`, not `narrative`. No document `id` |
| [DR-008](0008-links-reference-slot-keys.md) | Links reference slot keys, never coordinates |
| [DR-009](0009-symbolic-point-positions.md) | Point positions may be symbolic, so retiming moves them |
| [DR-010](0010-interval-keys-globally-unique.md) | Interval keys are globally unique |
| [DR-011](0011-coverage-complete-by-default.md) | `coverage: complete` by default, and coverage errors are drawn |
| [DR-012](0012-rendering-never-hard-fails.md) | Rendering never hard-fails. A diagram draws its own wounds |
| [DR-013](0013-svg-only.md) | SVG only, screen and export. No `foreignObject`, no `html-to-image` |
| [DR-014](0014-layout-is-pure-functions.md) | Layout is pure functions. No DOM except cached text metrics |
| [DR-015](0015-script-weighted-text-units.md) | Text measured in script-weighted units, never `String.length` |
| [DR-016](0016-vertical-variant-is-not-a-rotation.md) | The vertical variant is not a rotation |
| [DR-017](0017-density-ladder-then-scrolling.md) | Explicit density ladder, then honest scrolling with a notice |
| [DR-018](0018-strip-plus-detail-panel-dropped.md) | "Strip plus detail panel" dropped |
| [DR-019](0019-data-is-a-keyed-map.md) | `data` is a keyed map, never an array |
| [DR-020](0020-docs-are-pages-in-the-app.md) | Docs are five MDX pages in the app. No docs framework, no router |
| [DR-021](0021-no-vite-plus.md) | Plain Vite. No Vite+ |
| [DR-022](0022-csp-unsafe-inline-style-src.md) | CSP ships with `style-src 'unsafe-inline'`; tightening deferred |
| [DR-023](0023-parse-and-validate-in-a-worker.md) | Parse and validate run in a Worker from Phase 1 |
| [DR-024](0024-phase-1-ships-without-a-renderer.md) | Phase 1 ships without a renderer |
| [DR-025](0025-deliberate-dependency-exclusions.md) | Eight dependencies. Everything else excluded with a reason |
| [DR-026](0026-no-network-requests-from-a-config-document.md) | A config document can never cause a network request |
| [DR-027](0027-toolchain-is-a-separate-dependency-budget.md) | The eight-dependency budget is runtime-only. The toolchain is budgeted separately |
| [DR-028](0028-axis-direction-render-flag-and-project-wrapper-removed.md) | `axis.direction`, the per-entry `render` flag, and the project wrapper are removed from v1 |
| [DR-029](0029-zod-is-the-single-shape-declaration.md) | Zod schemas are the single shape declaration. Format types are `z.infer` |
| [DR-030](0030-published-json-schema-generated-from-zod.md) | A JSON Schema is published, generated from Zod, so editors validate documents inline |
