# ADR-0001 — `frame`, `view`, `data`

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
`tick`. `schema`, `template`, and `layout` are reserved words (`CONTEXT.md §12.6`).
