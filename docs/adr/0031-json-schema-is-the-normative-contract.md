# ADR-0031 — The published JSON Schema is the normative contract

**Context.** DR-030 published a JSON Schema *generated* from Zod, and named three places
where the editor and the app deliberately disagree. That inverts the priority the project
actually wants. Most documents are hand-authored — YAML by people, JSON by machines — and
read by an editor long before they reach this app. The contract those authors validate
against should be the definition of the format, not a lossy projection of one.

DR-030's rejection of hand-authored JSON Schema rested on two facts that no longer hold:
that Zod had to be the runtime validator, and that the schema could only cover a quarter of
the rules. Cross-field validation has since moved out of the schema layer entirely
(DR-034), and the runtime validator is now ajv (DR-035).

**Decision.** `d4.schema.json` — JSON Schema draft 2020-12 — is the normative declaration of
the format. Everything else concedes to it.

- **TypeBox** authors it, as a **devDependency** (`typebox@1.x`, ESM, TS 6). It is a schema
  *builder*, not a validation library: the object it produces is real JSON Schema, and
  `JSON.stringify` emits it clean.
- **Types** are `Static<typeof T>`. Not `json-schema-to-typescript`; in a TypeBox-authored
  pipeline the two run in opposite directions and only one is needed.
- **ajv** validates. **Zod is deleted.**

Three authoring constraints follow from what TypeBox and the editor actually do, and they
are not stylistic:

1. **`$schema` must be passed explicitly.** TypeBox never emits it, and
   `yaml-language-server` silently falls back to draft-07 semantics when it is absent — no
   diagnostic, `unevaluatedProperties` and `prefixItems` quietly ignored. A test asserts the
   emitted artifact carries it.
2. **`kind` is discriminated with `allOf` of `if`/`then`, not a union.** `T.Union` emits
   `anyOf` and there is no `oneOf` builder, so a malformed `theme-map` would report failures
   against the `plot-structure` branch as well. On the primary surface that is the
   difference between a usable schema and an unusable one. `if`/`then`/`else` and
   `dependentRequired` are standard 2020-12 and honoured by both ajv and the editor.
3. **The shared entry shape is inlined**, via `T.Module` rather than `T.Cyclic`'s `$defs`.
   `learning-records/0001` confirms the editor resolves TypeBox's bare `$id`/`$ref` form
   correctly, so this is a readability preference and freely reversible — a published
   contract that reads top-to-bottom is kinder to the humans and third-party tools that
   consume it, and `T.Cyclic` is the wrong API to reach for on acyclic data.

**Rejected.** *Keeping Zod as the source and generating the schema* (DR-029 + DR-030). It
survived only while Zod was also the runtime validator. Once ajv holds that job, Zod is a
build-time codegen step whose output can silently lose information: `z.toJSONSchema()` drops
`.refine()` and `.brand()` with no error and no annotation, so a rule could vanish from the
contract and leave a green build behind. A generation step that fails loudly is a tool; one
that fails silently is a liability.

*Hand-authoring the JSON Schema as raw JSON.* Honest, and what DR-030 named as the
alternative — but authoring 2020-12 by hand is materially worse than authoring it in
TypeScript, and it forfeits type inference. TypeBox is the option DR-030 did not know about.

**Consequences.** DR-029 and DR-030 are superseded. DR-025's runtime budget drops from eight
dependencies to seven: `zod` leaves, and ajv enters as a devDependency (DR-035), so nothing
replaces it at runtime.

The published artifact is versioned by the format's single integer `version` and lives at
`/v1/d4.schema.json`. **No semver.** Preset names are deliberately *not* enumerated in the
schema — typed `string`, resolved in-app — precisely so that adding a preset never moves the
artifact and never needs a version at all.

The schema URL is a build-time constant, emitted verbatim so canonical serialization stays
deterministic: `./d4.schema.json` until the app is deployed, then
`https://d4.chuangcaleb.com/v1/d4.schema.json`. A relative path derived from the document's
own location would make identical documents serialize to different bytes.
