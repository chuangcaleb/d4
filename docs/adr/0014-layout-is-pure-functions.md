# ADR-0014 — Layout is pure functions

**Decision.** `layoutThemeMap` / `layoutPlot` are pure functions of
`(document, metrics, orientation)` returning absolute geometry. The React layer maps
that to SVG elements and computes nothing.

**Consequences.** Layout is snapshot-testable without a browser. Export and screen
consume the identical layout object, which is what makes export faithful. The single
DOM dependency is cached text measurement, injected as an interface.
