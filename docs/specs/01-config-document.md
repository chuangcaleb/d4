# 01 — Config Document

One document = one diagram. Rationale for the shape of this format: DR-001 to DR-007,
DR-019. For what makes it *normative*: DR-031, DR-032, DR-033.

## 1.1 Top level

```yaml
$schema: https://d4.chuangcaleb.com/v1/d4.timeline.schema.json   # optional — DR-048
version: 1                    # format version, integer, required
kind: timeline                # map | timeline, required
meta:
  title: "Act II theme tension"
  author: ""                  # optional
  locale: en                  # BCP-47, drives collation + wrapping defaults
  notes: ""                   # optional
  createdAt: 2026-07-31T00:00:00Z
  updatedAt: 2026-07-31T00:00:00Z
integrity:                    # optional, all fields optional, kind-dependent
  nodeCount: 8                # map
  edgeCount: 6                # map
  intervalSetCount: 3         # timeline
  intervalCount: 14           # timeline, total across all sets
  pointCount: 7               # timeline
  dataEntryCount: 12          # both kinds, filled entries only
preset: four-opposition-corners   # optional, names a published frame-only document
frame:                        # what the diagram asserts   — 02 / 03
view:                         # how it is drawn, optional  — 02 / 03
data:                         # what it says               — 02 / 03
```

| Key | Rule |
|-----|------|
| `$schema` | Optional. URL of the published JSON Schema for this kind, as an inline property — the sole attachment mechanism (DR-048). A known key, never `UNKNOWN_KEY` (DR-031, DR-041) |
| `version` | Bump only on breaking change. Greater than supported → refuse import, show version, offer read-only raw view |
| `kind` | `map` or `timeline`. Selects the artifact and the renderer. Stays in the document even though each artifact pins it with `const` (DR-041) |
| `meta` | All fields optional. `locale` drives segmentation, collation, number formatting. Timestamps are **strings**, `format: date-time` (DR-032) |
| `integrity` | Self-asserted counts. Mismatch is a **warning** with the delta shown. Generated on export, never required on import |
| `preset` | Optional. Names a published frame-only d4 document. A known key, typed `string` in the base artifact and pinned by `const` in a preset artifact. Reserved now, unused until Phase 5, so shipping presets never forces a `version` bump (DR-033, DR-046) |
| `frame` | Optional — a blank frame is valid, and a preset document omits it entirely |
| `view` | Optional and fully defaulted. Fully in contract: an out-of-range value **refuses** (DR-045) |
| `data` | Optional. One flat mapping keyed by frame key, in both kinds (DR-047) |

**Unknown keys are errors everywhere.** `additionalProperties: false` applies at the top
level, in `meta`, `integrity`, `view`, `frame`, and every frame and data entry. One code,
`UNKNOWN_KEY`, carrying its `path` (DR-033).

`data` is the sole exception, and structurally so: its properties are author-chosen frame
keys, so closing it would reject every valid document. A `data` key with no matching frame
entry is `DATA_ORPHAN` — cross-field, and outside the contract except in a preset document
(DR-037, DR-046).

There is **no extension escape hatch** — no `x-` prefix, no `extensions` object. Extending
d4 means adding entries to `frame` and `data`, which is what those groups are for. A new
format key is a format change, and `version` gates it.

Unknown keys are dropped in memory and announced in the pre-import summary (`07 §7.7`). That
destroys nothing, because **the app never writes back to an imported file** — export is
always save-as. The original on disk is untouched (DR-033).

There is no document `id` — the local store keys documents itself (DR-007).

### The published schema is the contract

`d4.<kind>.schema.json` — JSON Schema draft 2020-12 — is the **normative declaration of the
format**. Everything else concedes to it (DR-031). It is not a lossy projection of this app's
behaviour; where the two could disagree, the app is wrong.

- **One self-contained artifact per kind**: `d4.map.schema.json`,
  `d4.timeline.schema.json`, plus `d4.<kind>.<preset>.schema.json` per preset. No umbrella,
  no router, no `$ref` between artifacts, and no `d4.schema.json` (DR-041).
- Each artifact pins its own `kind` with `const`, so a document pointed at the wrong
  artifact yields one crisp error instead of an unknown-key spray.
- A document attaches it with an **inline `$schema` property**, in YAML and JSON alike — it
  is a real property, not a comment, so it survives the JSON projection intact. One
  mechanism, no modeline (DR-048). An editor then validates with no configuration.
- The contract states **every rule it can express**, which is wider than the set that stops
  the renderer. A squiggle in an editor blocks nothing, so withholding a rule would throw
  away a free warning on the primary authoring surface (DR-039). Which violations refuse:
  `04 §4.1`.

A consumer handed a document of unknown kind reads `kind` and picks the artifact. Structural
detection is impossible — a blank frame is valid in both kinds, so `frame: {}` sniffs as
neither.

