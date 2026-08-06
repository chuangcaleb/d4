# ADR-0013 — SVG only, for screen and export

**Decision.** One renderer emitting SVG, used for both the on-screen diagram and image
export. No `<foreignObject>`.

**Rejected.** HTML/CSS on screen plus `html-to-image` for export. Faster to a first
screenshot, but two render paths means every layout fix is made twice and drift is
guaranteed, and `html-to-image` fails precisely on the font and CJK cases that matter
here. `<foreignObject>` support inside serialized SVG is inconsistent and it breaks
PNG rasterization in Safari.

**Consequences.** Manual script-aware text wrapping — one well-tested utility, paid
once. Exported images are pixel-faithful for free.
