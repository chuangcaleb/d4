# ADR-0030 — The published contract is a JSON Schema, generated from Zod

**Context.** A document is a file people edit in an editor, not only in this app. The
authoring loop that matters is VS Code with the file open: unknown key underlined, `kind`
and `coverage` autocompleted, a typo in `emptyEntries` caught before the file is ever
opened here. That needs a JSON Schema published at a stable URL, which nothing in the
specs provided.

**Decision.** Ship a JSON Schema as a first-class artifact, **generated** from the Zod
schemas with `z.toJSONSchema()` (DR-029 stands: Zod is still the single declaration). The
generated file is committed, and CI regenerates and diffs it, so a schema change cannot
land without the artifact moving with it.

Documents opt in to editor validation with `$schema`, a known optional top-level key, and
the YAML serializer emits the `# yaml-language-server: $schema=...` header that makes it
work with no editor configuration.

**What the schema carries — and what it cannot.** The published schema is the *shape and
vocabulary*: required keys, enums, types, coordinate and range bounds, count caps. Of the
codes in `04 §4.3`, roughly a quarter have a JSON Schema equivalent. The rest are
cross-field or cross-collection — coverage tiling, reference resolution, coordinate
collisions, case-fold duplicates, `integrity` deltas — and JSON Schema has no vocabulary
for them at all.

Three deliberate divergences, so the editor never contradicts the app:

- **Unknown keys.** The schema permits them at the top level and inside `view`, because the
  app permits them there (a warning, `01 §1.1`). It forbids them inside `frame` and `data`,
  which the app treats as an error.
- **`view` bounds are not constrained.** The app clamps an out-of-range `view` value and
  warns (`07 §7.1`); a schema can only reject. Publishing `minimum`/`maximum` here would
  make an editor shout about something the app quietly fixes.
- **Text maxima are absent.** They are measured in text units, and JSON Schema `maxLength`
  counts UTF-16 code units (DR-015). A close-but-wrong bound is worse than none.

**Rejected.** *Hand-authoring the JSON Schema as the source of truth,* with `ajv` at
runtime and types generated from the schema. It makes the interoperable artifact primary,
which is the honest expression of the goal. Rejected because JSON Schema cannot express the
majority of this format's rules, so it would be the source of truth for a quarter of the
validation while the rest lived elsewhere — and authoring in JSON Schema is materially
worse than authoring in Zod for the part it does cover.

*Deriving the schema at runtime instead of committing it.* The artifact needs a URL and a
version; a build-time file has both.

The URL itself is not chosen: hosting is undecided (DR-027), so the specs write
`<schema-url>`. The artifact's path and filename are fixed — `v1/d4.schema.json` — so only
the origin is outstanding, and nothing waits on it.

**Consequences.** `$schema` is a format key: it is allowed, preserved, round-tripped, and
never triggers `UNKNOWN_TOP_KEY`. The schema URL is versioned alongside `version`, so a
format bump publishes a new schema rather than mutating the old one.

The editor and the app disagree about *completeness*, by design: a file can satisfy the
published schema and still carry errors here. That is the price of the interoperability,
and it is documented rather than papered over.
