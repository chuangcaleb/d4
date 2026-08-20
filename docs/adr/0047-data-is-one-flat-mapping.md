# ADR-0047 — `data` is one flat mapping in all kinds, and the key index is built once

**Context.** The timeline's `data` split into `intervals:` and `points:` sub-maps. DR-010 is
explicit that this was "purely for cold-read legibility, not for uniqueness" — interval and point
keys are already unique across both, and `KEY_DUPLICATE` covers a collision between them.

The map's `data` was already flat. So the format's most-used surface — the one DR-037 calls the
95% workflow — had two shapes for one job.

**Decision.** `data` is one flat mapping keyed by frame key, identically in both kinds:

```yaml
data:
  q1:  { title: "Ordinary world, cracking" }
  fpp: { title: "The letter arrives", body: "…" }
```

**Rejected.** *Keeping the sub-maps for cold-read legibility.* The stated benefit is real but
thin, and it comes with a failure mode: put an interval's data under `points:` and it is an
orphan for a reason that has nothing to do with the key being wrong. A shape that can be
*correct-but-misfiled* is worse than one that cannot.

**Consequences.** Gathering the legal key set is now a **traversal, not a lookup**: interval keys
sit one level inside each interval set, point keys and node keys sit at the top of their
collections. `DATA_ORPHAN` and `KEY_DUPLICATE` walk two shapes.

That is solved in memory rather than in the format. Validation builds a flat index once — `key →
entry reference` — after which every orphan, duplicate, and reference check is a lookup. This is
DR-009's pattern applied to keys instead of positions: resolve once, and let everything
downstream read only the derived value. The alternative was reshaping the frame into a
discriminated list of typed children so that every key sat at one depth, which DR-044 rejects on
its own merits.

`data` remains the one object not closed by `additionalProperties: false` (DR-033), except in
preset artifacts where DR-046 closes it.
