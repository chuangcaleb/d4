# ADR-0012 — Rendering never hard-fails

**Decision.** An invalid document still draws, annotated, with an error ribbon along
the canvas edge that is included in exports.

**Rejected.** Refusing to render. A diagram that draws its own wounds teaches
immediately; one that refuses teaches nothing, and the user cannot fix a document in a
tool that will not show it.

**Consequences.** Every error diagnostic must carry a `target` mapping it to a visible
mark, or be reclassified as a warning — an error with nowhere to point is an error
nobody will find. An exported image can never be mistaken for a clean one.
