# ADR-0028 — `axis.direction`, `render`, and the project wrapper are removed

**Context.** Three format features were specified before anything was built, and none
survived contact with the author who would use them.

**Decision.** All three are cut from v1.

`axis.direction` was intended as a visual switch — which side of the axis the labels sit
on. It was specified instead as an assertion about the order narrative time runs
(`08 §8.4`, DR-003's own example), which pulled in axis mirroring, bidi interaction, and a
second layout path, for a feature nobody had asked to reverse. The axis now runs `0 → 1`
and that is the whole of it. Label side is `view.pointRail`, which already exists.

`render: false` let an author declare an entry and then suppress its drawing. An entry
nobody wants drawn is an entry nobody should declare: delete it. `view.emptyEntries`
already covers the real case — an entry that exists but has no content yet — and it
covers it without a per-entry flag that every renderer and validator has to honour.

The **project wrapper** (`kind: project`, `documents`, `LIMITS.projectDocuments`) held
several documents in one file. It was never written by hand, and one document per file is
what makes a document portable in the first place. Multi-document handling belongs to the
local store, not the format.

**Rejected.** Keeping `axis.direction` as a `view` field. It would be the honest place for
it, but the author's need was label placement, and `pointRail` is already that field. A
second way to say the same thing is worse than no way.

**Consequences.** DR-003 and DR-007 are append-only and still argue from these features:
DR-003's dividing-rule example is `axis.direction`, and DR-007 mentions the project
wrapper as a consequence. Both records stand as written; the rule DR-003 states is
unaffected, and `01 §1.2` now illustrates it with `axis.ticks`.

Removing a format key is only free before anything ships. It is free now: nothing has
been released, and the schemas that would have encoded these do not exist yet.
