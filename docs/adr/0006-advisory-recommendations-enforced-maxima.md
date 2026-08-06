# ADR-0006 — Advisory recommendations, enforced maxima

**Context.** Should over-long text be a validation finding?

**Decision.** No. Every text field has two numbers with different jobs:

- **`recommended`** — what the layout is designed around. Shown in the editor's
  counter. Produces **no diagnostic** at any length.
- **`max`** — a resource bound. Exceeding it is an `error`.

**Rejected.** An earlier design emitted a `*_OVER_SOFT` warning past the recommended
length. Withdrawn: whether a 70-unit title looks bad is the author's judgement made by
eye, and a validator that reports taste as a finding trains people to ignore findings.
The diagnostics list should contain only things that are actually wrong.

**Consequences.** No `*_OVER_SOFT` codes. The counter shows the recommendation as a
denominator and keeps counting past it without changing state; it turns red only at
`max`. Input is never truncated at either number — truncating mid-composition is
destructive with an IME.
