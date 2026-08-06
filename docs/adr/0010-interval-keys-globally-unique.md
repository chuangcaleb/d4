# ADR-0010 — Interval keys are globally unique

**Decision.** Interval keys are unique across all sets, so `{after: q1}` needs no set
qualifier.

**Rejected.** Set-qualified keys (`{after: quarters.q1}`, data nested two levels). The
only thing it buys is two sets both owning a key `q1`, which is an authoring mistake,
not a use case. It would cost: longer references everywhere, a two-level data map, and
a rewrite of every reference when a set is renamed.

**Consequences.** `data` splits into `intervals:` and `points:` sub-maps purely for
cold-read legibility, not for uniqueness — keys are unique across both.
