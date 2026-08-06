# ADR-0005 — Loose key grammar, case-fold collisions rejected

**Context.** `^[a-z0-9][a-z0-9_-]{0,31}$` cannot express `"Second Pinch Point"`, which
DR-004 requires.

**Decision.** A key is any NFC-normalized non-empty string with no control characters,
no newlines, and no leading or trailing whitespace, within the shared name maximum.
Case-sensitive. Two keys in one collection differing only by case are an **error**
(`KEY_DUPLICATE_FOLD`).

**Rejected.** Staying lowercase-only, which was originally chosen so YAML never needs
quoting. Quoting is a serializer concern and the canonical serializer already handles
it; that convenience does not outrank the author being able to name things.

Case-*insensitive* keys were also rejected: silently folding `Q1` and `q1` together
loses information. Rejecting the pair outright is louder and simpler.

**Consequences.** Keys sometimes require quoting in emitted YAML. `__proto__`,
`constructor`, and `prototype` remain forbidden as keys at any depth (`07 §7.3`).
