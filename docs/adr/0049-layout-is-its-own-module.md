# ADR-0049 — `core` is the format; `layout` is its own module

**Context.** `11 §11.2` put `layout/` inside `core/`, and described `core` as "no React, no DOM
**(except metrics)**". That parenthesis was the tell. Text measurement needs `OffscreenCanvas`,
so the module that was supposed to be the portable, headless definition of the format carried
a browser dependency for the benefit of one subtree.

The consumer this gets wrong is the one DR-031 exists to serve. Once the published schema is
the normative contract, a real use of this project is **the format alone** — validate
documents in CI, generate them from a script, read them in another tool — with no drawing
anywhere. Under the old boundary, taking the format meant taking geometry, wrapping tables,
kinsoku, and a canvas.

DR-036 already asked for this and named it a consequence rather than a decision: narrowing
DR-015 to layout, it said text units, grapheme segmentation and script weighting "move out of
the headless core and ship with the renderer." That move had nowhere to land, because there
were only two candidate modules and neither fit — geometry is not format, and it is not
drawing either.

**Decision.** Three modules where there were two.

| Module | Contains | May import |
|--------|----------|------------|
| **`core`** | Format, codec, validation, `LIMITS`. **No React, no DOM at all.** | nothing |
| **`layout`** | Pure geometry, and the text measurement it needs. No React, no `window`. | `core` |
| **`render`** | React, SVG. Turns geometry into elements, computes nothing. | `layout`, `core` |

`core` becomes what its name claims: the format and nothing else, importable from Node, a
worker, a CI script, or someone else's tool. The DOM carve-out is **deleted**, not relocated
into a comment.

`layout/` takes `map.ts`, `timeline.ts`, `lanes.ts`, `density.ts`, and the whole `text/` group
— `units`, `segment`, `kinsoku`, `wrap`, `metrics`. `TextMetrics` stays an **injected
interface**, so layout functions themselves touch nothing: tests inject a stub, and
`layout/metrics.ts` holds the one `OffscreenCanvas` implementation, which is worker-safe by
construction (DR-023 puts layout in the worker from Phase 2).

**Rejected.** *Moving `layout/` under `render/`.* The obvious two-module fix, and it forfeits
what DR-014 bought: layout must run in Node with stubbed metrics, and `11 §11.3` snapshots the
layout object as JSON with no browser. Under `render/` it inherits a React-and-SVG-only
boundary and both go away.

*Keeping `layout/` in `core/` and living with the parenthesis.* The status quo. It is one word
in a spec and a canvas in every consumer's dependency graph.

*Naming the module `geometry`.* Removes the graphical connotation outright, and breaks more
than it fixes: `§12.6` reserves `layout` **for computed geometry**, the types are `MapLayout`
and `TimelineLayout`, and the functions are `layoutMap` and `layoutTimeline`. A `geometry/`
directory exporting `layoutMap` is worse than the connotation.

**Consequences.** The boundary rules gain a middle term. `core` imports nothing. `layout`
imports `core` only. `render` imports both and does no arithmetic. No pixel is emitted in
`core` or `layout`; no arithmetic happens in `render`.

DR-036's orphaned consequence lands. Text units, segmentation and script weighting sit in
`layout/text/`, which is also the honest statement of what they are for: they govern no limit
and have no consumer outside wrapping.

`§12.6`'s reservation of `layout` for computed geometry is **strengthened** rather than
strained — the module and the term now name the same thing, and the graphical sense stays
forbidden.

Phase ordering is unaffected. `09` already ships format and codec in Phase 0 and text metrics
with the first renderer in Phase 2; this record only says which directory each lands in.

A fourth module is not created for the schema artifacts. They are generated files committed
under `core/schema/`, and a consumer who wants only the artifact takes the published URL, not
a module (DR-041, DR-048).
