# 05 — UI Architecture

## 5.1 Surfaces

| Surface | Purpose |
|---------|---------|
| **Frame editor** | The shape. Nodes, coordinates, edges, interval sets, points |
| **Data editor** | The content. A form generated *from* the frame |
| **Diagram** | Rendered SVG, plus the **view panel** — the document's `view` group |

Three document groups, three surfaces, one each. Presentation controls sit beside the
thing they change, not buried in a structural editor.

## 5.2 Responsive layout

**Desktop (≥ 1024px)** — split view, resizable divider, ratio persisted:

```
┌──────────────────────┬──────────────────────┐
│ [Frame] [Data]  tabs │  Diagram      [view] │
│  editor pane         │  (sticky, own scroll)│
├──────────────────────┴──────────────────────┤
│ status: 3 errors · 1 warning · 4 unfilled   │
└─────────────────────────────────────────────┘
```

**Tablet (640–1023px)** — same split, 50/50 default, tabs collapse to icons.

**Mobile (< 640px)** — full-screen surface swap via a bottom tab bar. Swipe between
adjacent tabs. Tab state survives reload.

Breakpoints are container-query based, so panes behave correctly when the divider is
dragged narrow.

## 5.3 Frame editor

Collapsible sections mirroring the frame object, advanced blocks collapsed:

```
▸ Document              title, author, locale, notes
▾ Nodes / Interval sets      ← primary work area
▸ Edges / Points
▸ Integrity
```

Sizing and overflow are **not** here — they are `view` (§5.4).

**Map nodes.** A list, each row: key, label, coordinate stepper, delete. Beside it a
**grid picker** — a clickable coordinate matrix showing occupied cells; click empty to
add, drag occupied to move. Canvas bounds are implicit (`cols = max(col)`,
`rows = max(row)`, each axis capped `1..10`, DR-042), so the picker sizes itself from
the placed nodes plus one spare row and column to grow into. The one place drag earns
its cost, because coordinate entry by stepper is genuinely painful.

**Edges.** A table of two node selects and nothing else. Selects list nodes by their
rendered name. Adding the same unordered pair twice is unrepresentable (`uniqueItems`),
and so is a self-pair.

**Interval sets.** Accordion cards. Each lists intervals with a single `at` input
accepting decimal (`0.25`) or percent (`25%`), normalized on blur. The **coverage
strip** at the top of each card previews the *derived* tiling live — each interval's
span running to the next interval's `at`, the last to `1` — and hatches the head band
red when no interval starts at `0` (`SET_HEAD_UNCOVERED`, DR-038, DR-039). Gaps and
overlaps are unrepresentable, so the strip has nothing else to flag. Generator buttons
for halves, thirds, quarters, fifths, eighths fill a set in one click; templates, not
defaults.

**Points.** Interval sets are anonymous, so nothing selects a set. A table: key, label,
position mode select (`literal | after | before | center`), then a number input or
interval select. The resolved decimal shows read-only beside it, live.

## 5.4 View panel

Attached to the Diagram surface — a collapsible sidebar on desktop, a sheet on mobile.

```
▾ Size          nodeWidth / trackHeight, gaps, padding, canvas length
▾ Text          textOverflow, labelDensity, tickFormat, ticks
▾ Empty entries emptyEntries: ghost | hide
▾ Export        background: transparent | opaque
  [ Reset view to defaults ]
```

- Sliders paired with number inputs, on the 80ms leading+trailing debounce (§5.6).
- **Reset** clears the whole `view` block. Needs no confirmation: nothing in `view` is
  content, so nothing can be lost.
- Fields differing from defaults are marked, since only those are serialized.
- `view` is fully in-contract: every field is bounded, and a value outside its bound is
  `VIEW_VALUE_OUT_OF_RANGE`, which refuses to render (DR-034, DR-045). The panel's own
  inputs are bounded to those same ranges, so the panel itself cannot produce one.
- `view` is out of scope for Phases 0 and 1 (DR-045); see `09`.

## 5.5 Data editor — generated form

Derived from the frame, not authored:

1. Read frame entries in declaration order.
2. Group: Map is flat — no slot types exist. Timeline groups by interval set, then a
   Points group. Either way `data` is one flat mapping keyed by frame key (DR-047); the
   grouping is a form affordance only.
3. Render a field group per entry:

```
┌ Second Pinch Point ─────────────────────── ✓ filled ┐
│ Gary finds his mentor was murdered                   │
│ ┌─────────────────────────────────────────────────┐ │
│ │ The Mafia connection reframes every earlier...  │ │
│ └─────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────┘
```

