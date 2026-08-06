# ADR-0008 — Links reference slot keys, not coordinates

**Decision.** `links[].from` / `.to` name slot keys.

**Rejected.** Raw coordinate pairs (`1,1;2,2`). They break the moment a slot moves —
silently re-pointing at whatever now occupies that cell, or dangling. Keys are stable
under repositioning and a dangling key is a loud, specific error.

**Consequences.** Coordinates live on the slot, the single place they belong.
