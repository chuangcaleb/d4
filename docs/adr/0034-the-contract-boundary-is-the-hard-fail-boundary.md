# ADR-0034 — The contract boundary is the hard-fail boundary

**Context.** DR-012 said rendering never hard-fails: an invalid document draws itself
annotated, because a tool that refuses to show you your document teaches you nothing. That
reasoning is still right for most of what "invalid" means here.

But once the published schema is the normative contract (DR-031), "invalid" splits into two
different things, and they do not deserve the same treatment. A document with an unknown key
or a wrong enum value has failed the *contract* — the editor already refused it before the
app ever saw it. A document whose intervals leave a gap has satisfied the contract and failed
a rule the contract cannot express.

**Decision.** One rule, stated as a sentence a consumer can hold in their head:

> **If the published schema rejects it, this app refuses it.**

**Schema-invalid** — shape, vocabulary, unknown keys (DR-033), enums, types, bounds — refuses
to render, and offers the read-only raw view. This is the behaviour `01 §1.1` already
specifies for an unsupported `version`; it is a gate the format already had, applied to a
second class of failure.

**App-invalid** — coverage tiling, reference resolution, coordinate collisions,
`DATA_ORPHAN`, `integrity` deltas, case-fold duplicates — renders annotated, exactly as
DR-012 says. DR-011 stands, `06 §6.4`'s error marks stand, the error ribbon stands, and the
requirement that every error carry a `target` stands for this set.

**Rejected.** *Reversing DR-012 outright*, so that any error refuses. It sounds like the
stricter, more principled position, and it deletes an enormous amount for nothing: `06 §6.4`
in full, the error-mark layer in the draw order, red-X link stubs, DR-011's whole rationale,
the `target` requirement, the a11y rule that marks use hatching rather than colour, and two
Phase deliverables. Checked against the actual contents of the error-mark table — `SET_GAP`,
`SET_OVERLAP`, `SET_HEAD_UNCOVERED`, `SET_TAIL_UNCOVERED`, `POINT_OUT_OF_AXIS`, missing-slot
stubs — **every one is cross-field**. Full reversal would demolish the machinery and hard-fail
almost nothing extra.

*Leaving everything advisory.* The status quo, and it leaves the app quietly more permissive
than the contract it publishes.

**Consequences.** `04 §4.6`'s "validation output is advisory state, never a gate on input"
becomes false for the in-contract set and needs rewording rather than deleting.

`INTERVAL_RANGE_INVALID` splits: its bounds half is in-contract and refuses; its `start >=
end` half stays cross-field and keeps its red pin. One code, two behaviours — the only
genuinely awkward seam this creates, and a candidate for cleanup if the data-structure review
retires ranges in favour of start-only intervals.

The line is not fixed forever. Making an illegal state *unrepresentable* moves a rule from
the cross-field side to the contract side — or removes it entirely. That is the lever the
data-structure review exists to pull.
