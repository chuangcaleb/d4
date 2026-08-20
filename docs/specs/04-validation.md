# 04 — Validation

## 4.1 Severity and blocking

Two independent axes. **Severity** says how loud a finding is. **Blocking** says whether the
renderer runs at all — and it is decided by the contract, not by severity (DR-039).

| Severity | Meaning | Blocks export |
|----------|---------|---------------|
| **error** | Structurally invalid or self-contradictory | Blocks "verified" YAML/JSON export. Image export allowed, with the error ribbon |
| **warning** | Suspicious but coherent | No |
| **info** | Incompleteness, expected while drafting | No |

Blocking is one sentence a consumer can hold in their head (DR-034):

> If the published schema rejects it, this app refuses it.

| Contract status | Behaviour |
|-----------------|-----------|
| **Out of contract** | Renders **annotated**. Tiling, reference resolution, coordinate collisions, `DATA_ORPHAN`, `integrity` deltas, case-fold duplicates. DR-012 and DR-011 stand in full: the error marks, the ribbon, and the requirement that every error carry a `target` all apply to this set |
| **In contract** | **Refuses to render.** Offers the read-only raw view — the behaviour `01 §1.1` already specifies for an unsupported `version`, applied to a second class of failure |
| **In contract, on the exception list** | Renders **annotated**, despite being schema-invalid. A closed, named list (below) |

The contract states **every rule it can express**, which is a wider set than the rules that
stop the renderer (DR-039). A schema violation in an editor blocks nothing — it is a
squiggle on the line, and the file still saves, parses, and renders. Withholding a rule from
the schema would throw away a free warning on the primary authoring surface to protect a
behaviour only the app exhibits.

### The exception list

The test is **wrong versus unfinished**. Unfinished renders; wrong refuses.

| Violation | Schema | Code | App |
|-----------|--------|------|-----|
| Interval set with no intervals | `minProperties: 1` | `SET_EMPTY` | draws, warning |

**The author sees this as a schema error and the app shows it as a warning**, and the
asymmetry is deliberate: editor severity is not per-keyword configurable in
yaml-language-server, so the violation is red in VS Code and yellow here. Red where it costs
nothing, yellow where it would cost the diagram.

The list is closed. Any addition is a new decision record.

`SET_HEAD_UNCOVERED` behaves the same way — draws, `error` severity, hatched band — but
reaches it by the cross-field route: with intervals identity-keyed (DR-044), "some interval
has `at: 0`" has no 2020-12 expression, so the rule cannot be in the contract and needs no
exception.

Text length produces **no diagnostic below the absurdity cap**, at any threshold, anywhere
(DR-036). There is no `recommended` value and no counter. The diagnostics list contains only
things that are wrong.

## 4.2 Pipeline

```
raw text
  → size gate           07 §7.2 — bytes, before parse
  → safe parse          07 §7.3 — YAML profile, no anchors, no custom tags
  → contract validate   precompiled ajv standalone validator, one artifact per kind
  → key index           DR-047 — flat `key → entry`, built once
  → limit validate      07 §7.1 — collection counts
  → reference resolve   point `at` → resolvedAt, edge endpoints
  → cross-field         coordinate collisions, orphans, cross-collection keys, integrity
  → sanitize            icons, numbers (07 §7.4)
  → view defaults       merge over defaults
  → Document            immutable, carries `diagnostics: Diagnostic[]`
```

Three stages abort: the size gate, the parse, and **contract validate** — unless every
violation it found is on the exception list. Nothing downstream is meaningful against a
document whose shape the contract rejected.

Unknown keys are **errors, not dropped survivors** (DR-033), so no stage strips them. What
is dropped in memory is announced in the pre-import summary, and nothing is lost, because
the app never writes back to an imported file.

Every stage after the gate accumulates diagnostics and continues where possible. The key
index is built once and every orphan, duplicate, and reference check reads it rather than
re-traversing (DR-047).

```ts
type Severity = 'error' | 'warning' | 'info';

type Diagnostic = {
  code: string;                 // stable, e.g. 'DATA_ORPHAN'
  severity: Severity;
  blocking: boolean;            // in contract and not on the exception list
  message: string;              // localized
  path: (string | number)[];    // ['frame','intervalSets',1,'intervals','q3']
  pointer: string;              // dotted path for display
  target?:
    | { kind: 'node'; key: string }
    | { kind: 'edge'; pair: [string, string] }
    | { kind: 'interval'; key: string }
    | { kind: 'set'; index: number }
    | { kind: 'point'; key: string }
    | { kind: 'axisRange'; from: number; to: number };
  fix?: { label: string; apply: (d: Document) => Document };
};
```

`path` stays an **array**, never a dotted or JSON-Pointer string: `data` keys may contain `.`
and `/` under the loose key grammar (DR-005, DR-035). A set has no key, so its target is its
index (DR-044).

