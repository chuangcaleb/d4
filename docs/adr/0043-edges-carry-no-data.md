# ADR-0043 — Nodes and edges: an edge is an unordered pair and nothing else

**Context.** A map's slots carried `type` (a reference into a reusable `slotTypes` table),
`shape`, `color`, `description`, and `expectUnlinked`. A link carried `from`, `to`, `relation`
(free text, used as the line label), `label` ("optional display override of `relation`"),
`style`, and `arrow`.

Several of those were cross-field or self-cancelling. `type` had to resolve against
`slotTypes` — `SLOT_TYPE_UNKNOWN`. `relation` and `label` were two free-text fields where one
was declared the fallback of the other. `expectUnlinked` existed only to silence
`SLOT_UNLINKED`, an `info`-severity nudge about something that is the author's prerogative.
`arrow: forward | back` is defined entirely by an ordering that a relation line does not have:
a contrary is a contrary in both directions.

**Decision.** `slots` becomes `nodes`, `links` becomes `edges`, and an edge is an **unordered
pair of node keys and nothing else**.

```yaml
frame:
  nodes:
    thesis: { label: "Thesis", at: [1, 1] }
    anti:   { label: "Antithesis", at: [4, 1] }
  edges:
    - [thesis, anti]
```

Schema shape: `prefixItems` of two key strings, `minItems`/`maxItems: 2`, inner
`uniqueItems: true`, outer `uniqueItems: true`.

Deleted outright: `slotTypes`, `type`, `shape`, `description`, `expectUnlinked`, `relation`,
edge `label`, `style`, `arrow`, and — per DR-045's colour deferral — every `color` field.

A frame entry, in both kinds, is now exactly: identity (its mapping key), `label`, position,
and `icon`.

**Rejected.** *`nodes` + `edges` versus keeping `slots` + `links`.* `slot` earned its keep — it
named a positioned hole you fill from `data`, which is the frame/data split in one word, and
`node` does not carry that. Taken anyway because `edges` without `nodes` is half a metaphor and
mixing the two vocabularies is worse than either. The lost sense moves into `CONTEXT.md` prose.
The metaphor is cartographic, not graph-theoretic — `nodes`/`edges` claims nothing about
traversal or connectivity, which suits a symbolised territory.

*A delimited pair key* (`links: { "thesis|anti": {} }`), to buy uniqueness from mapping keys.
**Structurally impossible**, and worth recording so it is not proposed again: DR-005's key
grammar is loose — `KEY_INVALID` fires only on empty, control characters, newline, and edge
whitespace — so `|`, `.`, `/`, and `,` are all legal inside a node key. No delimiter is safe.
Any shape that composes two user keys into one string is permanently unavailable.

*An adjacency mapping* (`edges: { thesis: [anti, notThesis] }`). Makes same-direction duplicates
impossible, but reversed ones still slip through, and it implies a direction this record just
deleted.

*Keeping `relation` as a typed vocabulary.* It never was one — `contrary` and `contradiction`
are free text, so it bought no semantics the schema or the renderer could use. The distinction
it named now rides `label`, which is where it always actually rode.

**Consequences.** Four diagnostics retire: `SLOT_TYPE_UNKNOWN` (no table to miss),
`SLOT_UNLINKED` (author's prerogative), `LINK_DUPLICATE`, and `LINK_SELF`. `RELATION_TOO_LONG`
is not among them — DR-036 already folded it into `TEXT_TOO_LONG`; deleting `relation` simply
removes one of that code's subjects.

`LINK_SELF` retires **into the contract**, not into nothing: inner `uniqueItems` makes
`[thesis, thesis]` unrepresentable. Exact duplicate pairs go the same way via outer
`uniqueItems`.

**Reversed-pair duplicates are not checked at all.** 2020-12 has no comparator between array
items, so canonicalising an unordered pair into sorted order is inexpressible, and every
alternative shape fails the same way. Rather than keep a lone cross-field check for it, the
check is dropped: it warned about a harmless double-drawn line and was the last survivor of a
code this record deletes.

`SLOT_COORD_COLLISION` — two nodes sharing `at` — stays **permanently cross-field**. Keying
nodes by coordinate would fix it and is unavailable, because DR-008 requires edges to name
stable node keys, which coordinates are not. One permanently out-of-contract rule per kind is
an acceptable floor.

`icon` survives the colour purge deliberately. It is content, not styling: an anchor beside
"Hook" reads in greyscale and after PNG rasterisation, and `06`'s never-displaces-text rule
already contains it. `07`'s colour-token allowlist goes unreferenced; its glyph allowlist
stays.
