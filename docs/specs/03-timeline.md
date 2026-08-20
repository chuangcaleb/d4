# 03 — Timeline

The temporal kind (DR-040). A normalized axis (0 → 1) carrying any number of interval sets
and points. A blank frame has neither.

## 3.1 Frame

```yaml
frame:
  intervalSets:
    - label: "Halves"
      intervals:
        h1: { at: 0,   label: "First Half" }
        h2: { at: 0.5, label: "Second Half" }
    - intervals:
        q1: { at: 0,    label: "First Quarter" }
        q2: { at: 0.25, label: "Second Quarter" }
        q3: { at: 0.5,  label: "Third Quarter" }
        q4: { at: 0.75, label: "Fourth Quarter" }
  points:
    hook: { at: 0.02,             label: "Hook", icon: anchor }
    fpp:  { at: { after: q1 },    label: "First Plot Point" }
    mid:  { at: { before: h2 },   label: "Midpoint" }
    spp:  { at: { center: q3 },   label: "Second Pinch Point" }
```

`intervals` and `points` are identity-keyed mappings: the mapping key *is* the entry's key,
not a `key:` field (DR-044). An entry carries exactly `label`, `at`, and `icon`.

`intervalSets` is a **list**, because stacking order is semantic (§3.4) and JSON object
member order is not. A set is **anonymous** — `{label?, intervals}`, with no key, because
nothing references a set: `data` keys are interval keys, `{after: k}` names an interval, and
interval keys are already unique across every set (DR-010, DR-044). Diagnostics address a
set by index — `["frame", "intervalSets", 1]`.

### 3.1.1 Intervals declare only where they start

An interval declares `at`, the position where it **starts**. Sort a set's intervals by `at`;
each interval ends where the next begins, and the last ends at `1` (DR-038).

`h1` above is `0`–`0.5` and `h2` is `0.5`–`1`. Neither end was authored.

The term is **interval**, not boundary: `0`–`0.25` is the first quarter, a span, and `at`
names where that span begins.

File order carries no meaning inside a set. Canonical serialization sorts an interval
mapping numerically by `at` (`01 §1.5`).

### 3.1.2 Position expressions

| Form | Resolves to |
| ------ | ------------- |
| `0.375` | itself. ≤ 3 fraction digits. `0 ≤ n < 1` on an interval, `0 ≤ n ≤ 1` on a point |
| `{ after: <intervalKey> }` | the next interval's `at`, or `1` if it is the last |
| `{ before: <intervalKey> }` | that interval's own `at` |
| `{ center: <intervalKey> }` | the midpoint of its derived span |

On an interval, `at` is **always** a literal. Only a point may carry a symbolic position —
which is also why intervals cannot be keyed by position: a point's `at` may be
`{after: h1}`, and that is not a number and cannot be a mapping key (DR-044).

Interval keys are unique **globally across all sets**, so no set qualifier is needed
(DR-010). Duplicate across sets → `INTERVAL_KEY_DUPLICATE`.

Resolution happens once, at validation, producing `resolvedAt` on the in-memory point.
Renderers read only `resolvedAt`. Unresolvable → `POINT_UNRESOLVED`, never a silent fallback
to `0`. Retiming a set moves dependent points automatically (DR-009).

### 3.1.3 Tiling

Tiling is **structural, not declared**. Start-only intervals cannot have holes, so gaps,
overlaps, and inverted ranges are not errors — they are **unrepresentable**. `SET_GAP`,
`SET_OVERLAP` and `SET_TAIL_UNCOVERED` do not exist, and there is no `coverage` key to
declare: `complete` is not a default but the only possibility (DR-038, superseding DR-011's
declared form of the same position).

Two conditions survive:

| Condition | Code | Severity | Blocks | Drawn as |
|-----------|------|----------|--------|----------|
| No interval starts at `0` | `SET_HEAD_UNCOVERED` | error | no | Hatched red band from `0` to the first `at` |
| Two intervals in one set share an `at` | `INTERVAL_RANGE_INVALID` | error | no | Red pin at `at`, bar not drawn |

`SET_HEAD_UNCOVERED` is worth stating because it is easy to assume otherwise: intervals
starting at `0.25` still leave `0`–`0.25` uncovered. It does **not** refuse to render — it is
cross-field rather than in-contract, with no 2020-12 expression under identity-keyed intervals
(DR-050), and in any case an author who has sketched act two before act one is unfinished, not
wrong (DR-039). The hatched band stays, because a hole you can see teaches you something and a
refusal teaches you nothing (DR-011).

A shared `at` means one interval of zero width. It reuses the code slot
`INTERVAL_RANGE_INVALID` vacated when DR-038 collapsed that code to a bounds check
(DR-044); the bounds half is in the contract and does block (`04 §4.3`).

Both conditions are cross-field: 2020-12 has no existential quantifier over an object's
members, so neither "some interval has `at: 0`" nor "no two share an `at`" is expressible
once intervals are identity-keyed (DR-044).

An empty interval set is `SET_EMPTY` — a warning, in the contract as `minProperties: 1`, and
on DR-039's named exception list, so it draws rather than refusing. Declaring a set before
filling it is unfinished, not wrong.

## 3.2 View

Presentation only, all optional, defaults shown. Every numeric bound below is a schema
`minimum`/`maximum`, so an out-of-range value **rejects** — `VIEW_VALUE_OUT_OF_RANGE`,
refusing to render and offering the read-only raw view. Nothing is clamped (DR-045,
DR-034).

