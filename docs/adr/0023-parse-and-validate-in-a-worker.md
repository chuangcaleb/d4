# ADR-0023 — Parse and validate run in a Worker from Phase 1

**Context.** The parse watchdog was specified alongside a Worker scheduled for Phase 5.

**Decision.** The Worker lands in Phase 1, with layout joining it in Phase 2.

**Rejected because** `parseTimeoutMs` has no teeth on the main thread — a pathological
document blocks the very loop that would fire the timer. A Worker is the only place
`terminate()` is real.

**Consequences.** Also serves maintenance: it forces `core/` to stay free of DOM
assumptions, which keeps it testable in Node.
