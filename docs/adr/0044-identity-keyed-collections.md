# ADR-0044 — Frame collections are identity-keyed mappings, except the two that are ordered

**Context.** Frame collections were arrays of objects carrying a `key` field. That makes
`KEY_DUPLICATE` cross-field — `uniqueItems` compares whole objects and there is no "unique by
property" — and it makes `data` correspond to a list by convention rather than by shape, which
is the drift DR-019 already rejected for `data` itself.

DR-038's start-only intervals raised a sharper version: with only one number per interval, the
interval could be keyed on its **position**, making duplicate positions unrepresentable.

**Decision.** Every frame collection is a mapping keyed by the entry's **identity**, with
position as a field:

```yaml
frame:
  intervalSets:
    - label: "Halves"
      intervals:
        h1: { at: 0,   label: "First Half" }
        h2: { at: 0.5, label: "Second Half" }
  points:
    hook: { at: 0.02, label: "Hook", icon: anchor }
    fpp:  { at: { after: h1 } }
```

Two exceptions, both genuinely ordered, both lists:

- **`intervalSets`** — sets stack in declaration order (`03 §3.4`), and DR-032 makes JSON the
  data model, where object member order is **not** semantic.
- **`edges`** — an edge has no identity to key on (DR-043).

An interval set is **anonymous**: `{label?, intervals}`, with no `key`.

**Rejected.** *Position-keyed intervals* (`"0.25": { key: act2 }`), which is where this review
started. It bought three in-contract rules: position uniqueness, head coverage
(`required: ["0"]`), and non-empty (`minProperties: 1`). DR-039 keeps all three in the contract
but makes the latter two non-blocking, so the differentiating gain is position uniqueness
alone — bought at the price of intervals being
the format's only collection with **two** identities, since `data` and `{after: k}` need
something stable across retiming and a position is not that (DR-009). It also needed a
numeric-range regex (`^(0(\.\d{1,4})?|1(\.0{1,4})?)$`) doing a number's job.

Decisively, the asymmetry is unfixable: **points cannot be position-keyed at all**, because
`at` may be `{after: h1}`, which is not a number and cannot be a mapping key. So position-keying
buys one cross-field check and gives up uniformity permanently.

*A discriminated list of typed frame children* — `[{type: interval-set, children: {...}},
{type: points, children: {...}}]` — so every key sits at one depth. "Exactly one points group"
*is* expressible (`contains` with `maxContains: 1`), and point keys stay mapping keys, so the
shape is sound. Rejected because the map frame cannot follow it: `edges` have no keys, so they
do not fit a `children`-keyed group, and the timeline frame would become a discriminated list
while the map frame stayed named collections. Uniform key location within one kind, paid for
with structural divergence between the two, plus `frame.points` becoming "find the item whose
`type` is points" at every renderer touch point.

*A list of single-key mappings* — `- halves: {label, intervals}` — to get keying and ordering
at once. It buys the *look* of a mapping with the *guarantees* of a list: `- halves:` twice is
two valid items, so set-key uniqueness stays cross-field anyway. It also needs
`minProperties: 1, maxProperties: 1` to say "exactly one key", an invariant `Static<>` cannot
express, and `Object.entries(item)[0]` at every access.

*Keying interval sets at all*, by mapping or by field. Nothing references a set: `data` keys are
interval keys, `{after: k}` names an interval (DR-010 made interval keys globally unique
precisely so no set qualifier is needed), and edges are a different kind. A key that exists but
cannot be used in `data` is worse than no key — every other key in the format is a `data` key,
so an author who writes `halves:` will reasonably try `data: { halves: … }` and get
`DATA_ORPHAN` for following the pattern. If a set ever needs referencing — the roadmap's
per-entry `style` map is the plausible case — that is a new field then.

**Consequences.** `KEY_DUPLICATE` becomes in-contract *within* a collection. It stays
cross-field where it crosses collections: interval keys unique across sets (DR-010), and keys
unique between intervals and points.

`key` disappears as a field everywhere in the frame. `CONTEXT.md §12.1`'s `key` row now
describes a mapping key, not a property.

Duplicate `at` within an interval set is a new cross-field check — two intervals starting at the
same position means one of zero width. It reuses the slot `INTERVAL_RANGE_INVALID` vacated when
DR-038 collapsed it to a bounds check.

Diagnostics targeting an interval set address it by index — `["frame", "intervalSets", 1]` —
which is legal because `Diagnostic.path` is an array (DR-035).

Canonical serialization (`01 §1.5`): interval mappings sort numerically by `at`, `intervalSets`
and `edges` preserve authored order, and identity-keyed mappings emit in authored key order.
