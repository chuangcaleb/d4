# 02 — Theme Map

Grid of positioned slots plus relation lines. A semiotic square is one instance; the
frame hardcodes nothing. A blank frame has no slots.

## 2.1 Frame

```yaml
frame:
  grid:
    cols: 4                 # 1..10
    rows: 3                 # 1..10
  slotTypes:                # optional, reusable visual + semantic categories
    positive:
      label: "Positive"
      color: emerald        # allowlisted token — 07
      shape: rect           # rect | rounded | pill | diamond
    negation:
      label: "Negation"
      color: rose
      shape: rounded
  slots:
    - key: s1
      label: "Thesis"
      type: positive        # optional ref into slotTypes
      at: [1, 1]            # [col, row], 1-indexed, within grid
      description: "The value the protagonist begins by asserting."
    - key: s2
      label: "Antithesis"
      type: positive
      at: [4, 1]
    - key: ns1
      label: "Not-thesis"
      type: negation
      at: [4, 3]
    - key: avoid
      label: "Avoidant"
      at: [2, 2]
      expectUnlinked: true  # optional. Silences SLOT_UNLINKED
  links:
    - from: s1
      to: s2
      relation: contrary    # free-text token, used as the line label
      style: solid          # solid | dashed | dotted
      arrow: none           # none | forward | back | both
      label: ""             # optional display override of `relation`
    - from: s1
      to: ns1
      relation: contradiction
      style: dashed
      arrow: both
```

### Rules

- `at` is `[col, row]`, integers ≥ 1, within `grid.cols` / `grid.rows`.
- Two slots may not share an `at` → `SLOT_COORD_COLLISION`.
- The grid may be sparse. Empty cells render as nothing, not as empty boxes.
- A slot with no `type` uses neutral defaults.
- Unconnected slots render normally and emit `info`, since accidental orphaning is a
  common slip. `expectUnlinked: true` declares the isolation intentional.
- Links name slot keys, never coordinates (DR-008). Geometry is derived: the line runs
  between the two rectangles, clipped at each boundary so it never underlaps text.

## 2.2 View

Presentation only, all optional, defaults shown. Out-of-range values are clamped with a
warning, never rejected.

```yaml
view:
  slotWidth: 200            # px, 80..480
  slotHeight: 120           # px, 60..360
  gapX: 32                  # px, 0..160
  gapY: 32                  # px, 0..160
  padding: 24               # px, 0..96
  textOverflow: wrap        # wrap | clip | overflow
  emptyEntries: ghost       # ghost | hide — slots with no data
  background: transparent   # transparent | opaque — export default
```

`emptyEntries` is author-dependent: drafting, you want holes loud (`ghost`); exporting a
partial map for a talk, you want them gone (`hide`). Neither changes what the frame
declares, which is why it is `view`.

Under `hide`, links to a hidden slot are hidden too, and the accessible table (`05
§5.9`) still lists the slot — hiding is a drawing decision, never a deletion.

Distinct from per-slot `render: false` (`01 §1.3`), which suppresses one specific slot
regardless of whether it has data.

## 2.3 Data

```yaml
data:
  s1:
    title: "Loyalty above all"
    body: >-
      Marcus believes the family's survival justifies every private cruelty.
  s2:
    title: "Truth above all"
  ns1: {}
```

Keys must exist in `frame.slots`.

## 2.4 Render

One SVG. Per-slot content, top to bottom:

1. `icon` — if set, 16px allowlisted glyph on the name's leading side. Never displaces
   text; an unknown name renders nothing plus a warning.
2. **name** — `label ?? key`. Always drawn, never truncated.
3. `title` — user content, wrapped per `view.textOverflow`.
4. Body indicator — small glyph if `body` is non-empty. Opens the popover (`05 §5.6`).

`body` is never drawn.

### Overflow

`view.textOverflow` is the author's explicit choice:

- `wrap` — wraps within slot width; slot height grows, and the whole row grows to
  match, keeping the grid rectangular.
- `clip` — clipped at the boundary with a fade mask. No ellipsis, which reads as
  content in CJK.
- `overflow` — spills outside the rectangle. Canvas bounds expand to contain it.

### Empty slots

Under `ghost` (default): dashed border, name at reduced opacity, no title area.
Obviously unfilled at a glance across a whole diagram.

Under `hide`: slot and its links are not drawn. Remaining slots keep their coordinates —
`at` is an assertion and `view` may not move things.

### Canvas sizing

```
width  = padding*2 + cols*slotWidth  + (cols-1)*gapX
height = padding*2 + Σ rowHeights    + (rows-1)*gapY
```

Row heights are uniform at `slotHeight`, growing per row when `wrap` requires it. All
geometry comes from config values, never from the live DOM — that is what makes exports
faithful (DR-014). Text measurement is the one exception (`06 §6.3`).
