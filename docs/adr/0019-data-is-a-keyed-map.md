# ADR-0019 — `data` is a keyed map, never an array

**Decision.** `data` is a mapping keyed by frame key.

**Rejected.** Arrays. They reorder, drift out of correspondence with the frame, and
produce noisy diffs.

**Consequences.** A missing key is *incomplete*, not invalid — drafts are normal. An
extra key is an error, because a typo'd slot key is the highest-frequency authoring
bug.
