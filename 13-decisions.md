# 13 — Decision Records

Rationale lives here. The other spec files state what the system *is*; this one states
why, and what was rejected.

Append-only. A record is never edited once written — a reversal is a new record that
supersedes it, so the reasoning that led somewhere wrong stays visible.

Format: **Context** (the forcing question) · **Decision** · **Rejected** ·
**Consequences**, only where each has something to say.

---

## DR-001 — `frame`, `view`, `data`

**Context.** The shape-definition half of a document needed a name. `typedef` was
inaccurate.

**Decision.** `frame`.

**Rejected.** `schema` — collides with JSON Schema and with the Zod schemas in
`core/schema/`; two meanings of "schema" in one codebase is a permanent tax. This is
the whole argument. An earlier version of this record also claimed `frame` was "not a
schema because it declares instances"; that reasoning was wrong and is withdrawn.
`frame` *is* a schema over `data` in the ordinary sense (DR-002). The name is chosen to
avoid the collision, not because the concept differs.
`template` — the app ships user-facing templates. `layout` — half the frame is
semantic. `structure` — "Plot Structure" is a diagram kind. `armature` was the runner-up
and is exactly right, but obscure.

**Consequences.** Never use `frame` for anything animation-related; use `keyframe` or
`tick`. `schema`, `template`, and `layout` are reserved words (`12 §12.6`).

---

## DR-002 — Frame carries metadata only, never content

**Context.** Where is the line between `frame` and `data`?

**Decision.** `frame` declares the *slots*: identifier, display name, position,
relations, whether the slot is drawn. `data` carries what goes *into* a slot: title and
body. A frame is meaningful with no data at all; data is meaningless without a frame.

```yaml
frame:  { key: spp, label: "Second Pinch Point", at: [2, 3] }
data:   { spp: { title: "Gary finds his mentor was murdered" } }
```

**Consequences.** Any field describing *this particular story* belongs in `data`. Any
field describing *what kind of slot this is* belongs in `frame`. A frame is reusable
across works; data never is. This is also why frame reuse (`10`) is coherent as a
feature at all.

---

## DR-003 — Three groups in one document

**Context.** Two groups or three? Together in one file, or separate?

**Decision.** Three groups — `frame`, `view`, `data` — always shipped together in one
document.

The dividing rule for `view`: **a field belongs in `view` if changing it can never
change what the diagram asserts** — only how legible or attractive that assertion is.
`slotWidth` cannot change an assertion; `axis.direction` reverses the claimed order of
narrative time, so it stays in `frame`.

**Rejected.** *Separate files.* `data` alone cannot be validated, rendered, or diffed —
its keys and validity are defined entirely by `frame`. Splitting makes the invalid
state unobservable until rejoined, the opposite of failing loudly. Portability requires
one file with no resolution step.

*Pulling per-entry `color`/`icon` into `view` too.* This would key a third map by frame
key, so adding a slot touches two groups and deleting one leaves an orphan needing a
whole `VIEW_ORPHAN` diagnostic class. The split is drawn at **keyed vs unkeyed**:
`view` holds only the ~12 document-wide knobs keyed by nothing, where hoisting costs
zero. Per-entry visual fields stay with their entry.

**Consequences.** `view` is optional and fully defaulted; unknown keys inside it are
warnings, not errors, so a knob from a newer version never invalidates a document.
Nothing in `view` can produce an error diagnostic — property-tested. Three groups map
onto three UI surfaces, one each.

---

## DR-004 — `key` plus optional `label`. No `shortcode`

**Context.** Three name fields per entry (`key`, `shortcode`, `label`) was one too
many, and a 4-unit `shortcode` cap rejected ordinary CJK abbreviations.

**Decision.** Two fields.

- `key` — the identifier, used in the data map. Drawn on the diagram when there is no
  label. Short keys are a quality-of-life convenience for writing data
  (`spp: {title: ...}`), not a requirement — long keys are legal
  (`"Second Pinch Point": {title: ...}`).
- `label` — optional. **Always** overrides the key for display, whatever the available
  space.

Rendered name is therefore `label ?? key`, one string, always.

**Rejected.** Keeping `shortcode` as a separate always-drawn mark. It only earns its
place if you want an entry whose drawn name differs from both its key and its long
name, which is a rare enough case to not tax every entry with a third field.

**Consequences.** `view.showLabels` deleted — there is only one name now, and it is
always drawn. The density ladder degrades `name + title` to `name only`, never to a
distinct short form. Key grammar had to loosen to permit spaces and capitals (DR-005).

---

## DR-005 — Loose key grammar, case-fold collisions rejected

**Context.** `^[a-z0-9][a-z0-9_-]{0,31}$` cannot express `"Second Pinch Point"`, which
DR-004 requires.

