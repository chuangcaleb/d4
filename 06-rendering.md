# 06 — Rendering

SVG only, screen and export, no `<foreignObject>` (DR-013). Layout is pure (DR-014).

## 6.1 Pure layout

```ts
function layoutThemeMap(doc: ThemeMapDocument, metrics: TextMetrics): ThemeMapLayout;
function layoutPlot(doc: PlotDocument, metrics: TextMetrics, o: Orientation): PlotLayout;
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

## 6.3 Theme Map layout

```
cellX(col) = padding + (col-1) * (slotWidth + gapX)
cellY(row) = padding + Σ_{r<row} (rowHeight(r) + gapY)
```

Row heights uniform at `slotHeight` unless `textOverflow: wrap` forces growth; the row
then takes the max required height across its occupied cells, keeping the grid
rectangular.

Draw order, back to front: link lines and labels → slot rectangles → slot text → body
indicators → error marks.

### Link geometry

Take the segment between rect centres, clip against each rect boundary, draw the middle.
Text never sits under a line.

- Relation label at the segment midpoint on a filled rounded rect, so it reads over
  anything behind it.
- Collinear duplicate links offset perpendicular by 8px each way.
- Arrowheads via `<marker>`.
- A link to a missing slot draws a stub from the valid endpoint ending in a red X.

## 6.4 Plot Structure layout

```
x(t) = padding + t * axisLength                 // t ∈ [0,1]
x(t) = padding + (1 - t) * axisLength           // axis.direction: rtl

bandOffset(i) = axisY + railDirection * (axisGap + Σ_{j<i}(trackHeight + trackGap))
```

Interval bar for `[a,b]`: `x = x(a)`, `width = x(b) - x(a)`, with a 1px inset each side
so adjacent bars read as distinct without gaps in the tiling.

The vertical variant swaps which screen axis the plot axis maps to. Same functions, one
orientation parameter, one code path.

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
| `SET_GAP`, `SET_HEAD_UNCOVERED`, `SET_TAIL_UNCOVERED` | Diagonal-hatch band across the span, red stroke, labelled `GAP 25%–50%` |
| `SET_OVERLAP` | Both bars red-stroked, overlap cross-hatched |
| `INTERVAL_RANGE_INVALID` | Red pin at `range[0]`, bar not drawn |
| `POINT_OUT_OF_AXIS` | Pinned at the clamped edge with a red outward chevron |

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

- Colours resolve through an allowlisted token palette to CSS custom properties, light
  and dark values per token.
- Exported SVG resolves tokens to **literal hex** at serialization time, using the theme
  active at export. An SVG carrying `var(--x)` renders black everywhere else.
- Dark mode follows `prefers-color-scheme` with a manual override.
