# ADR-0041 — One self-contained schema artifact per kind, and no `$ref` between artifacts

**Context.** DR-031 published a single `d4.schema.json` and discriminated `kind` inside it with
`allOf` of `if`/`then`, specifically to stop a malformed document reporting failures against
the wrong kind's branch. That works, but it makes one artifact carry both kinds, so every
consumer of either reads both — and DR-037 left per-preset schemas open, which would have
multiplied branches inside the same file.

Two facts, established by research rather than assumption, shape what is possible:

- **No content-based schema selection exists.** yaml-language-server and
  vscode-json-languageservice select by URI glob, modeline, or inline `$schema` — never by
  reading the document body. The one exception is hardcoded Kubernetes `apiVersion`/`kind`
  detection, not parameterisable. A custom schema provider would mean shipping a VS Code
  extension.
- **Cross-artifact `$ref` is asymmetric.** yaml-language-server *does* resolve a relative
  `$ref` against the schema's own base URI, over HTTP and over `file:`. ajv never fetches: refs
  resolve against `$id` and are looked up in its own registry only, and standalone codegen
  cannot use `compileAsync`. This is spec-conformant (2020-12 core §8.2.3, §9.1.2).

**Decision.** One **self-contained** artifact per kind. No umbrella, no router, no `$ref`
between artifacts.

- `d4.map.schema.json`, `d4.timeline.schema.json`
- `d4.<kind>.<preset>.schema.json` for presets (DR-046)

Each artifact pins its own `kind` with `const`. Naming is flat, dot-separated, lowercase,
kebab-case inside a segment, and the URI path matches the filename exactly:
`/v1/d4.timeline.schema.json`. The `d4.` prefix is kept even though the host already namespaces
the URI, because DR-032's offline story is a consumer *vendoring the file beside their
documents*, where it is a bare filename in someone else's folder.

The author points the modeline at the kind — and at the preset or variant — they are writing.
Switching is a single path-segment edit.

**Rejected.** *A thin umbrella that `$ref`s the two kind artifacts*, to get content-based
auto-detection of `kind`. Genuinely available — the research says the editor would resolve it —
and rejected because it buys auto-detection the author does not need (they choose a kind before
they write anything) at the cost of a three-file set that must ship together, a CI gate proving
the refs resolve, an explicit `$id` per artifact for ajv's registry, and a failure mode where a
half-vendored set surfaces as a generic no-content diagnostic because yaml-language-server
swallows a missing sibling. Fragment refs into nested subschemas are also broken upstream, so
any such ref would have to target whole files.

*An umbrella that inlines both kinds.* Removes the ref risk and reintroduces exactly the drift
DR-031 deleted Zod to avoid.

*Deriving the kind from the document by structure.* Impossible: a blank frame is valid in both
kinds, so `frame: {}` sniffs as neither.

**Consequences.** DR-031's second authoring constraint — discriminate `kind` with `allOf` of
`if`/`then`, never `T.Union` — loses its subject. No artifact contains more than one kind, so
there is nothing to discriminate. The constraint is superseded, not wrong.

`kind` **stays in the document** even though the artifact already pins it. Three reasons: a
blank frame makes structural detection impossible, so the app needs it to choose a parser; the
`const` turns a document pointed at the wrong artifact into one crisp error instead of an
unknown-key spray against every key in the file; and it keeps a document self-describing when
the modeline is gone — pasted into the app, or handed over as JSON, which DR-032 makes
first-class.

There is no `d4.schema.json`. A consumer handed a document of unknown kind reads `kind` and
picks the artifact, which is the same work the umbrella would have done, done once.