**Decision.** A key is any NFC-normalized non-empty string with no control characters,
no newlines, and no leading or trailing whitespace, within the shared name maximum.
Case-sensitive. Two keys in one collection differing only by case are an **error**
(`KEY_DUPLICATE_FOLD`).

**Rejected.** Staying lowercase-only, which was originally chosen so YAML never needs
quoting. Quoting is a serializer concern and the canonical serializer already handles
it; that convenience does not outrank the author being able to name things.

Case-*insensitive* keys were also rejected: silently folding `Q1` and `q1` together
loses information. Rejecting the pair outright is louder and simpler.

**Consequences.** Keys sometimes require quoting in emitted YAML. `__proto__`,
`constructor`, and `prototype` remain forbidden as keys at any depth (`07 §7.3`).

---

## DR-006 — Advisory recommendations, enforced maxima

**Context.** Should over-long text be a validation finding?

**Decision.** No. Every text field has two numbers with different jobs:

- **`recommended`** — what the layout is designed around. Shown in the editor's
  counter. Produces **no diagnostic** at any length.
- **`max`** — a resource bound. Exceeding it is an `error`.

**Rejected.** An earlier design emitted a `*_OVER_SOFT` warning past the recommended
length. Withdrawn: whether a 70-unit title looks bad is the author's judgement made by
eye, and a validator that reports taste as a finding trains people to ignore findings.
The diagnostics list should contain only things that are actually wrong.

**Consequences.** No `*_OVER_SOFT` codes. The counter shows the recommendation as a
denominator and keeps counting past it without changing state; it turns red only at
`max`. Input is never truncated at either number — truncating mid-composition is
destructive with an IME.

---

## DR-007 — No document `id`; `version` not `narrative`

**Context.** The document carried `narrative: 1` as a version and `id: 01J8ZK3Q2P` as
an identifier.

**Decision.** The version key is `version`. There is no `id`.

**Rejected.** Keeping `id`. It existed for autosave keys and import de-duplication,
both of which are *application storage* concerns, not properties of a portable
document. The local store generates its own identifier and maps it to a document; the
file stays clean. An id in the file is also noise in every git diff and a weak trace
carried between people who share diagrams.

**Consequences.** `kind` is the format discriminator, and the project wrapper becomes
`kind: project` rather than a separate `narrativeProject` key. Importing the same file
twice produces two documents, which is already the specified import behaviour
(`07 §7.7`).

---

## DR-008 — Links reference slot keys, not coordinates

**Decision.** `links[].from` / `.to` name slot keys.

**Rejected.** Raw coordinate pairs (`1,1;2,2`). They break the moment a slot moves —
silently re-pointing at whatever now occupies that cell, or dangling. Keys are stable
under repositioning and a dangling key is a loud, specific error.

**Consequences.** Coordinates live on the slot, the single place they belong.

---

## DR-009 — Symbolic point positions

**Decision.** A point's `at` accepts a literal decimal or `{after: k}`, `{before: k}`,
`{center: k}` naming an interval.

**Consequences.** Retiming a set — quarters to thirds — moves dependent points
automatically instead of stranding them at stale decimals. Resolution happens once, at
validation, producing `resolvedAt`; renderers read only that. An unresolvable reference
is an error, never a silent fallback to `0`.

---

## DR-010 — Interval keys are globally unique

**Decision.** Interval keys are unique across all sets, so `{after: q1}` needs no set
qualifier.

**Rejected.** Set-qualified keys (`{after: quarters.q1}`, data nested two levels). The
only thing it buys is two sets both owning a key `q1`, which is an authoring mistake,
not a use case. It would cost: longer references everywhere, a two-level data map, and
a rewrite of every reference when a set is renamed.

**Consequences.** `data` splits into `intervals:` and `points:` sub-maps purely for
cold-read legibility, not for uniqueness — keys are unique across both.

---

## DR-011 — `coverage: complete` by default, and errors are drawn

**Context.** How does a missing quarter become impossible to overlook?

**Decision.** An interval set asserts `coverage: complete` unless it says otherwise,
meaning it must tile the axis exactly. Violations are **drawn** — hatched red bands
across gaps, cross-hatched overlaps, red pins for inverted ranges — not merely listed.

**Consequences.** Default is the stricter, louder option, because without a declaration
there is nothing to violate. Hatching is an SVG `<pattern>`, so it survives PNG
rasterization and reads in greyscale; colour is never the only channel.

---

## DR-012 — Rendering never hard-fails

**Decision.** An invalid document still draws, annotated, with an error ribbon along
the canvas edge that is included in exports.

