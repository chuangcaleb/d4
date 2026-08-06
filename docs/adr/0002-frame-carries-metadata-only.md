# ADR-0002 — Frame carries metadata only, never content

**Context.** Where is the line between `frame` and `data`?

**Decision.** `frame` declares the *slots*: identifier, display name, position,
relations, whether the slot is drawn. `data` carries what goes *into* a slot: title and
body. A frame is meaningful with no data at all; data is meaningless without a frame.

```yaml
frame:  { key: spp, label: "Second Pinch Point", at: [2, 3] }
data:   { spp: { title: "Gary finds his mentor was murdered" } }
```

**Consequences.** Any field describing *this particular story* belongs in `data`. Any
field describing *what kind of slot this is* belongs in `frame`. A frame is reusable
across works; data never is. This is also why frame reuse (`10`) is coherent as a
feature at all.
