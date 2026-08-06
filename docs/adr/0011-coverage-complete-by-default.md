# ADR-0011 — `coverage: complete` by default, and errors are drawn

**Context.** How does a missing quarter become impossible to overlook?

**Decision.** An interval set asserts `coverage: complete` unless it says otherwise,
meaning it must tile the axis exactly. Violations are **drawn** — hatched red bands
across gaps, cross-hatched overlaps, red pins for inverted ranges — not merely listed.

**Consequences.** Default is the stricter, louder option, because without a declaration
there is nothing to violate. Hatching is an SVG `<pattern>`, so it survives PNG
rasterization and reads in greyscale; colour is never the only channel.