**Rejected.** Refusing to render. A diagram that draws its own wounds teaches
immediately; one that refuses teaches nothing, and the user cannot fix a document in a
tool that will not show it.

**Consequences.** Every error diagnostic must carry a `target` mapping it to a visible
mark, or be reclassified as a warning — an error with nowhere to point is an error
nobody will find. An exported image can never be mistaken for a clean one.

---

## DR-013 — SVG only, for screen and export

**Decision.** One renderer emitting SVG, used for both the on-screen diagram and image
export. No `<foreignObject>`.

**Rejected.** HTML/CSS on screen plus `html-to-image` for export. Faster to a first
screenshot, but two render paths means every layout fix is made twice and drift is
guaranteed, and `html-to-image` fails precisely on the font and CJK cases that matter
here. `<foreignObject>` support inside serialized SVG is inconsistent and it breaks
PNG rasterization in Safari.

**Consequences.** Manual script-aware text wrapping — one well-tested utility, paid
once. Exported images are pixel-faithful for free.

---

## DR-014 — Layout is pure functions

**Decision.** `layoutThemeMap` / `layoutPlot` are pure functions of
`(document, metrics, orientation)` returning absolute geometry. The React layer maps
that to SVG elements and computes nothing.

**Consequences.** Layout is snapshot-testable without a browser. Export and screen
consume the identical layout object, which is what makes export faithful. The single
DOM dependency is cached text measurement, injected as an interface.

---

## DR-015 — Text measured in script-weighted units

**Context.** A 400-character limit means two unrelated things at once: an information
budget and a layout budget. They pull in opposite directions from the same fact about
CJK, and conveniently cancel.

**Decision.** Count grapheme clusters, weighting East-Asian wide scripts as 2.

**Rejected.** `String.length` — counts UTF-16 code units, so `👨‍👩‍👧` is 8 and `é` is 1 or
2 depending on normalization. Wrong for every purpose here. Measuring in rendered
pixels — genuinely layout-fair, but font-dependent, platform-unstable, unvalidatable
outside a browser, and unpredictable to the user.

**Consequences.** A lint rule bans `String.length` on user text. Counters must explain
themselves, or a Chinese author typing 200 characters and seeing `400/400` reads it as
a bug.

---

## DR-016 — The vertical variant is not a rotation

**Decision.** On narrow screens the plot axis maps to screen *height*, interval sets
become narrow columns, and text stays horizontal.

**Rejected.** Rotating the horizontal layout 90°. Rotated text is hard to read, and
mixing rotated Latin with vertical CJK is worse.

**Consequences.** One code path with an orientation parameter, since the axis mapping
is the only thing that swaps. Vertical is the variant where titles fit best.

---

## DR-017 — Label density ladder, then honest scrolling

**Context.** "Legible without scrolling" and "50 points on a 360px screen" cannot both
hold.

**Decision.** `labelDensity: auto` walks an explicit ladder — full → short → markers →
markers with a legend — stopping at the first level that fits. If the ladder bottoms
out, the app scrolls, shows a sticky mini-axis, and states the reason in one line.
An explicit `labelDensity` disables the ladder; the user's choice wins even when it
overflows.

**Rejected.** Silent clipping, and shrinking text below the 11px floor.

**Consequences.** Export ignores viewport constraints entirely and always renders at
the requested density and full canvas length. The trade is documented in the UI rather
than hidden.

---

## DR-018 — "Strip plus detail panel" dropped

**Decision.** Not built. The body popover survives as a supplement to a complete
diagram, never a substitute for one.

**Rejected because** the pattern cannot produce a static image containing the whole
dataset's shape, which is a hard requirement.

---

## DR-019 — `data` is a keyed map, never an array

**Decision.** `data` is a mapping keyed by frame key.

**Rejected.** Arrays. They reorder, drift out of correspondence with the frame, and
produce noisy diffs.

**Consequences.** A missing key is *incomplete*, not invalid — drafts are normal. An
extra key is an error, because a typo'd slot key is the highest-frequency authoring
bug.

---

## DR-020 — Docs are pages in the app, not a docs site

**Context.** Five documentation pages, and a requirement that every error code be
reachable in one click from its diagnostic.

**Decision.** Five routes in the same Vite build, authored as MDX compiled at build
time by `@mdx-js/rollup`. Routing is a hand-rolled `switch` on `location.pathname`.

**Rejected.** *Docusaurus / Starlight / VitePress / Nextra* — a second build, deploy
target, CSP, and token set, plus cross-origin links that break the one-click
requirement. Frameworks earn their keep at fifty pages with versioning and search.
Nextra would additionally force the app off Vite.

