# ADR-0016 — The vertical variant is not a rotation

**Decision.** On narrow screens the plot axis maps to screen *height*, interval sets
become narrow columns, and text stays horizontal.

**Rejected.** Rotating the horizontal layout 90°. Rotated text is hard to read, and
mixing rotated Latin with vertical CJK is worse.

**Consequences.** One code path with an orientation parameter, since the axis mapping
is the only thing that swaps. Vertical is the variant where titles fit best.