- Header shows the rendered name (`label ?? key`) and a fill chip
  (`empty | partial | filled`).
- No length feedback at any threshold (DR-036): no counters, no live unit tally. The
  only bound is the one uniform absurdity cap (4096 code points), reported as
  `TEXT_TOO_LONG`.
- Input is never hard-blocked or truncated against that cap.
- Jump-to-next-empty control. With 50 points, hunting for holes by scrolling is the main
  friction.

### IME correctness

- Never mutate value during `compositionstart`…`compositionend`.
- Debounce timers reset on `compositionupdate`; commit only after `compositionend`.
- Never use `maxLength` — it truncates composing text destructively.

## 5.6 Debounce budgets

| Trigger | Consumer | Delay |
|---------|----------|-------|
| Data text edit | Diagram re-render | 200ms |
| Data text edit | Full validation | 300ms |
| View / frame numeric edit | Diagram re-render | 80ms, leading + trailing |
| Frame structural edit | Regenerate data form | 250ms |
| Frame structural edit | Diagram re-render | 250ms |
| Any edit | Autosave | 1000ms, plus flush on `visibilitychange` / `beforeunload` |
| Field blur | Full validation | 0ms |

- Trailing edge everywhere except the numeric case, so the first drag frame is immediate.
- Timers cancel and flush on surface switch, so the diagram is never stale on arrival.
- Diagram render wrapped in `startTransition`; text input never blocks on it.
- Layout is memoized on `(frame, view, data)` identity. The document is immutable, so
  reference equality is a valid cache key.
- The generated form is keyed by the entry's mapping key, never array index, so adding or reordering
  entries never steals focus.

## 5.7 Body popover

`body` is never on the diagram. Reachable from the diagram's body indicator, the data
form textarea, and the diagnostics panel.

Native `popover` with CSS anchor positioning where supported, falling back to a
positioned layer. Content is a plain text node, never `innerHTML`. Shows name, title,
and body. Read-only from the diagram in v1; a pencil affordance
switches surface and focuses the field.

## 5.8 State

```ts
type AppState = {
  doc: Document;                 // immutable, canonical
  draft: DraftText;              // uncommitted in-flight text by field path
  diagnostics: Diagnostic[];     // derived, debounced
  ui: { surface, splitRatio, selection, collapsedSections };
  history: { past: Document[]; future: Document[] };   // cap 50 each
};
```

`useReducer` + context. Zustand only if selector granularity measurably matters.

- Undo snapshots the whole document — a few hundred KB at most, so structural sharing is
  unnecessary complexity. Coalesce continuous typing into one entry per 800ms idle gap.
- `draft` holds in-flight text so debouncing never loses characters.
- Selection is shared across surfaces: selecting an entry in the form highlights it in
  the diagram and back.

## 5.9 Persistence

- Autosave to `localStorage` under a **store-generated** local id — the document itself
  carries none (DR-007). An index lists `{localId, kind, title, updatedAt}`.
- On load, offer recovery rather than restoring silently.
- Refuse to save above 2 MB total, warn at 1.5 MB, never fail silently.
- Export always available: `.yaml`, `.json`, `.svg`, `.png`.
- Import via file picker, drag-drop, or paste. All three untrusted (`07 §7.7`).

## 5.10 Accessibility

- The diagram is `role="img"` with an `aria-label` summarizing counts, plus a
  visually-hidden table listing every entry's name, title, and position. Serves screen
  readers and doubles as a plain-text export.
- Full keyboard operation including the grid picker (arrows to move, `Enter` to place).
- Focus visible everywhere; focus order follows frame declaration order.
- Colour is never the sole channel: names always render, error marks use hatching.
- `prefers-reduced-motion` disables pulses and transitions.
- SVG uses absolute px so exports are stable; a zoom control compensates.

## 5.11 Docs pages

Five pages, routes of the same build (DR-020).

| Route | Contents |
|-------|----------|
| `/docs/concepts` | Frame, view, data. Why they travel together |
| `/docs/map` | Nodes, implicit canvas bounds, edges as unordered key pairs, a worked semiotic square |
| `/docs/timeline` | Axis, interval sets, start-only intervals, points, position expressions |
| `/docs/errors` | Every code, anchored, with cause and fix. Generated from the registry |
| `/docs/text-and-languages` | Wrapping, segmentation, and script weighting — layout concerns only (DR-036) |

MDX compiled at build time; no runtime parser ships. Pages import from `core/`, so the
limits table and error reference are generated and cannot drift. Routing is a `switch`
on `location.pathname`; docs routes are lazy-loaded.
