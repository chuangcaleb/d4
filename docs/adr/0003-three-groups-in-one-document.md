# ADR-0003 — Three groups in one document

**Context.** Two groups or three? Together in one file, or separate?

**Decision.** Three groups — `frame`, `view`, `data` — always shipped together in one
document.

The dividing rule for `view`: **a field belongs in `view` if changing it can never
change what the diagram asserts** — only how legible or attractive that assertion is.
`slotWidth` cannot change an assertion; `axis.direction` reverses the claimed order of
narrative time, so it stays in `frame`.

**Rejected.** *Separate files.* `data` alone cannot be validated, rendered, or diffed —
its keys and validity are defined entirely by `frame`. Splitting makes the invalid
state unobservable until rejoined, the opposite of failing loudly. Portability requires
one file with no resolution step.

*Pulling per-entry `color`/`icon` into `view` too.* This would key a third map by frame
key, so adding a slot touches two groups and deleting one leaves an orphan needing a
whole `VIEW_ORPHAN` diagnostic class. The split is drawn at **keyed vs unkeyed**:
`view` holds only the ~12 document-wide knobs keyed by nothing, where hoisting costs
zero. Per-entry visual fields stay with their entry.

**Consequences.** `view` is optional and fully defaulted; unknown keys inside it are
warnings, not errors, so a knob from a newer version never invalidates a document.
Nothing in `view` can produce an error diagnostic — property-tested. Three groups map
onto three UI surfaces, one each.
