# ADR-0017 — Label density ladder, then honest scrolling

**Context.** "Legible without scrolling" and "50 points on a 360px screen" cannot both
hold.

**Decision.** `labelDensity: auto` walks an explicit ladder — full → short → markers →
markers with a legend — stopping at the first level that fits. If the ladder bottoms
out, the app scrolls, shows a sticky mini-axis, and states the reason in one line.
An explicit `labelDensity` disables the ladder; the user's choice wins even when it
overflows.

**Rejected.** Silent clipping, and shrinking text below the 11px floor.

**Consequences.** Export ignores viewport constraints entirely and always renders at
the requested density and full canvas length. The trade is documented in the UI rather
than hidden.
