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
| 12 | `12-glossary.md` | **Every term, defined once.** Reserved names, rename log |
| 13 | `13-decisions.md` | **Why.** Append-only decision records |

Two files carry authority the others defer to: `12` for naming, `13` for rationale.
Specs 01–11 state what the system *is* and stay terse; when one says "because", it links
to a DR instead of arguing in place.

## Decisions at a glance

| # | Decision |
|---|----------|
| DR-001 | The shape-definition group is `frame`, not `schema` — collision, not concept |
| DR-002 | `frame` carries slot metadata only. Content lives in `data` |
| DR-003 | Three groups — `frame`, `view`, `data` — always in one document. `view` can never change an assertion |
| DR-004 | `key` plus optional `label`. No `shortcode`. Drawn name is `label ?? key` |
| DR-005 | Keys may be long and mixed-case. Case-fold collisions are an error |
| DR-006 | Recommended lengths are advisory and produce no diagnostic. Only maxima are enforced |
| DR-007 | `version`, not `narrative`. No document `id` |
| DR-008 | Links reference slot keys, never coordinates |
| DR-009 | Point positions may be symbolic, so retiming moves them |
| DR-010 | Interval keys are globally unique |
| DR-011 | `coverage: complete` by default, and coverage errors are drawn |
| DR-012 | Rendering never hard-fails. A diagram draws its own wounds |
| DR-013 | SVG only, screen and export. No `foreignObject`, no `html-to-image` |
| DR-014 | Layout is pure functions. No DOM except cached text metrics |
| DR-015 | Text measured in script-weighted units, never `String.length` |
| DR-016 | The vertical variant is not a rotation |
| DR-017 | Explicit density ladder, then honest scrolling with a notice |
| DR-018 | "Strip plus detail panel" dropped |
| DR-019 | `data` is a keyed map, never an array |
| DR-020 | Docs are five MDX pages in the app. No docs framework, no router |
| DR-021 | Plain Vite. No Vite+ |
| DR-022 | CSP ships with `style-src 'unsafe-inline'`; tightening deferred |
| DR-023 | Parse and validate run in a Worker from Phase 1 |
| DR-024 | Phase 1 ships without a renderer |
| DR-025 | Eight dependencies. Everything else excluded with a reason |
| DR-026 | A config document can never cause a network request |

Full records in `13-decisions.md`.
