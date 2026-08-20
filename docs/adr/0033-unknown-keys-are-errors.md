# ADR-0033 — Unknown keys are errors everywhere

**Context.** The format had three rules for one situation. An unknown key at the top level
was a warning and preserved; in `view` it was a warning and dropped; in `frame` and `data` it
was an error. DR-030's published schema mirrored none of them cleanly and listed the
divergence as deliberate.

Three rules for one concept is two rules too many, and it makes the schema an approximation
of the app rather than a statement of the format.

**Decision.** `additionalProperties: false` everywhere it can apply — top level, `meta`,
`integrity`, `view`, `frame`, frame entries, and data entries. An unknown key anywhere is an
**error**, reported as one code, `UNKNOWN_KEY`, carrying its `path`. `UNKNOWN_TOP_KEY` and
`VIEW_UNKNOWN_KEY` retire into it.

**`data` itself is the exception, and structurally so.** Its properties are author-chosen
frame keys, so closing it would reject every valid document. What `01 §1.1` called "unknown
keys inside `data`" is `DATA_ORPHAN` — a key with no matching frame entry — which is
cross-field and has **no JSON Schema expression at all**. It stays out of contract, checked
in-app.

There is **no extension escape hatch** — no `x-` prefix, no `extensions` object. Extending d4
means adding entries to `frame` and `data`, which is what those groups are for. A new format
key is a format change, and `version` gates it.

Unknown keys are **dropped in-app**, announced loudly in the pre-import summary
(`07 §7.7`). This destroys nothing, because **the app never writes back to an imported
file** — export is always save-as, and the operating system owns it from there. The original
on disk is untouched.

**Rejected.** *Preserving unknown keys in an `UnknownKeys` side-channel so round-trips lose
nothing.* Attractive, and it was the previous behaviour. Rejected because "preserved but
invalid" is a state that has to be explained, plumbed through every stage, and serialized
back out — carrying weight for a scenario the file system already handles. The user's file
still exists; that is the round trip that matters.

*A reserved `x-` namespace, as OpenAPI has.* An extension surface with no landing spot sounds
hostile, but the surface d4 offers extenders is `frame` and `data`, not new top-level keys —
and `UNKNOWN_KEY` is more useful meaning "you typo'd `vew`" than meaning "this might be
someone's extension."

**Consequences.** `UnknownKeys` retires from `CONTEXT.md`. `$schema` and `preset` are known
optional top-level keys and never trigger `UNKNOWN_KEY` — `preset` is reserved now, unused
until Phase 5, so that shipping presets does not force a `version` bump.

`z.toJSONSchema`'s successor here needs no special handling: TypeBox emits
`additionalProperties: false` as a plain object option.

Because unknown keys are in-contract errors, DR-034 makes them refuse to render. That is the
hard failure this change exists to produce.
