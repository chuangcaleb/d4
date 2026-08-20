# ADR-0040 — The kinds are `map` and `timeline`, and "map" stops meaning keyed object

**Context.** The kinds were `theme-map` and `plot-structure`. Both are compound, neither says
what distinguishes them, and `plot-structure` collides with `structure`, which `CONTEXT.md
§12.6` already tells authors to avoid bare.

The distinction is clean and worth naming: one kind is **spatial**, one is **temporal**. `map`
and `timeline` say exactly that in one word each.

The obstacle is that "map" is already the most overloaded word in the project. DR-019 is titled
"`data` is a keyed map"; DR-032 talks about mapping keys; the schema uses `patternProperties`;
JavaScript has `Map`.

**Decision.** The kinds are `map` and `timeline`. Spatial versus temporal is the stated rule
for naming any future kind.

The collision is resolved by **reserving the word and renaming the collider**, not by
qualifying the kind. In specs, records, and identifiers, *map* means the diagram kind. A keyed
object is a **mapping** (YAML's term) or an **object** (JSON's) — never a "map".

Code identifiers are `MapDocument`, `MapFrame`, `TimelineDocument`. Bare `Map` is not a d4
identifier. The JS `Map` constructor stays legal as a runtime value; what is forbidden is the
*word* standing for keyed data in prose or in a type name.

**Rejected.** *Keeping `theme-map`.* Unambiguous, and it was the safe answer. It gives up the
spatial/temporal symmetry, which is the thing that makes the pair memorable and gives future
kinds a naming rule.

*Qualifying the kind* — `theme-map`, `spatial-map`. The collision returns the moment anyone
says "the map" in prose, which they will, so the qualification buys nothing outside enum
values.

*`web`, `graph`, `square`.* `web` was the best non-colliding candidate and loses to the
symmetry. `graph` invites graph-theoretic expectations — traversal, degree, connectivity — that
the format does not serve; the metaphor is cartographic, a symbolised territory, not a
theoretical graph. `square` names one instance of the frame, which `02` explicitly says the
frame does not hardcode.

**Consequences.** DR-019's title is now non-conforming prose. Under the append-only rule it is
**not edited** — the term change is logged in `CONTEXT.md §12.7`.

`§12.6` gains an entry for `map` (reserved for the kind), and the existing `node` entry
inverts: `node` was "avoid, informal for `slot`", and DR-043 makes it the real term.

`plot-structure` and `theme-map` join the retired names. `story` was already retired as the
former name for the Plot Structure kind; `plot-structure` now follows it.

A `version` bump is not at issue — no v1 document exists yet.
