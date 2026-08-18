# 04 — Validation

## 4.1 Severity

| Severity | Meaning | Blocks render | Blocks export |
|----------|---------|---------------|---------------|
| **error** | Structurally invalid or self-contradictory | No — renders annotated | Blocks "verified" YAML/JSON export. Image export allowed, with the error ribbon |
| **warning** | Suspicious but coherent | No | No |
| **info** | Incompleteness, expected while drafting | No | No |

Rendering never hard-fails (DR-012).

Text length past its *recommended* value is **not** a diagnostic at any severity
(DR-006). The diagnostics list contains only things that are wrong.

## 4.2 Pipeline

```
raw text
  → size gate           07 §7.2 — bytes, before parse
  → safe parse          07 §7.3 — YAML/JSON, no anchors, no custom tags
  → shape validate      Zod, discriminated on `kind`
  → limit validate      07 §7.1 — counts, and maxima in text units (08)
  → reference resolve   point `at`, link endpoints, slot types
  → semantic validate   coverage tiling, coordinate collisions, key namespaces
  → sanitize            colors, icons, numbers clamped (07 §7.4)
  → view defaults       merge over defaults, drop unknown keys
  → Document            immutable, carries `diagnostics: Diagnostic[]`
```

Every stage accumulates diagnostics and continues where possible. Only the size gate and
parse abort. `view` can only ever produce warnings.

```ts
type Severity = 'error' | 'warning' | 'info';

type Diagnostic = {
  code: string;                 // stable, e.g. 'SET_GAP'
  severity: Severity;
  message: string;              // localized
  path: (string | number)[];    // ['frame','intervalSets',1,'intervals',2]
  pointer: string;              // dotted path for display
  target?:
    | { kind: 'slot'; key: string }
    | { kind: 'link'; from: string; to: string }
    | { kind: 'interval'; key: string }
    | { kind: 'set'; key: string }
    | { kind: 'point'; key: string }
    | { kind: 'axisRange'; from: number; to: number };
  fix?: { label: string; apply: (d: Document) => Document };
};
```

Every error must carry a `target` or be reclassified as a warning — an error with
nowhere to point is an error nobody will find.

## 4.3 Error codes

### Document

| Code | Severity | Trigger |
|------|----------|---------|
| `VERSION_UNSUPPORTED` | error | `version` greater than supported |
| `KIND_UNKNOWN` | error | `kind` not recognised |
| `PARSE_FAILED` | error | Malformed YAML/JSON |
| `UNSAFE_YAML_FEATURE` | error | Anchor, alias, merge key, or custom tag |
| `SIZE_EXCEEDED` | error | Byte or count cap breached (`07`) |
| `INTEGRITY_MISMATCH` | warning | `integrity` counts disagree with actual |
| `UNKNOWN_TOP_KEY` | warning | Unrecognised top-level key; preserved. Never fires on `$schema` (DR-030) |
| `VIEW_UNKNOWN_KEY` | warning | Unrecognised key in `view`; dropped |
| `VIEW_VALUE_CLAMPED` | warning | `view` dimension outside range; clamped |

### Keys and data

| Code | Severity | Trigger |
|------|----------|---------|
| `KEY_INVALID` | error | Empty, control chars, newline, or edge whitespace (`01 §1.3`) |
| `KEY_DUPLICATE` | error | Duplicate within a collection |
| `KEY_DUPLICATE_FOLD` | error | Two keys differing only by case |
| `INTERVAL_KEY_DUPLICATE` | error | Interval key reused across sets |
| `DATA_ORPHAN` | error | `data` key with no matching frame entry |
| `DATA_MISSING` | info | Frame entry with no `data` entry |

### Text maxima

Only maxima are enforced. Values in `07 §7.1`.

| Code | Severity | Trigger |
|------|----------|---------|
| `KEY_TOO_LONG` | error | Key past `max` |
| `LABEL_TOO_LONG` | error | Label past `max` |
| `TITLE_TOO_LONG` | error | Title past `max` |
| `BODY_TOO_LONG` | error | Body past `max` |
| `DESCRIPTION_TOO_LONG` | error | Description past `max` |
| `RELATION_TOO_LONG` | error | Relation past `max` |
| `META_TEXT_TOO_LONG` | error | `meta.title` or `meta.notes` past `max` |

