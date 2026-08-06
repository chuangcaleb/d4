# ADR-0026 — A config document can never cause a network request

**Decision.** No remote frame refs, no `$ref`, no image URLs, no font URLs, no icon
URLs. Icons are referenced by allowlisted name only.

**Rejected.** Remote `$ref` for frame reuse — breaks portability, turns every shared
diagram into a tracking beacon, and taints the export canvas. Frame reuse is
specified instead as inlining at export time (`10`).

**Consequences.** The export canvas is never tainted, so `toBlob` cannot throw a
security error. Inline SVG and data URIs are rejected for icons too, since inline SVG
carries `<script>`, `foreignObject`, and event handlers.
