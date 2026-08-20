# 02 — Map

The spatial kind (DR-040). Positioned nodes plus relation lines. A semiotic square is one
instance; the frame hardcodes nothing. A blank frame has no nodes.

## 2.1 Frame

```yaml
frame:
  nodes:
    thesis:    { label: "Thesis",         at: [1, 1] }
    anti:      { label: "Antithesis",     at: [4, 1] }
    notAnti:   { label: "Not-antithesis", at: [1, 3], icon: anchor }
    notThesis: { label: "Not-thesis",     at: [4, 3] }
    avoid:     { label: "Avoidant",       at: [2, 2] }
  edges:
    - [thesis, anti]
    - [thesis, notThesis]
    - [anti, notAnti]
```

`nodes` is an identity-keyed mapping: the mapping key *is* the node's key, not a `key:`
field (DR-044). A node carries exactly `label`, `at`, and `icon` — identity, position, and
one glyph (DR-043).

`edges` is a list, because an edge has no identity to key on. An edge is an **unordered
pair of node keys and nothing else** (DR-043).

### Rules

- `at` is `[col, row]`, each an integer `1..10`. Those bounds are in the contract, so the
  editor reports a breach before the app sees the document (DR-042).
- Canvas bounds are **implicit**: `cols = max(col)`, `rows = max(row)` across the frame's
  nodes. There is no `grid` to declare and none to fall outside of.
- Two nodes may not share an `at` → `NODE_COORD_COLLISION`. This is cross-field
  permanently: keying nodes by coordinate would express it, and is unavailable because
  edges must name stable keys, which coordinates are not (DR-008, DR-043).
- The canvas may be sparse. Empty cells render as nothing, not as empty boxes.
- Edges name node keys, never coordinates (DR-008). Geometry is derived: the line runs
  between the two rectangles, clipped at each boundary so it never underlaps text.
- An edge is unordered, so it has no `from` and no `to` — a contrary is a contrary in both
  directions. There is no arrowhead, no line label, and no style (DR-043).
- `[thesis, thesis]` and an exact duplicate pair are **unrepresentable**: inner and outer
  `uniqueItems` (DR-043). A *reversed* duplicate is not checked at all — 2020-12 has no
  comparator between array items — and draws as a second line (`06 §6.3`).

Two costs of implicit bounds, named rather than glossed (DR-042):

- A typo widens the canvas silently. `at: [9, 1]` in a three-column map is a nine-column
  map with a lot of empty space, not an error. Bounded at 10×10 by `at`'s own maxima.
- Deliberate whitespace is not expressible. An empty row or column can no longer be
  declared as breathing room; `view.padding` covers the outer case, an interior gutter is
  not available.

## 2.2 View

Presentation only, all optional, defaults shown. Every numeric bound below is a schema
`minimum`/`maximum`, so an out-of-range value **rejects** — `VIEW_VALUE_OUT_OF_RANGE`,
refusing to render and offering the read-only raw view. It is not clamped (DR-045,
  DR-034).

```yaml
view:
  nodeWidth: 200            # px, 80..480
  nodeHeight: 120           # px, 60..360
  gapX: 32                  # px, 0..160
  gapY: 32                  # px, 0..160
  padding: 24               # px, 0..96
  textOverflow: wrap        # wrap | clip | overflow
  emptyEntries: ghost       # ghost | hide — nodes with no data
  background: transparent   # transparent | opaque — export default
```

A clamp silently draws a diagram the author did not specify. `nodeHeight: 400` used to
give you 360; now it shows you the raw document, and the editor caught it first (DR-045).

`emptyEntries` is author-dependent: drafting, you want holes loud (`ghost`); exporting a
partial map for a talk, you want them gone (`hide`). Neither changes what the frame
declares, which is why it is `view`.

Under `hide`, edges touching a hidden node are hidden too, and the accessible table
(`05 §5.10`) still lists the node — hiding is a drawing decision, never a deletion.

`view` is out of scope for Phases 0 and 1 (`09`).

## 2.3 Data

One flat mapping keyed by node key, identically to the Timeline kind (DR-047):

```yaml
data:
  thesis:
    title: "Loyalty above all"
    body: >-
      Marcus believes the family's survival justifies every private cruelty.
  anti:
    title: "Truth above all"
  notAnti: {}
```

Keys must exist in `frame.nodes`; one that does not is `DATA_ORPHAN`. `data` is the one
object not closed by `additionalProperties: false`, because its properties are
author-chosen frame keys (DR-033, DR-037) — so the orphan check is cross-field, except in
a preset document, where the preset's artifact closes `data` over exactly that preset's
node keys (DR-046).

## 2.4 Render

One SVG. Per-node content, top to bottom:

1. `icon` — if set, 16px allowlisted glyph on the name's leading side. Never displaces
   text; an unknown name renders nothing plus a warning. `icon` is content, not styling,
   which is why it survives the colour deferral: an anchor beside "Hook" reads in
   greyscale and after rasterisation (DR-043).
2. **name** — `label ?? key`. Always drawn, never truncated.
3. `title` — user content, wrapped per `view.textOverflow`.
4. Body indicator — small glyph if `body` is non-empty. Opens the popover (`05 §5.7`).

`body` is never drawn.

### Overflow

`view.textOverflow` is the author's explicit choice:

- `wrap` — wraps within node width; node height grows, and the whole row grows to match,
  keeping the canvas rectangular.
- `clip` — clipped at the boundary with a fade mask. No ellipsis, which reads as content
  in CJK.
- `overflow` — spills outside the rectangle. Canvas bounds expand to contain it.

### Empty nodes

Under `ghost` (default): dashed border, name at reduced opacity, no title area. Obviously
unfilled at a glance across a whole diagram.

Under `hide`: the node and its edges are not drawn. Remaining nodes keep their
coordinates — `at` is an assertion and `view` may not move things.

### Canvas sizing

```
cols   = max(col) over frame.nodes
rows   = max(row) over frame.nodes

width  = padding*2 + cols*nodeWidth + (cols-1)*gapX
height = padding*2 + Σ rowHeights   + (rows-1)*gapY
```

Row heights are uniform at `nodeHeight`, growing per row when `wrap` requires it. All
geometry comes from config values, never from the live DOM — that is what makes exports
faithful (DR-014). Text measurement is the one exception (`06 §6.2`).
