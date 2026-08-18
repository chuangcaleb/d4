# ADR-0029 — Zod is the single shape declaration

**Context.** The format was written twice: hand-written types in `core/types.ts`, and the
Zod schemas of `04 §4.2`'s shape-validate stage. Two declarations of one format drift, and
the drift is silent — the types say one thing, the parser accepts another.

**Decision.** The Zod schemas in `core/schema/` are the declaration. Format types are
`z.infer` of them. `core/types.ts` keeps only what no schema parses: `Diagnostic`,
`Severity`, `DiagnosticTarget`, `DiagnosticFix`, `ValidationResult`.

Zod covers exactly one pipeline stage. Limits, reference resolution, coverage tiling,
coordinate collisions, and unknown-key severity are hand-written either way and emit
`Diagnostic` directly. The cost of this decision is a ZodIssue → `Diagnostic` mapping
layer, which is bounded and mechanical.

**Rejected.** *Hand-rolled structural validation, no Zod.* It removes a runtime dependency
and the mapping layer, and lets every diagnostic be authored directly. It was rejected
because it puts the format back in two places — a validator and the types it claims to
produce — and because discriminated-union parsing of untrusted input is exactly what Zod
is for (DR-025 admits it for that reason).

*react-hook-form as the argument either way.* RHF takes a plain resolver function, so it
neither needs Zod nor rules it out. The form surfaces are generated from the frame
(`05 §5.5`), not from a schema walk.

**Consequences.** A format change is a schema change; the types follow with no second
edit. `CONTEXT.md` stays the naming authority — `z.infer` output must be named there, and
a schema whose inferred type contradicts the glossary is the schema's bug.