```yaml
view:
  orientation: auto         # auto | horizontal | vertical
  pointRail: leading        # leading | trailing — which side the rail sits
  trackHeight: 56           # px, 24..160
  trackGap: 8               # px, 0..48
  canvasLength: 960         # px along the axis, 320..4000
  canvasBreadth: null       # px across the axis; null = derived from tracks
  labelDensity: auto        # auto | full | short | markers
  textOverflow: wrap        # wrap | clip | overflow
  ticks: [0, 0.25, 0.5, 0.75, 1]   # optional gridlines, ≤ 50, each in [0,1],
                                   # sorted and deduped on parse
  tickFormat: percent       # percent | decimal | none
  emptyEntries: ghost       # ghost | hide
  background: transparent   # transparent | opaque
```

The whole axis is `view`. Gridlines are decoration — intervals carry the structure, and
`25%` and `0.25` are the same tick — so `ticks` sits beside `tickFormat` rather than
asserting anything. With nothing left in it, `frame.axis` is deleted (DR-045).

`trackHeight: 200` used to draw you a diagram at 160. Now it shows the raw view: a clamp
silently draws a diagram the author did not specify, and the editor catches the value before
the app is ever involved (DR-045). A tick at `1.4` has no nearest sane value at all, which
is the case that forced the question.

`canvasBreadth: null` is nullable — explicit `null` on an optional scalar is accepted as
absent (DR-032), so this is consistent rather than an exception.

Under `emptyEntries: hide`, an unfilled interval still **occupies its span**, rendering
unlabelled and unfilled. The reason is stronger than it was: a span is now defined by its
neighbours, so omitting one would silently re-time every interval after it. Hiding is a
drawing decision, never a retiming (DR-038). An unfilled *point* is omitted entirely,
occupying no span.

`view` is out of scope for Phases 0 and 1 (`09`).

## 3.3 Data

One flat mapping keyed by frame key, identically to the Map kind (DR-047):

```yaml
data:
  q1:
    title: "Ordinary world, cracking"
    body: >-
      ...
  q2:  { title: "Reactive scrambling" }
  fpp: { title: "The letter arrives" }
```

There are no `intervals:` / `points:` sub-mappings. They bought a cold read at the price of
a shape that could be *correct-but-misfiled* — an interval's data under `points:` is an
orphan for a reason that has nothing to do with the key being wrong (DR-047).

Keys are unique across intervals and points; one may not shadow the other
(`KEY_DUPLICATE`). Gathering the legal key set is a **traversal**, not a lookup — interval
keys sit one level inside each set, point keys at the top of theirs — so validation builds a
flat **key index** (`key → entry`) once, after which every orphan, duplicate, and reference
check is a lookup (DR-047).

## 3.4 Horizontal render

```
 points rail      HK      FPP        MP        SPP
                  |        |          |         |
 ────────────────────────────────────────────────────  axis
 halves    [      H1       ][         H2           ]
 quarters  [  Q1  ][  Q2   ][   Q3    ][    Q4     ]
 eighths   [E1][E2][E3][E4][E5][E6][E7][E8         ]
```

- Interval sets stack in declaration order, growing away from the axis.
- The rail sits on the `view.pointRail` side (`leading` = above). `trailing` reverses the
  arrangement: sets grow upward, rail at the bottom.
- A bar's width is derived from the next interval's `at`, so retiming one interval resizes
  its neighbour (§3.1.1).

### Point label collisions

1. Sort points by `resolvedAt`.
2. Measure each label box at the current density.
3. Greedy lane assignment: lowest lane where the box does not overlap a placed box, plus a
   4px gutter.
4. Leader line from tick to label, kinked if nudged along the axis.
5. Lane count is uncapped and canvas breadth grows. `labelDensity: auto` degrades before
   this becomes absurd (`06 §6.4`).

### Interval bar content

Name always. Title if it fits the bar width at readable size, otherwise name only with a
body indicator. Never below the 11px font floor (`06 §6.2`).

## 3.5 Vertical render

Not a rotation (DR-016). The axis maps to the long screen dimension; text stays horizontal.

```
   HK ──┐   halves  quarters  eighths
        │  ┌──────┬────────┬────────┐
        │  │      │   Q1   │   E1   │
        │  │      │        ├────────┤
  FPP ──┤  │  H1  ├────────┤   E2   │
        │  │      │   Q2   ├────────┤
        │  │      │        │   E3   │
   MP ──┤  ├──────┼────────┼────────┤
        ...
```

- Axis runs top → bottom on the `view.pointRail` side (default leading = left).
- Each interval set is a narrow column, declaration-ordered, nearest column adjacent to the
  rail.
- Point labels sit in the rail gutter, horizontal text, reading downward. Collisions are
  rare; the same lane algorithm runs on the cross-axis when they occur.
- Column width `(availableBreadth − railWidth) / setCount`, floored at 64px. Below the
  floor, density degrades.

### Non-scrolling limits

At 50 points and 3 sets, "legible without scrolling on 360×640" is unsatisfiable at full
density. The ladder degrades; if it bottoms out, the app scrolls with a sticky mini-axis and
a one-line notice naming the cause (DR-017). Export always renders at full length and
requested density, ignoring the viewport.