Everything cross-field — reference resolution, coordinate collisions, `DATA_ORPHAN`,
`integrity`, NFC normalization — has no JSON Schema expression and is checked here only. A
file can satisfy the contract and still carry errors (`04 §4.3`).

### The JSON data model and the d4 YAML profile

A document is valid **iff its JSON projection validates** (DR-032). YAML is a restricted
surface syntax with a lossless mapping onto that model; spec examples stay in YAML because
people read them.

The **d4 YAML profile** is the subset that maps losslessly. Beyond the anchors, aliases,
merge keys and custom tags already rejected by `07 §7.3`, these are
`YAML_PROFILE_VIOLATION`:

- Non-string mapping keys (`1: foo`, `true: foo`)
- Duplicate mapping keys — YAML says error, many parsers say last-wins
- Multi-document streams (`---` separated)
- `.inf`, `-.inf`, `.nan` — no JSON representation exists

Three consequences of the model:

- **Timestamps are strings**, `format: date-time`. The YAML 1.2 **core schema** is pinned by
  name, which is what stops `createdAt` resolving to a Date and `on`/`yes`/`off` resolving
  as YAML 1.1 booleans.
- **Numbers are parse-permissive and emit-canonical.** Any YAML-legal finite number is
  accepted; §1.5 cl. 7 governs output.
- **Explicit `null` on an optional scalar is accepted as absent.** `label: null` is a
  reasonable thing to write; punishing it teaches nothing. Emission still omits empty
  optionals rather than writing `null`.

### Casing

**Format keys are camelCase. Enum values are kebab-case. Matching is exact.** There is no
case-insensitive fallback, because a schema cannot express one: `emptyentries` is an unknown
key, not a near-miss to be helpfully corrected (DR-032). Kebab-case format keys are therefore
forbidden, which is a real constraint given that YAML authors reach for them naturally.

## 1.2 The three groups

| Group | Answers | Keyed by | Required |
|-------|---------|----------|----------|
| `frame` | What entries exist, where, related how | — declares entries | No — blank is valid |
| `view` | How it is drawn | nothing — flat knobs | No |
| `data` | What each entry says | frame key | No |

Dividing rule: **a field belongs in `view` if changing it can never change what the diagram
asserts.** `nodeWidth` cannot. Nor can `ticks`, which is why the axis moved wholesale into
`view` — gridlines are decoration, and intervals carry the structure (DR-003, DR-045).

`frame` carries entry metadata only, never content (DR-002):

```yaml
frame: { points: { spp: { label: "Second Pinch Point", at: 0.625 } } }
data:  { spp: { title: "Gary finds his mentor was murdered" } }
```

The groups stay separate because of the shape of the work. The common workflow is filling in
the `data` of a frame someone else defined; merging the two would put `label`, `at` and
`icon` in front of an author on every entry, every time, for a task that touches none of
them (DR-037).

### Presets

A **preset** defines `frame` and nothing else. A referencing document supplies `data` and
`view` freely, with no merge and no precedence rules, because there is nothing to collide
with — `frame` inside a preset document is `UNKNOWN_KEY` (DR-046):

```yaml
$schema: https://d4.chuangcaleb.com/v1/d4.map.four-opposition-corners.schema.json
version: 1
kind: map
preset: four-opposition-corners
data:
  thesis: { title: "Loyalty above all" }
```

Each preset is published as a real d4 document at `/v1/presets/<name>.d4.yaml`, and its
schema artifact is generated from that document at build time. The preset artifact closes
`data` over exactly that preset's keys, so an editor completes real keys and an orphan is a
schema error.

Every one of those keys is **known but optional — never `required`**. The artifact enumerates
them in `properties` and sets `additionalProperties: false`; it emits no `required` array. An
empty `data` against a preset is the normal starting state, and a missing key is *incomplete*,
not invalid (DR-019). Closing `data` buys completion and orphan detection; it must not turn a
blank template into a schema error on its first line.

A preset's **key set is immutable**. Cosmetic edits (label wording, `icon`) and additive
edits (a new key) happen in place; a **rename or removal** is a **new preset name**, never a
new version of an old one. v1 ships no presets — every v1 document describes its `frame` in
full.

## 1.3 Shared frame entry fields

A frame entry is exactly identity, `label`, position, and `icon` (DR-043):

```yaml
spp:                      # the mapping key IS the entry's key — not a `key:` field
  label: ""               # optional. Always overrides key for display
  at: 0.625               # position — kind-dependent, 02 / 03
  icon: null              # optional, allowlisted name only — 07
```

**Rendered name is `label ?? key`**, one string, always drawn (DR-004).

