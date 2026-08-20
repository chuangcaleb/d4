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
| [DR-031](0031-json-schema-is-the-normative-contract.md) | The published JSON Schema is the normative contract. TypeBox authors it, ajv validates, Zod is deleted |
| [DR-032](0032-json-is-the-normative-data-model.md) | JSON is the normative data model. YAML is a restricted surface syntax |
| [DR-033](0033-unknown-keys-are-errors.md) | Unknown keys are errors everywhere. `data` is the one open map |
| [DR-034](0034-the-contract-boundary-is-the-hard-fail-boundary.md) | If the published schema rejects it, the app refuses it. Cross-field invalidity still draws |
| [DR-035](0035-no-runtime-schema-compilation.md) | *(provisional)* No runtime schema compilation. ajv is precompiled at build time, `script-src 'self'` holds |
| [DR-036](0036-one-absurdity-cap-replaces-text-limits.md) | One absurdity cap replaces the text-limit ladder. `recommended` is deleted |
| [DR-037](0037-data-stays-separate-from-frame.md) | `data` stays separate from `frame`. Merging was considered and rejected |
| [DR-038](0038-start-only-intervals.md) | Intervals declare only where they start. Gaps and overlaps become unrepresentable; `coverage` retires |
| [DR-039](0039-the-contract-states-more-than-it-refuses.md) | The contract states every rule it can express. Refusal is reserved for violations that leave the renderer without usable data |
| [DR-040](0040-kinds-are-map-and-timeline.md) | The kinds are `map` and `timeline`. "map" stops meaning keyed object |
| [DR-041](0041-one-self-contained-artifact-per-kind.md) | One self-contained schema artifact per kind. No umbrella, no `$ref` between artifacts |
| [DR-042](0042-grid-removed-node-bounds-in-contract.md) | `frame.grid` is removed. Bounds are implicit and node coordinates are bounded in-contract |
| [DR-043](0043-edges-carry-no-data.md) | Nodes and edges. An edge is an unordered pair and nothing else |
| [DR-044](0044-identity-keyed-collections.md) | Frame collections are identity-keyed mappings, except the two that are genuinely ordered |
| [DR-045](0045-view-rejects-rather-than-clamps.md) | `view` rejects out-of-range values rather than clamping. The axis moves into `view` |
| [DR-046](0046-presets-are-frame-only-and-immutable.md) | Presets define `frame` only, are immutable in their key set, and ship as d4 documents |
| [DR-047](0047-data-is-one-flat-mapping.md) | `data` is one flat mapping in both kinds. The key index is built once at validation |
| [DR-048](0048-schema-is-attached-by-an-inline-property.md) | The schema is attached by an inline `$schema` property. The modeline retires and canonical serialization emits no comments |
| [DR-049](0049-layout-is-its-own-module.md) | `core` is the format and carries no DOM. `layout` is its own module between `core` and `render` |
| [DR-050](0050-head-coverage-has-no-2020-12-expression-under-identity-keyed-intervals.md) | Head coverage has no 2020-12 expression under identity-keyed intervals. `SET_HEAD_UNCOVERED` is cross-field, not on the exception list |

## Superseded

| Record | Superseded by |
|--------|---------------|
| DR-006 | DR-036 — `recommended` is deleted, not advisory |
| DR-029 | DR-031 — TypeBox authors the schema; Zod is deleted |
| DR-030 | DR-031 — the schema is the contract, not a generated projection of one |

Amended rather than superseded: DR-012 by DR-034 (still governs cross-field invalidity),
DR-015 by DR-036 (narrowed to layout), DR-025 by DR-031 and DR-035 (seven runtime
dependencies), DR-011 by DR-038 (tiling becomes structural and the `coverage` key retires;
drawn coverage errors stand), DR-031 by DR-041 (its second authoring constraint — discriminate
`kind` with `if`/`then` — loses its subject, since no artifact carries two kinds), DR-037 by
DR-046 (its open per-preset-schema option is taken), DR-034 by DR-039 (schema-invalid still
refuses by default, with an exception list that draws annotated), DR-014 by DR-049 (layout
stays pure and moves to its own module), DR-036 by DR-049 (its
orphaned consequence — text units leaving the headless core — lands in `layout/text/`),
DR-008 by DR-043 (edges still name keys,
but carry nothing else), DR-010 by DR-044 (interval keys stay globally unique; interval sets
lose their own key), DR-032 by DR-048 (its two modeline constraints lose their subject; the
relative-path rule survives and the JSON data model is untouched), DR-041 by DR-048 (its third
reason for keeping `kind` is restated as "when `$schema` is absent"), DR-038 by DR-050 (head
coverage is not "trivially" expressible — that assumed position-keyed intervals, which DR-044
rejected), DR-039 by DR-050 (the exception list is closed at **one**, `SET_EMPTY`;
`SET_HEAD_UNCOVERED` moves to the cross-field set instead of surviving inside it).

## Open, not yet decided

Recorded so they are not mistaken for settled. Each needs its own session.

- **Overriding a preset's `frame`** (DR-046). Deferred rather than rejected, and gated on
  DR-035: an overriding `frame` makes the frame document-dependent, so `data` cannot be closed
  at build time. If DR-035 softens, this reopens on its own. Suggested `data` and inherited
  `view` are deferred with it.
- **Colour configuration** (DR-043, DR-045). Every colour field is deleted from v1, not
  designed away. `07`'s colour-token allowlist is unreferenced meanwhile. A later phase decides
  where colour lives — per entry, per set, or per `view` — and the roadmap's reserved `style`
  map is the likely home.
- **Interior whitespace in a map** (DR-042). With `grid` gone, an empty row or column can no
  longer be declared as breathing room. `view.padding` covers the outer case only.
- **`$defs` versus inlining** (DR-031). Settled as inlining on readability grounds; freely
  reversible now that `learning-records/0001` shows the editor resolves either.
- **Web app editor decisions.** Form manager, and the ajv-error to diagnostic-code mapping.
- **`integrity`.** Deferred to a much later phase. It is the only mechanism `04 §4.4` names
  for catching *coherent but wrong* documents, so that class is unguarded meanwhile.
- **The safe-parse layer.** Deferred, and gated: it must land before the first public
  deployment. Nothing else in the stack does what it does.
- **How the app validates** (DR-035, provisional). The constraint is fixed — nothing compiles
  a schema under `script-src 'self'`. The response is not: standalone precompilation, a
  relaxed CSP, a non-compiling validator, or no in-app validation are all still open. Revisit
  before the web app validates anything.
- **Where the document-size gate belongs** (DR-036). Currently pre-parse only, so a document
  built in the app is ungated and can exceed what import would accept.
