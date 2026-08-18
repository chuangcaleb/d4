# 01 — Config Document

One document = one diagram. Rationale for the shape of this format: `13` DR-001 to
DR-007, DR-019.

## 1.1 Top level

```yaml
# yaml-language-server: $schema=<schema-url>/v1/d4.schema.json   # DR-030
version: 1                    # format version, integer, required
kind: theme-map               # theme-map | plot-structure, required
meta:
  title: "Act II theme tension"
  author: ""                  # optional
  locale: en                  # BCP-47, drives collation + wrapping defaults
  notes: ""                   # optional
  createdAt: 2026-07-31T00:00:00Z
  updatedAt: 2026-07-31T00:00:00Z
integrity:                    # optional, all fields optional, kind-dependent
  slotCount: 8                # theme-map
  linkCount: 6                # theme-map
  intervalSetCount: 3         # plot-structure
  intervalCount: 14           # plot-structure, total across all sets
  pointCount: 7               # plot-structure
  dataEntryCount: 12          # both kinds, filled entries only
frame:                        # what the diagram asserts   — 02 / 03
view:                         # how it is drawn, optional  — 02 / 03
data:                         # what it says               — 02 / 03
```

| Key | Rule |
|-----|------|
| `$schema` | Optional. URL of the published JSON Schema (DR-030). Never `UNKNOWN_TOP_KEY`; preserved on round-trip |
| `version` | Bump only on breaking change. Greater than supported → refuse import, show version, offer read-only raw view |
| `kind` | Discriminator. Selects the Zod schema and the renderer |
| `meta` | All fields optional. `locale` drives segmentation, collation, number formatting |
| `integrity` | Self-asserted counts. Mismatch is a **warning** with the delta shown. Generated on export, never required on import |
| `frame` | Required. Unknown keys inside → **error** |
| `view` | Optional and fully defaulted. Unknown keys inside → **warning**, dropped |
| `data` | Optional. Unknown keys inside → **error** |

Unknown top-level keys are a warning and are preserved on round-trip.

### Editor validation

The published JSON Schema (DR-030) gives any editor the shape and the vocabulary: required
keys, enums, coordinate bounds, count caps. YAML documents carry the
`# yaml-language-server: $schema=` header, JSON documents a `$schema` property, and both
then validate with no editor configuration.

The schema is deliberately **more permissive** than this app: it permits unknown top-level
and `view` keys, does not constrain `view` dimensions (the app clamps, a schema can only
reject), and omits text maxima (measured in text units, which `maxLength` cannot count).
Everything cross-field — tiling, references, collisions, `integrity` — has no JSON Schema
expression at all. A file can satisfy the schema and still carry errors here.

There is no document `id` — the local store keys documents itself (DR-007).

## 1.2 The three groups

| Group | Answers | Keyed by | Required |
|-------|---------|----------|----------|
| `frame` | What slots exist, where, related how | — declares entries | Yes |
| `view` | How it is drawn | nothing — flat knobs | No |
| `data` | What each slot says | frame key | No |

Dividing rule: **a field belongs in `view` if changing it can never change what the
diagram asserts.** `slotWidth` cannot; `axis.ticks` declares where the gridlines *are*,
so it stays in `frame` (DR-003).

`frame` carries slot metadata only, never content (DR-002):

```yaml
frame: { key: spp, label: "Second Pinch Point", at: [2, 3] }
data:  { spp: { title: "Gary finds his mentor was murdered" } }
```

## 1.3 Shared frame entry fields

Every slot, interval, and point:

```yaml
key: spp                  # required, unique within its collection
label: ""                 # optional. Always overrides key for display
description: ""           # optional, authoring guidance. Shown in the data
                          # form as help text; NEVER rendered
icon: null                # optional, allowlisted name only — 07
color: null               # optional, allowlisted token or #hex — 07
```

**Rendered name is `label ?? key`**, one string, always drawn (DR-004).

Short keys are a convenience for writing data, not a requirement:

```yaml
data:
  spp: { title: "Gary finds his mentor was murdered" }
  "Second Pinch Point": { title: "..." }      # equally legal
```

### Key grammar

NFC-normalized, non-empty, no control characters, no newlines, no leading or trailing
whitespace, within `LIMITS.text.key.max`. Case-sensitive. Two keys in one collection
differing only by case → error `KEY_DUPLICATE_FOLD` (DR-005).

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
- Missing key → **incomplete**, not invalid. Renders per `view.emptyEntries`.
- Extra key not in `frame` → **error**.
- No other user fields in v1. Per-entry style overrides are roadmap.

## 1.5 Canonical serialization

Deterministic, so git diffs stay minimal and the YAML reads well in markdown.

1. Key order **fixed** by spec, then frame declaration order for entries. Never
   alphabetical, never insertion order. Top level:
   `$schema, version, kind, meta, integrity, frame, view, data`.
2. 2-space indent, no tabs, no document start marker. One leading comment, the
   `# yaml-language-server: $schema=` header, so an exported file validates in an editor
   on open (DR-030). The only comment ever emitted.
3. Scalars unquoted unless YAML requires it. Double quotes when needed, never single.
4. `body` as a folded block scalar `>-` when over 60 units or containing a newline.
5. Empty optional fields **omitted**, never emitted as `null`.
6. **No anchors, aliases, merge keys, or custom tags** — emitted or accepted.
7. Axis positions as decimals, ≤ 4 fraction digits, no trailing zeros, no exponent.
8. Trailing newline, LF only.
9. Round-trip: `parse(serialize(parse(x))) === parse(x)` and
   `serialize(parse(serialize(d))) === serialize(d)`. Golden-file tested.

JSON export uses the same key order and is a mechanical transform of the same in-memory
document. YAML is the human format, JSON the interchange format. Both import.

### Markdown data projection

The `data` map alone can be emitted for documentation. A projection, not a valid
document:

````markdown
```narrative-data frame=quarters-v1
spp:
  title: Gary finds his mentor was murdered
```
````

The future code-block renderer resolves `frame=` against a registry (`10`). Not a valid
import target in v1.