Every frame collection is a mapping keyed by the entry's identity, with position as a field
(DR-044). Two exceptions, both genuinely ordered, both lists: `intervalSets`, because
stacking order is semantic and JSON member order is not; and `edges`, because an edge has no
identity to key on.

Retired from the entry: `key` as a field, `description`, `color`, `type`, `shape`,
`expectUnlinked`. All colour configuration is deferred to a later phase (DR-045).

Short keys are a convenience for writing data, not a requirement:

```yaml
data:
  spp: { title: "Gary finds his mentor was murdered" }
  "Second Pinch Point": { title: "..." }      # equally legal
```

### Key grammar

NFC-normalized, non-empty, no control characters, no newlines, no leading or trailing
whitespace, within the absurdity cap. Case-sensitive. Two keys in one collection differing
only by case → `KEY_DUPLICATE_FOLD` (DR-005).

The grammar is deliberately **loose**: `|`, `.`, `/` and `,` are all legal inside a key. Two
consequences follow permanently. No shape may compose two keys into one delimited string —
which is why an edge is a two-element array and not a `"a|b"` mapping key (DR-043). And
`Diagnostic.path` must stay an array, never a dotted string (DR-035).

NFC normalization has no JSON Schema vocabulary and stays **out of contract**, enforced
in-app on the same shelf as reference resolution (DR-032).

`__proto__`, `constructor`, `prototype` are forbidden at any depth (`07 §7.3`).

## 1.4 Shared data entry fields

```yaml
spp:
  title: "Gary finds his mentor was murdered"
  body: >-
    Folded block scalar, so it wraps readably in markdown and produces
    clean git diffs. Never rendered on the diagram.
```

- Both fields optional. An empty entry is legal.
- Missing key → **incomplete**, not invalid. Drafts are normal (DR-019). Renders per
  `view.emptyEntries`.
- Key not in `frame` → `DATA_ORPHAN`.
- No other user fields in v1. Per-entry style overrides are roadmap.
- One uniform absurdity cap on every string, 4096 code points, published as `maxLength` and
  enforced as `TEXT_TOO_LONG`. No per-field limit, no recommended length, and no counter
  (DR-036).

## 1.5 Canonical serialization

Deterministic, so git diffs stay minimal and the YAML reads well in markdown.

1. Key order **fixed** by spec. Never alphabetical, never insertion order. Top level:
   `$schema, version, kind, meta, integrity, preset, frame, view, data`.
2. Collection order: interval mappings sort **numerically by `at`**; `intervalSets` and
   `edges` preserve authored order; every other identity-keyed mapping emits in authored key
   order (DR-044).
3. 2-space indent, no tabs, no document start marker, and **no comments** — `$schema` is a
   real property, so nothing needs to ride in a comment (DR-048).
4. Scalars unquoted unless YAML requires it. Double quotes when needed, never single.
5. `body` as a folded block scalar `>-` when it contains a newline or exceeds 60 characters.
6. Empty optional fields **omitted**, never emitted as `null` — even though `null` is
   accepted on input (§1.1).
7. **No anchors, aliases, merge keys, or custom tags** — emitted or accepted.
8. Positions as decimals, ≤ 3 fraction digits, no trailing zeros, no exponent.
9. Trailing newline, LF only.
10. Round-trip: `parse(serialize(parse(x))) === parse(x)` and
    `serialize(parse(serialize(d))) === serialize(d)`. Golden-file tested.

### Attaching the schema

The schema URL is a **build-time constant, emitted verbatim**: `./d4.timeline.schema.json`
until the app is deployed, then `https://d4.chuangcaleb.com/v1/d4.timeline.schema.json`. A
path derived from the document's own location would make identical documents serialize to
different bytes (DR-031).

A **relative** `$schema` resolves against the **document's own directory**, not the workspace
root, so a consumer can vendor the artifact beside their documents and validate fully
offline — which is why the filename keeps its `d4.` prefix even though the host already
namespaces the URI (DR-041).

`$schema` stays **optional**. A document pasted into the app, or handed over as JSON
interchange, is valid whether or not anyone recorded where its schema lives — which is also
why `kind` and `preset` stay in the document rather than being regexed out of a URI
(DR-046, DR-048).

Nothing stops a consumer pointing an editor at the artifact by URI glob or by a
`# yaml-language-server:` modeline of their own. The format no longer specifies one.

JSON export uses the same key order and is a mechanical transform of the same in-memory
document. JSON interchange is first-class, not a fallback: inline `$schema` is a real
property, so it survives the projection intact.

### Markdown data projection

The `data` mapping alone can be emitted for documentation. A projection, not a valid
document:

````markdown
```d4-data preset=four-act-quarters
spp:
  title: Gary finds his mentor was murdered
```
````

The future code-block renderer resolves `preset=` against the published preset documents
(`10`). Not a valid import target in v1.