*Runtime markdown* (`react-markdown`) — ships a parser and needs a sanitizer, for zero
benefit on first-party content. *Hand-written `.tsx`* — no dependency, but escaping
every apostrophe and `<` across five pages of prose is a permanent tax.

*A router* — around eight flat routes, no nesting, no loaders. `wouter` is the drop-in
if nested layouts appear.

**Consequences.** Docs import from `core/`: the limits table is generated from `LIMITS`
and the error reference from the error-code registry, so a new code with no docs entry
is a build failure rather than documentation debt. Docs that import their own facts
cannot go stale. No runtime markdown parser ships, so the "no HTML is ever constructed
from document content" guarantee is untouched.

---

## DR-021 — No Vite+

**Decision.** Plain Vite.

**Rejected because** Vite+ is a toolchain, not a framework: it answers none of the
questions this project had, and there is no monorepo here to orchestrate. It also
introduces a commercial licence into a stack with none. If build or lint speed becomes
a real complaint, `rolldown-vite` and `oxlint` are individually adoptable and free.

*Re-check licensing and stability before revisiting — this moved quickly.*

---

## DR-022 — CSP ships with `style-src 'unsafe-inline'`

**Context.** Eliminating it requires routing dynamic colours through CSSOM, and engines
disagree about whether CSSOM writes fall under the policy.

**Decision.** Ship the strict directives in v1 and accept `'unsafe-inline'` on
`style-src` only. Tightening it is deferred past v2.

**Consequences.** The residual risk is near zero here: no HTML is constructed from
document content, every colour passes an allowlist before reaching a style, and
`unsafe-inline` on `style-src` grants no script execution. Settling it properly needs a
cross-browser staging matrix, which is the actual cost being deferred.

---

## DR-023 — Parse and validate run in a Worker from Phase 1

**Context.** The parse watchdog was specified alongside a Worker scheduled for Phase 5.

**Decision.** The Worker lands in Phase 1, with layout joining it in Phase 2.

**Rejected because** `parseTimeoutMs` has no teeth on the main thread — a pathological
document blocks the very loop that would fire the timer. A Worker is the only place
`terminate()` is real.

**Consequences.** Also serves maintenance: it forces `core/` to stay free of DOM
assumptions, which keeps it testable in Node.

---

## DR-024 — Phase 1 ships without a renderer

**Decision.** A complete authoring tool that cannot yet draw.

**Rationale.** A correct format and validator are what make everything after cheap, and
they are the parts that cannot be changed later without invalidating saved documents. A
half-built renderer competing for attention during Phase 1 is how a format ends up
shaped by rendering convenience.

**Consequences.** If any of Phases 2–5 requires changing the Phase 0 format, that is a
signal Phase 0 was underspecified: fix the spec and the fixtures, not the renderer.

---

## DR-025 — Deliberate dependency exclusions

**Decision.** `react`, `typescript`, `vite`, `zod`, `yaml`, `@radix-ui/react-*`,
`@mdx-js/rollup`, `vitest`. Nothing else.

**Rejected**, each for a stated reason:

| Excluded | Why |
|----------|-----|
| Graph/flow libraries | Both v1 diagrams derive position from data. A layout engine is overhead plus a major-version treadmill |
| `d3` | The math is `padding + t * length` |
| Chart libraries | Neither diagram is a chart |
| `html-to-image` and kin | See DR-013 |
| CSS-in-JS | Plain CSS with custom properties; inline styles are avoided for CSP anyway |
| Form libraries | The data form is generated from the frame and its state lives in the document store. A form library would fight that |
| i18n frameworks | A flat record with ICU patterns and a small formatter. Adopt `intl-messageformat` only if plural complexity grows past a page |
| State libraries | `useReducer` and context suffice for one immutable document. `zustand` is a drop-in later |
| `lodash`, date libraries | `structuredClone`, `Object.groupBy`, `Intl` cover it |
| Icon packages | ~24 hand-picked SVG paths, which the icon allowlist requires anyway |

**Consequences.** Adding a dependency should require naming what it replaces and what
it costs at its next major version. A client-side app that parses third-party pasted
content has real supply-chain exposure: pin exact versions, audit the lockfile in CI.

---

## DR-026 — A config document can never cause a network request

**Decision.** No remote frame refs, no `$ref`, no image URLs, no font URLs, no icon
URLs. Icons are referenced by allowlisted name only.

**Rejected.** Remote `$ref` for frame reuse — breaks portability, turns every shared
diagram into a tracking beacon, and taints the export canvas. Frame reuse is
specified instead as inlining at export time (`10`).

**Consequences.** The export canvas is never tainted, so `toBlob` cannot throw a
security error. Inline SVG and data URIs are rejected for icons too, since inline SVG
carries `<script>`, `foreignObject`, and event handlers.
