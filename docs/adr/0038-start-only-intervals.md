# ADR-0038 — Intervals declare only where they start

**Context.** An interval carried `range: [start, end]`, and four of the six error marks in
`06 §6.4` existed purely to police the relationship between those ranges: `SET_GAP`,
`SET_OVERLAP`, `SET_HEAD_UNCOVERED`, `SET_TAIL_UNCOVERED`. None is expressible in JSON
Schema — there is no vocabulary for "these ranges tile `[0,1]` exactly." Under DR-031 that is
four rules the normative contract cannot state, about the format's most structural
relationship.

DR-034 named this review as the lever: making an illegal state *unrepresentable* moves a rule
from the cross-field side to the contract side, or removes it entirely.

**Decision.** An interval declares only `at`, the position where it starts. Sort by `at`; each
interval ends where the next begins; the last ends at `1`.

```yaml
intervals:
  h1: { at: 0,   label: "First Half" }
  h2: { at: 0.5, label: "Second Half" }
```

Gaps and overlaps become **impossible to express**. `SET_GAP`, `SET_OVERLAP` and
`SET_TAIL_UNCOVERED` are not moved into the contract — they cease to exist.
`INTERVAL_RANGE_INVALID` collapses to a bounds check (`minimum: 0`, `exclusiveMaximum: 1`),
which is schema-expressible, so DR-034's one genuinely awkward seam — a single code with an
in-contract half and a cross-field half — closes.

`coverage` retires. Start-only intervals cannot have holes, so `complete` is not a default but
the only possibility, and `sparse` is unrepresentable. DR-011's position becomes structural
rather than declared.

The term stays **interval**, not boundary: `0`–`0.25` is the first quarter, a span, and `at`
names where that span begins.

**Rejected.** *Keeping `range` and enforcing tiling cross-field.* The status quo, and it
leaves the format's spine outside its own contract.

*Calling these boundaries and modelling the axis as a list of cut points.* It is the same data
and a worse noun — the thing an author names, labels, and fills with `data` is the span, not
the cut.

**Consequences.** `SET_HEAD_UNCOVERED` **survives**, and this is worth stating because it is
easy to assume otherwise: intervals starting at `0.25` still leave `0`–`0.25` uncovered.
Requiring a position at `0` is expressible — trivially so once intervals are a mapping
(`required: ["0"]`) — so the contract states it and the editor flags it. It does **not** refuse
to render: DR-039 puts it on the exception list, because an author who has sketched act two
before act one is unfinished, not wrong. The hatched band stays, per DR-011.

File order stops carrying meaning inside a set. Canonical serialization (`01 §1.5`) sorts a
set's intervals numerically by `at`.

Duplicate `at` within a set becomes a new cross-field check — two intervals starting at the
same position means one of zero width. DR-044 explains why this was not bought off with
position-keyed mappings.

Position expressions (DR-009) all still resolve: `{after: k}` is the next interval's `at`, or
`1` for the last; `{before: k}` is `k`'s own `at`; `{center: k}` is the midpoint of the derived
span. Nothing in `03` depended on an authored `end`.

`view.emptyEntries: hide` still occupies an interval's span, and the reason gets stronger: a
span is now defined by its neighbours, so omitting one would silently re-time every interval
after it. Hiding is a drawing decision, never a retiming.
