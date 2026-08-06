# Narrative Diagrams — Spec Index

Web app for authoring and rendering narrative structure diagrams. Two kinds in v1:
**Theme Map** and **Plot Structure**. Each diagram is one portable document carrying its
structure, presentation, and content together.

## Files

| # | File | Read if you want |
|---|------|------------------|
| 00 | `00-index.md` | This page. Decisions at a glance |
| 01 | `01-config-document.md` | The portable format |
| 02 | `02-theme-map.md` | Theme Map frame, view, data, render |
| 03 | `03-plot-structure.md` | Plot Structure frame, view, data, render |
| 04 | `04-validation.md` | Severity model, error codes, quick fixes |
| 05 | `05-ui-architecture.md` | Surfaces, generated form, debounce, docs pages |
| 06 | `06-rendering.md` | Layout math, text metrics, export |
| 07 | `07-limits-and-safeguards.md` | `LIMITS`, safe parsing, injection defence |
| 08 | `08-internationalization.md` | Text units, wrapping, bidi, fonts |
| 09 | `09-phases.md` | Six phases, exit criteria each |
| 10 | `10-roadmap.md` | Deferred, with cost. Permanently rejected |
| 11 | `11-tech-stack.md` | Dependencies, module boundaries, testing |

Two files carry authority the others defer to: [`CONTEXT.md`](../../CONTEXT.md) for
naming, [`docs/adr/README.md`](../adr/README.md) for rationale. Specs 01–11 state what
the system *is* and stay terse; when one says "because", it links to a DR instead of
arguing in place.

## Decisions at a glance

See [`docs/adr/README.md`](../adr/README.md) for the full decision index.
