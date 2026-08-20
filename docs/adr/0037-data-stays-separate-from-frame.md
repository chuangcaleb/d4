# ADR-0037 — `data` stays separate from `frame`

**Context.** `DATA_ORPHAN` — a `data` key naming no frame entry — is cross-field, and no JSON
Schema can express it: there is no vocabulary for referencing sibling instance data. Under
DR-031 that is conspicuous, because it is a rule the normative contract cannot state.

There is a way to make it unexpressible-because-impossible rather than unexpressible-because-
unsupported: merge the two groups, so each frame entry carries its own `title` and `body`. An
orphan then has nowhere to exist. It is the same move as making illegal states unrepresentable
elsewhere, applied to the format's spine.

**Decision.** The three groups stand. `data` remains a thin keyed map, separate from `frame`,
as DR-002 and DR-003 have it.

The reason is the shape of the actual work. The overwhelmingly common workflow is filling in
the `data` of a frame someone else defined — a preset, or a frame authored once and reused.
That surface should look something (maybe not exactly) like this:

```yaml
data:
  q1: { title: "..." }
  q2: { title: "..." }
```

Merging would put `label`, `icon`, `color`, and `at` in front of an author on every entry,
every time, for a task that touches none of them. The separation is not an abstraction for
its own sake — it is what keeps the authoring surface the size of the job.

**Rejected.** *Merging `data` into `frame` entries.* Recorded here rather than left implicit,
because it is a genuinely appealing idea that will occur to someone again: it deletes an
entire diagnostic class, removes a whole group from the format, and makes the contract more
complete. It loses to the authoring experience of the 95% case.

*Per-frame generated schemas*, which would make orphans in-contract by generating a schema
whose `data` properties are exactly one frame's keys — with real editor completion of actual
slot keys. Not rejected outright, but it cannot be the general answer: DR-035 removes runtime
schema compilation, so this only works where the frame is known at build time. That is
precisely the preset case, and it stays open as an option for presets specifically.

**Consequences.** `DATA_ORPHAN` stays **out of contract**, checked in-app, rendered as a
diagnostic under DR-034's cross-field half.

`data` is the one object in the format that is not closed by `additionalProperties: false`
(DR-033), and this record is why.
