# d4 — Spec Index

Web app for authoring and rendering narrative structure diagrams. Two kinds in v1:
**Map** (spatial) and **Timeline** (temporal). Each diagram is one portable document
carrying its structure, presentation, and content together.

## Files

| # | File | Read if you want |
|---|------|------------------|
| 00 | `00-index.md` | This page. Decisions at a glance |
| 01 | `01-config-document.md` | The portable format, and the contract that defines it |
| 02 | `02-map.md` | Map frame, view, data, render |
| 03 | `03-timeline.md` | Timeline frame, view, data, render |
| 04 | `04-validation.md` | Severity, blocking, error codes, quick fixes |
| 05 | `05-ui-architecture.md` | Surfaces, generated form, debounce, docs pages |
| 06 | `06-rendering.md` | Layout math, text metrics, export |
| 07 | `07-limits-and-safeguards.md` | `LIMITS`, safe parsing, injection defence |
| 08 | `08-internationalization.md` | Text units, wrapping, bidi, fonts |
| 09 | `09-phases.md` | Phases 0.5 through 5, exit criteria each |
| 10 | `10-roadmap.md` | Deferred, with cost. Permanently rejected |
| 11 | `11-tech-stack.md` | Dependencies, module boundaries, testing |

Two files carry authority the others defer to: [`CONTEXT.md`](../../CONTEXT.md) for
naming, [`docs/adr/README.md`](../adr/README.md) for rationale. Specs 01–11 state what
the system *is* and stay terse; when one says "because", it links to a DR instead of
arguing in place.

## Decisions at a glance

The **published JSON Schema is the normative contract** — one self-contained artifact per
kind, `d4.map.schema.json` and `d4.timeline.schema.json` (DR-031, DR-041). It states every
rule it can express; a narrower, named set of violations refuses to render (DR-034,
DR-039). Everything the schema cannot express — reference resolution, coordinate
collisions, `DATA_ORPHAN`, `integrity` — is checked in-app and drawn rather than refused
(DR-011, DR-012).

See [`docs/adr/README.md`](../adr/README.md) for the full decision index.
