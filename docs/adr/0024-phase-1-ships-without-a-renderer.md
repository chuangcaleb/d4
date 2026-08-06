# ADR-0024 — Phase 1 ships without a renderer

**Decision.** A complete authoring tool that cannot yet draw.

**Rationale.** A correct format and validator are what make everything after cheap, and
they are the parts that cannot be changed later without invalidating saved documents. A
half-built renderer competing for attention during Phase 1 is how a format ends up
shaped by rendering convenience.

**Consequences.** If any of Phases 2–5 requires changing the Phase 0 format, that is a
signal Phase 0 was underspecified: fix the spec and the fixtures, not the renderer.
