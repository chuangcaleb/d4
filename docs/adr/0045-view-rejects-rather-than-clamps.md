# ADR-0045 — `view` rejects out-of-range values, and the axis moves into `view`

**Context.** `02 §2.2` and `03 §3.2` both say out-of-range `view` values are "clamped with a
warning, never rejected" — `VIEW_VALUE_CLAMPED`. That prose is **already stale**: `CONTEXT.md
§12.7` logged `VIEW_VALUE_CLAMPED` → `VIEW_VALUE_OUT_OF_RANGE` under DR-031, on the grounds that
`view` bounds are published and therefore rejected. The specs and `04 §4.3`'s table never caught
up, so the format currently states both rules.

This record settles it as a decision rather than a side effect of a rename, and extends it to
the case that forced the question.

The forcing case was `axis.ticks`. `03 §3.2` split the axis deliberately — `frame.axis.ticks`
asserts where gridlines are, `view.tickFormat` renders them — but gridlines are decoration:
intervals carry the structure, and `25%` and `0.25` are the same tick. Moving `ticks` to `view`
is right, and it immediately collides with the clamp rule, because a tick at `1.4` has no
nearest sane value.

**Decision.** Out-of-range `view` values **reject**. Every numeric bound in `view` becomes a
schema `minimum`/`maximum`, so the whole of `view` moves in-contract and hard-fails under
DR-034. `VIEW_VALUE_OUT_OF_RANGE` is the only code; the clamp behaviour is gone, not renamed.

`axis.ticks` moves to `view.ticks`. With nothing left in it, `frame.axis` is deleted — DR-028
already emptied it once.

**Rejected.** *Keeping the clamp and leaving `view` bounds out of the schema.* The status quo,
and it leaves the app quietly more permissive than the contract it publishes — the exact
asymmetry DR-031 exists to remove.

*Clamping dimensions but rejecting ticks*, so each key keeps the behaviour that suits it. Two
regimes inside one group, distinguishable only by knowing which key you are looking at.

**Consequences.** `trackHeight: 200` used to draw you a diagram at 160. Now it shows the
read-only raw view. That is the honest outcome — a clamp silently draws a diagram the author
did not specify — and the editor catches it before the app is ever involved, which is the whole
point of DR-031.

The clamp rule is **deleted** from `02 §2.2`, `03 §3.2`, and `04 §4.3`'s table rather than
reworded. It was written for dimensions, where a nearest sane value exists; it was never true of
ticks. `04 §4.3` also still lists the seven `*_TOO_LONG` codes and `UNKNOWN_TOP_KEY` /
`VIEW_UNKNOWN_KEY`, all retired by DR-036 and DR-033 — that table needs a full pass in the specs
handoff, not a patch.

`canvasBreadth: null` stays nullable. DR-032 already accepts explicit `null` on an optional
scalar as absent, so this is consistent rather than an exception.

`AXIS_TICK_INVALID` needs no special handling: bounds and count are both plain schema
constraints, and a tick outside `[0,1]` is wrong rather than unfinished (DR-039).

**All colour configuration is deferred** with the same stroke, for a later phase: node `color`,
interval-set `color`, and `slotTypes`' colour role (DR-043). `07`'s colour-token allowlist goes
unreferenced meanwhile.

`view` is **out of scope for Phases 0 and 1**. These decisions govern the spec; they do not put
work in the early phases. `09` is unaffected.
