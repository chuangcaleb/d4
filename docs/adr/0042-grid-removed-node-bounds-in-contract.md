# ADR-0042 — `frame.grid` is removed; node bounds move into the contract

**Context.** The map frame declared `grid: {cols, rows}`, each `1..10`, and every node's
`at: [col, row]` had to fall inside it — `SLOT_OUT_OF_GRID`. That check is cross-field: it
compares an entry against a sibling declaration, which JSON Schema has no vocabulary for.

`grid` was also the only thing in the frame that existed purely to be violated. It asserted no
content, positioned nothing, and rendered as nothing — `02` already says the grid may be sparse
and that empty cells draw as nothing, not as empty boxes.

**Decision.** `grid` is removed. Canvas bounds are implicit: `cols = max(col)`, `rows =
max(row)` across the frame's nodes.

`at` carries its own bounds instead — `integer`, `minimum: 1`, `maximum: 10` per axis — which
is a plain schema constraint. `SLOT_OUT_OF_GRID` retires, and the `1..10` cap it used to
enforce survives as contract rather than as a cross-field comparison.

**Rejected.** *Keeping `grid` as an assertion of intent*, so that a coordinate outside it is a
loud error. The appeal is real: an explicit grid documents the shape the author had in mind.
But it buys that documentation at the price of a rule the editor cannot check, and the shape is
recoverable by looking at the nodes.

**Consequences.** A diagnostic moves from cross-field to contract *and* the frame gets smaller
— the only change in this batch that does both.

Two real losses, named rather than glossed:

- **A typo widens the canvas silently.** `at: [9, 1]` in a three-column map used to be an
  error; now it is a nine-column map with a lot of empty space. Bounded by the `1..10` cap, so
  the worst case is a 10×10 canvas, and DR-036's absurdity cap covers the rest.
- **No deliberate trailing or interior whitespace.** An empty row or column can no longer be
  declared as breathing room. `view.padding` covers the outer case; an interior gutter is not
  expressible, and would be a `view` concern if it is ever wanted.

The `1..10` bound and `at`'s integer type together cap a map at 100 nodes, which is a fact
worth carrying into `07`'s limits rather than a separate cap.
