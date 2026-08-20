# 06 — Rendering

SVG only, screen and export, no `<foreignObject>` (DR-013). Layout is pure (DR-014).

## 6.1 Pure layout

```ts
function layoutMap(doc: MapDocument, metrics: TextMetrics): MapLayout;
function layoutTimeline(doc: TimelineDocument, metrics: TextMetrics, o: Orientation): TimelineLayout;
```

`doc` carries frame plus resolved view; view defaults are merged before layout runs.
Layout returns absolute geometry — rects, line segments, text runs with pre-wrapped
lines. The React component maps that to SVG and computes nothing.

Geometry derives from config values, never measured DOM. Text measurement is the one
exception.

## 6.2 Text measurement

```ts
type TextMetrics = {
  measure(text: string, font: FontSpec): number;
  wrap(text: string, font: FontSpec, maxWidth: number): string[];
};
```

`OffscreenCanvas` 2D `measureText`, LRU cache keyed by `(text, font)`, capped at 2000
entries.

Wrapping is script-aware, never `split(' ')`:

1. Line-break opportunities from `Intl.Segmenter(locale, {granularity: 'word'})`, correct
   for CJK, Thai, and Latin alike.
2. Greedy fill to `maxWidth`.
3. A single segment wider than `maxWidth` breaks by **grapheme cluster**, never code
   unit, so surrogate pairs and ZWJ sequences stay intact.
4. No hyphenation.
5. CJK kinsoku: never begin a line with `。、，．！？」』）〉】〕｝・ー`, never end one with
   `「『（〈【〔｛`. A small table suffices; full UAX #14 is not needed at these lengths.

**Font floor: 11px.** If text doesn't fit at 11px, degrade content (§6.4), don't shrink.

## 6.3 Map layout

```
cellX(col) = padding + (col-1) * (nodeWidth + gapX)
cellY(row) = padding + Σ_{r<row} (rowHeight(r) + gapY)
```

Row heights uniform at `nodeHeight` unless `textOverflow: wrap` forces growth; the row
then takes the max required height across its occupied cells, keeping the grid
rectangular.

Draw order, back to front: edge lines → node rectangles → node text → body
indicators → error marks. There are no edge labels to draw.

### Edge geometry

Take the segment between rect centres, clip against each rect boundary, draw the middle.
Text never sits under a line.

- Collinear duplicate edges offset perpendicular by 8px each way. Reversed-pair
  duplicates are not checked at all — 2020-12 has no comparator between array items, so
  canonicalising an unordered pair is inexpressible (DR-043) — and the same pair may
  legitimately be drawn twice; the offset keeps both readable.
- An edge naming an unknown node draws a stub from the valid endpoint ending in a red X.
  Code `EDGE_UNKNOWN_NODE`, formerly `LINK_UNKNOWN_SLOT` (DR-043).

## 6.4 Timeline layout

```
x(t) = padding + t * axisLength                 // t ∈ [0,1]

bandOffset(i) = axisY + railDirection * (axisGap + Σ_{j<i}(trackHeight + trackGap))
```

The interval bar is derived, not authored. For a set's intervals sorted by `at`,
interval `i` runs `x = x(at_i)`, `width = x(at_{i+1}) - x(at_i)`, and the last runs to
`x(1)`, with a 1px inset each side so adjacent bars read as distinct without gaps.
Tiling is structural — gaps and overlaps are unrepresentable once an interval declares
only where it starts (DR-038) — so nothing here polices it.

The vertical variant swaps which screen axis the timeline axis maps to. Same functions,
one orientation parameter, one code path.

### Density ladder

`labelDensity: auto` stops at the first level that fits:

| Level | Interval bars | Point labels |
|-------|---------------|--------------|
| `full` | name + wrapped title | name + title, multi-lane |
| `short` | name + single-line clipped title | name only, multi-lane |
| `markers` | name only | tick marks, names in a legend |
| `markers+legend` | name only, legend maps name → title | as above |

An explicit `labelDensity` disables the ladder — the author's choice wins, including
when it overflows. If `markers+legend` still exceeds the viewport, the app scrolls and
shows a one-line notice naming the cause and current density. Export ignores viewport
constraints entirely.

### Lane assignment

```
1. sort points by resolvedAt
2. for each: box = measure(label at density) + 4px gutter
             lane = lowest lane where box intersects nothing placed
3. laneCount = max lane + 1; canvas breadth grows
4. leader line from tick to label, kinked if nudged along the axis
```

Coincident points share a tick, stack in adjacent lanes, and get a count badge.

### Error marks

| Diagnostic | Mark |
|------------|------|
| `SET_HEAD_UNCOVERED` | No interval starts at `0`: diagonal-hatch band from `0` to the first `at`, red stroke, labelled with the span. Draws with `error` severity rather than refusing — the rule is cross-field, with no 2020-12 expression under identity-keyed intervals (DR-050) — because an author who sketched act two before act one is unfinished, not wrong (DR-039). A hole you can see teaches you something (DR-011). |
| `INTERVAL_RANGE_INVALID` | Two intervals in one set sharing an `at`, i.e. one of zero width: red pin at `at`, bar not drawn (DR-044 reuses the code slot DR-038 vacated). |
| `POINT_OUT_OF_AXIS` | Pinned at the clamped edge with a red outward chevron. |

Hatches are SVG `<pattern>` defs, so they survive rasterization and read in greyscale.
An error ribbon runs along the canvas edge whenever errors exist and is included in
exports.

## 6.5 Export

### SVG

`XMLSerializer` on the rendered DOM. Never string concatenation (`07 §7.5`).

Exported SVG references font families by name and will substitute where they are
missing. Disclosed in the export dialog, with PNG offered as the faithful option. Font
subsetting is roadmap.

### PNG

```
serialize SVG → blob → object URL → Image → canvas at scale (1|2|3)
→ canvas.toBlob('image/png') → download → revoke URL
```

- No external resources in the SVG, so the canvas is never tainted and `toBlob` never
  throws.
- Background transparent by default with an opaque toggle, because transparent PNGs
  pasted into dark-mode chat apps look broken.
- Max 8000px per side; above that, refuse and explain rather than emitting a
  browser-dependent blank canvas.

### Filename

`<sanitized meta.title || kind>-<YYYYMMDD-HHmm>.<ext>`, sanitized per `07 §7.6`.

## 6.6 Theming

All colour configuration is deferred to a later phase (DR-045); there is no
document-supplied colour to resolve in v1. The palette and its light/dark token values
are an **app** concern, not a document one.

- Exported SVG resolves any `var(--x)` custom property to **literal hex** at
  serialization time, using the theme active at export. An SVG carrying `var(--x)`
  renders black everywhere else, so none may escape into an export.
- Dark mode follows `prefers-color-scheme` with a manual override.

Per-entry colour returns with the deferred phase.