Every error must carry a `target` or be reclassified as a warning — an error with nowhere to
point is an error nobody will find.

ajv's own errors are **mapped onto the codes below**, never handed to `ajv-i18n`
(no Hebrew, no Hindi, no `unevaluatedProperties` message). Classification keys on ajv's
`schemaPath`, which is stable because the schema is generated by our own build, and each row
carries a severity and a blocking flag. Implementation is a table, not new machinery
(DR-035, DR-039).

## 4.3 Error codes

`Contract` says whether the published schema can express the rule. `Blocks` says whether the
document refuses to render.

### Document

| Code | Severity | Contract | Blocks | Trigger |
|------|----------|----------|--------|---------|
| `SIZE_EXCEEDED` | error | no | yes | Byte, line, or count cap breached (`07`). No JSON Schema vocabulary for document size |
| `PARSE_FAILED` | error | no | yes | Malformed YAML/JSON |
| `UNSAFE_YAML_FEATURE` | error | no | yes | Anchor, alias, merge key, or custom tag |
| `YAML_PROFILE_VIOLATION` | error | no | yes | Outside the d4 YAML profile: non-string key, duplicate key, multi-document stream, `.inf`/`.nan` (DR-032) |
| `VERSION_UNSUPPORTED` | error | yes | yes | `version` greater than supported. Pinned by `const` |
| `KIND_UNKNOWN` | error | yes | yes | `kind` not recognised, or not the kind the artifact pins (DR-041) |
| `PRESET_UNKNOWN` | error | preset artifact only | preset artifact only | `preset` names no published preset. Pinned by `const` in a preset artifact; a plain `string` in the base artifact, resolved in-app, so preset names never move the published contract (DR-031, DR-046) |
| `UNKNOWN_KEY` | error | yes | yes | Unrecognised key anywhere. `additionalProperties: false` on every object but `data` (DR-033). Never fires on `$schema` or `preset` |
| `TEXT_TOO_LONG` | error | yes | yes | Any string past the single absurdity cap, 4096 code points, published as `maxLength` (DR-036) |
| `VIEW_VALUE_OUT_OF_RANGE` | error | yes | yes | Any `view` value outside its published bound. Not clamped (DR-045) |
| `INTEGRITY_MISMATCH` | warning | no | no | `integrity` counts disagree with actual |

### Keys and data

| Code | Severity | Contract | Blocks | Trigger |
|------|----------|----------|--------|---------|
| `KEY_INVALID` | error | yes | yes | Empty, control chars, newline, or edge whitespace (`01 §1.3`) |
| `KEY_DUPLICATE` | error | no | no | Same key in two collections — interval versus point, across kinds of entry. Within one collection it is **unrepresentable**: keys are mapping keys, and a repeated one is `YAML_PROFILE_VIOLATION` (DR-032, DR-044) |
| `KEY_DUPLICATE_FOLD` | error | no | no | Two keys differing only by case. Casefolding has no schema vocabulary |
| `INTERVAL_KEY_DUPLICATE` | error | no | no | Interval key reused across sets (DR-010) |
| `DATA_ORPHAN` | error | preset only | preset only | `data` key with no matching frame entry. `data` is the one object not closed (DR-037); a **preset** artifact closes it over that preset's keys — `properties` plus `additionalProperties: false`, and **no `required`** — so an orphan there is schema-invalid and refuses, while an unfilled key stays legal (DR-046) |
| `DATA_MISSING` | info | no | no | Frame entry with no `data` entry. Out of contract in **every** artifact: a preset closes `data` but sets no `required`, so an unfilled key is never a schema error (DR-019, DR-046) |

### Map

| Code | Severity | Contract | Blocks | Trigger |
|------|----------|----------|--------|---------|
| `NODE_AT_OUT_OF_RANGE` | error | yes | yes | A coordinate outside `integer, 1..10`. Replaces `SLOT_OUT_OF_GRID`: there is no grid to fall outside, only `at`'s own bounds (DR-042) |
| `NODE_COORD_COLLISION` | error | no | no | Two nodes share an `at`. **Permanently** cross-field — keying nodes by coordinate would express it and is unavailable, because edges must name stable keys (DR-008, DR-043) |
| `EDGE_UNKNOWN_NODE` | error | no | no | An edge names a key that is not a node |

An edge pointing at itself, and an exact duplicate pair, are unrepresentable — inner and
outer `uniqueItems` (DR-043). A **reversed** duplicate is not checked at all: 2020-12 has no
comparator between array items, so canonicalising an unordered pair is inexpressible, and
the check is dropped rather than kept as a lone cross-field survivor.

### Timeline

