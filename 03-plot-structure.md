# 03 — Plot Structure

A normalized axis (0 → 1) carrying any number of interval sets and points. A blank
frame has neither.

## 3.1 Frame

```yaml
frame:
  axis:
    direction: ltr          # ltr | rtl. The order narrative time runs — an
                            # assertion, not a display choice. See 08 §8.5
    ticks: [0, 0.25, 0.5, 0.75, 1]   # optional gridlines, ≤ 50, each in [0,1],
                                     # sorted and deduped on parse
  intervalSets:
    - key: halves
      label: "Halves"
      color: slate
      coverage: complete    # complete | sparse
      intervals:
        - { key: h1, label: "First Half",  range: [0, 0.5] }
        - { key: h2, label: "Second Half", range: [0.5, 1] }
    - key: quarters
      color: sky
      intervals:
        - { key: q1, label: "First Quarter",  range: [0, 0.25] }
        - { key: q2, label: "Second Quarter", range: [0.25, 0.5] }
        - { key: q3, label: "Third Quarter",  range: [0.5, 0.75] }
        - { key: q4, label: "Fourth Quarter", range: [0.75, 1] }
    - key: custom
      label: "Ad hoc"
      color: amber
      coverage: sparse      # gaps permitted, declared intentionally
      intervals:
        - { key: setup,  label: "Setup",  range: [0, 0.15] }
        - { key: payoff, label: "Payoff", range: [0.85, 1] }
  points:
    - { key: hook, label: "Hook", at: 0.02, icon: anchor }
    - { key: fpp,  label: "First Plot Point", at: { after: q1 } }
    - { key: mid,  label: "Midpoint",         at: { before: h2 } }
    - { key: spp,  label: "Second Pinch Point", at: { center: q3 } }
```

### 3.1.1 Position expressions

| Form | Resolves to |
|------|-------------|
| `0.375` | itself. `0 ≤ n ≤ 1`, ≤ 4 fraction digits |
| `{ after: <intervalKey> }` | that interval's `range[1]` |
| `{ before: <intervalKey> }` | that interval's `range[0]` |
| `{ center: <intervalKey> }` | midpoint of the range |

Interval keys are unique **globally across all sets**, so no set qualifier is needed
(DR-010). Duplicate across sets → `INTERVAL_KEY_DUPLICATE`.

Resolution happens once, at validation, producing `resolvedAt` on the in-memory point.
Renderers read only `resolvedAt`. Unresolvable → `POINT_UNRESOLVED`, never a silent
fallback to `0`. Retiming a set moves dependent points automatically (DR-009).

### 3.1.2 Coverage

`coverage: complete` (default) asserts the set tiles the axis exactly: first interval
starts at `0`, last ends at `1`, each `next.range[0] === prev.range[1]`, and no interval
has `range[0] >= range[1]`.

| Condition | Error | Drawn as |
|-----------|-------|----------|
| Gap between intervals | `SET_GAP` | Hatched red band across the gap, labelled `GAP 25%–50%` |
| Overlapping intervals | `SET_OVERLAP` | Both bars red-stroked, overlap cross-hatched |
| Doesn't start at 0 | `SET_HEAD_UNCOVERED` | Hatched band from 0 to first start |
| Doesn't end at 1 | `SET_TAIL_UNCOVERED` | Hatched band from last end to 1 |
| Inverted or zero-width | `INTERVAL_RANGE_INVALID` | Red pin at `range[0]`, bar not drawn |

`coverage: sparse` suppresses the three uncovered-span errors only. Overlaps and
inverted ranges remain errors in both modes.

Gaps are **drawn**, not merely listed — a validation panel is easy to ignore, a red
hatched hole is not (DR-011).

## 3.2 View

Presentation only, all optional, defaults shown.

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
  tickFormat: percent       # percent | decimal | none
  emptyEntries: ghost       # ghost | hide
  background: transparent   # transparent | opaque
```

The axis splits across two groups deliberately: `frame.axis.direction` and `.ticks` are
assertions; `view.tickFormat` is rendering — `25%` and `0.25` are the same tick.

Under `emptyEntries: hide`, an unfilled interval still occupies its span (the tiling
must stay complete or coverage validation becomes a lie) but renders unlabelled and
unfilled. An unfilled *point* is omitted entirely, occupying no span.

## 3.3 Data

```yaml
data:
  intervals:
    q1:
      title: "Ordinary world, cracking"
      body: >-
        ...
    q2: { title: "Reactive scrambling" }
  points:
    fpp: { title: "The letter arrives" }
```

Two sub-maps for legibility, not uniqueness — a cold read shows which entries are spans
and which are moments. Keys are unique across both; an interval and a point may not
share one (`KEY_DUPLICATE`).

## 3.4 Horizontal render

```
 points rail      HK      FPP        MP        SPP
                  |        |          |         |
 ────────────────────────────────────────────────────  axis
 halves    [      H1       ][         H2           ]
 quarters  [  Q1  ][  Q2   ][   Q3    ][    Q4     ]
 eighths   [E1][E2][E3][E4][E5][E6][E7][E8         ]
```

- Interval sets stack in frame declaration order, growing away from the axis.
- The rail sits on the `view.pointRail` side (`leading` = above). `trailing` reverses
  the arrangement: sets grow upward, rail at the bottom.
- `axis.direction: rtl` mirrors the axis. Interval bar text does not mirror; it follows
  its own text direction.

### Point label collisions

1. Sort points by `resolvedAt`.
2. Measure each label box at the current density.
3. Greedy lane assignment: lowest lane where the box does not overlap a placed box,
   plus a 4px gutter.
4. Leader line from tick to label, kinked if nudged along the axis.
5. Lane count is uncapped and canvas breadth grows. `labelDensity: auto` degrades
   before this becomes absurd (`06 §6.5`).

### Interval bar content

Name always. Title if it fits the bar width at readable size, otherwise name only with
a body indicator. Never below the 11px font floor (`06 §6.3`).

## 3.5 Vertical render

Not a rotation (DR-016). The axis maps to the long screen dimension; text stays
horizontal.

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
- Each interval set is a narrow column, declaration-ordered, nearest column adjacent to
  the rail.
- Point labels sit in the rail gutter, horizontal text, reading downward. Collisions are
  rare; the same lane algorithm runs on the cross-axis when they occur.
- Column width `(availableBreadth − railWidth) / setCount`, floored at 64px. Below the
  floor, density degrades.

### Non-scrolling limits

At 50 points and 3 sets, "legible without scrolling on 360×640" is unsatisfiable at
full density. The ladder degrades; if it bottoms out, the app scrolls with a sticky
mini-axis and a one-line notice naming the cause (DR-017). Export always renders at
full length and requested density, ignoring the viewport.