### Theme Map

| Code | Severity | Trigger |
|------|----------|---------|
| `SLOT_OUT_OF_GRID` | error | `at` outside the grid |
| `SLOT_COORD_COLLISION` | error | Two slots share `at` |
| `SLOT_TYPE_UNKNOWN` | error | `type` not in `slotTypes` |
| `LINK_UNKNOWN_SLOT` | error | `from`/`to` names no slot |
| `LINK_SELF` | warning | `from === to` |
| `LINK_DUPLICATE` | warning | Same unordered pair and relation twice |
| `SLOT_UNLINKED` | info | Slot in no link. Suppressed by `expectUnlinked: true` |

### Plot Structure

| Code | Severity | Trigger |
|------|----------|---------|
| `SET_GAP` | error | Uncovered span under `coverage: complete` |
| `SET_OVERLAP` | error | Overlapping intervals, any coverage |
| `SET_HEAD_UNCOVERED` | error | First interval doesn't start at 0 |
| `SET_TAIL_UNCOVERED` | error | Last interval doesn't end at 1 |
| `SET_EMPTY` | warning | Interval set with zero intervals |
| `INTERVAL_RANGE_INVALID` | error | `start >= end`, or outside `[0,1]` |
| `POINT_UNRESOLVED` | error | `at` reference names no interval |
| `POINT_OUT_OF_AXIS` | error | Resolved position outside `[0,1]` |
| `POINT_COINCIDENT` | info | Two or more points at the same position |
| `AXIS_TICK_INVALID` | error | Tick outside `[0,1]`, or more than `LIMITS.axisTicks` |

### Mirrored by the published schema

These have a JSON Schema equivalent, so an editor reports them before the file reaches this
app (DR-030): `VERSION_UNSUPPORTED`, `KIND_UNKNOWN`, `KEY_INVALID`, `INTERVAL_RANGE_INVALID`
(bounds only, not `start >= end`), `AXIS_TICK_INVALID`, and the count caps of
`SIZE_EXCEEDED`. Enum-valued `view` and `frame` fields are covered the same way.

Everything else in `4.3` is cross-field or cross-collection and has no JSON Schema
expression. The two validators are not redundant and the schema is not a subset check —
`4.4` is why.

## 4.4 Making breakage obvious

Four mechanisms, earliest-catching first:

1. **Completeness is asserted, not inferred.** `coverage: complete` is the default
   because without a declaration there is nothing to violate.
2. **Counts are self-asserted.** `integrity` catches truncation and copy-paste loss —
   the *coherent but wrong* failures no schema can detect.
3. **Errors are drawn.** Every `target` maps to a visible mark: hatched gap bands,
   red-stroked overlaps, ghosted slots, red pins, link stubs ending in a red X.
4. **Serialization is canonical and ordered**, so a missing `q3` between `q2` and `q4`
   reads as a hole in an obvious sequence.

In the editor:

- Persistent status chip: `3 errors · 1 warning · 4 unfilled`. Never a modal.
- Clicking a diagnostic scrolls form and diagram to its target and pulses the highlight.
- An error ribbon along the canvas edge whenever errors exist, included in exports.

## 4.5 Quick fixes

Offered only where intent is unambiguous. Never auto-applied, never batched, always
undoable.

| Diagnostic | Fix |
|------------|-----|
| `SET_GAP` | Insert an interval covering the gap, generated key |
| `SET_HEAD_UNCOVERED` / `SET_TAIL_UNCOVERED` | Extend the adjacent interval, or insert one |
| `DATA_ORPHAN` | Delete the orphan, or create a matching frame entry |
| `SLOT_COORD_COLLISION` | Move the later slot to the nearest free cell |
| `KEY_DUPLICATE_FOLD` | Rename one key |
| `INTEGRITY_MISMATCH` | Update counts to actual |
| `SLOT_UNLINKED` | Mark `expectUnlinked: true` |

## 4.6 Performance

- Full validation runs on a debounced copy (`05 §5.5`), never synchronously per
  keystroke. Field-local length counters are immediate.
- Tiling validation is O(n log n) on ≤ 24 intervals. Point resolution is one map lookup
  each. No memoization needed.
- Validation output is advisory state, never a gate on input.