| Code | Severity | Contract | Blocks | Trigger |
|------|----------|----------|--------|---------|
| `INTERVAL_RANGE_INVALID` | error | yes | yes | `at` outside `minimum: 0, exclusiveMaximum: 1` |
| `INTERVAL_RANGE_INVALID` | error | no | no | Two intervals in one set share an `at` — one of zero width (DR-044) |
| `SET_HEAD_UNCOVERED` | error | no | no | No interval starts at `0`. Draws with a hatched band; unfinished, not wrong (DR-011, DR-039) |
| `SET_EMPTY` | warning | yes | **no** | Interval set with no intervals. `minProperties: 1`, and the exception list's one entry (DR-039) |
| `POINT_UNRESOLVED` | error | no | no | `at` references no interval |
| `POINT_OUT_OF_AXIS` | error | no | no | *Resolved* position outside `[0,1]`. A literal `at` is bounds-checked in contract; a derived one cannot be |
| `POINT_COINCIDENT` | info | no | no | Two or more points at the same resolved position |
| `AXIS_TICK_INVALID` | error | yes | yes | A `view.ticks` entry outside `[0,1]`, or more than `LIMITS.axisTicks`. Bounds and count are both plain schema constraints, and a tick at `1.4` is wrong rather than unfinished (DR-045) |

One code carries two rows on purpose. `INTERVAL_RANGE_INVALID`'s bounds half is a schema
constraint and refuses; its shared-`at` half is cross-field and draws.

### Retired

Do not reintroduce these. `SET_GAP`, `SET_OVERLAP`, `SET_TAIL_UNCOVERED` — unrepresentable
under start-only intervals (DR-038). `SLOT_OUT_OF_GRID` — no grid (DR-042).
`SLOT_TYPE_UNKNOWN`, `SLOT_UNLINKED`, `LINK_DUPLICATE`, `LINK_SELF` — no type table, the
author's prerogative, or moved into the contract (DR-043). The seven `*_TOO_LONG` codes —
folded into `TEXT_TOO_LONG` (DR-036). `UNKNOWN_TOP_KEY`, `VIEW_UNKNOWN_KEY` — folded into
`UNKNOWN_KEY` (DR-033). `VIEW_VALUE_CLAMPED` — the clamp is gone, not renamed (DR-045).

## 4.4 Making breakage obvious

Four mechanisms, earliest-catching first:

1. **Illegal states are unrepresentable where they can be.** Tiling is structural, not
   asserted: an interval declares only where it starts, so there is no gap and no overlap to
   declare or to violate (DR-038). The same move deleted the grid, the type table, and edge
   direction.
2. **The contract is checked in a text editor, before the app is involved.** The published schema is
   the definition of the format (DR-031), attached by an inline `$schema` property, so a wrong
   enum, an unknown key, or an out-of-range `view` value is a squiggle on the line the
   author is typing.
3. **Errors are drawn.** Every `target` maps to a visible mark: hatched head bands, red
   pins, ghosted nodes, edge stubs ending in a red X (`06 §6.3`, `§6.4`).
4. **Counts are self-asserted, and serialization is canonical.** `integrity` catches
   truncation and copy-paste loss — the *coherent but wrong* failures no schema can
   detect — and fixed key order makes a missing `q3` between `q2` and `q4` read as a hole in
   an obvious sequence.

In the app:

- Persistent status chip: `3 errors · 1 warning · 4 unfilled`. Never a modal.
- Clicking a diagnostic scrolls form and diagram to its target and pulses the highlight.
- An error ribbon along the canvas edge whenever errors exist, included in exports.
- A blocking document shows the read-only raw view with its diagnostics beside it, never a
  blank canvas.

## 4.5 Quick fixes

Offered only where intent is unambiguous. Never auto-applied, never batched, always
undoable. A blocking document gets no quick fixes on the diagram, because there is no
diagram — they are offered in the raw view and the diagnostics panel.

| Diagnostic | Fix |
|------------|-----|
| `SET_HEAD_UNCOVERED` | Move the first interval's `at` to `0`, or insert one there |
| `INTERVAL_RANGE_INVALID` (shared `at`) | Nudge the later interval to the midpoint of the following span |
| `SET_EMPTY` | Fill the set from a division generator, or delete it |
| `DATA_ORPHAN` | Delete the orphan, or create a matching frame entry |
| `NODE_COORD_COLLISION` | Move the later node to the nearest free cell |
| `KEY_DUPLICATE_FOLD` | Rename one key |
| `INTEGRITY_MISMATCH` | Update counts to actual |

## 4.6 Performance

- Full validation runs on a debounced copy (`05 §5.6`), never synchronously per keystroke.
- The key index is one traversal per validation run; every check after it is a lookup
  (DR-047).
- Point resolution is one lookup each. No memoization needed.
- Validation output is advisory for the **out-of-contract** set — it annotates, it never
  gates input. For the in-contract set it is a gate on *rendering*, never on typing: an
  in-flight document is not validated mid-keystroke, and no input is ever blocked or
  truncated (DR-034 amends `4.6`'s former blanket claim).
