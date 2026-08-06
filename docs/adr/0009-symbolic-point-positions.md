# ADR-0009 — Symbolic point positions

**Decision.** A point's `at` accepts a literal decimal or `{after: k}`, `{before: k}`,
`{center: k}` naming an interval.

**Consequences.** Retiming a set — quarters to thirds — moves dependent points
automatically instead of stranding them at stale decimals. Resolution happens once, at
validation, producing `resolvedAt`; renderers read only that. An unresolvable reference
is an error, never a silent fallback to `0`.
