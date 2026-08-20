# 10 — Roadmap

Out of scope for v1 (Phases 0–5). Each with the reason and the cost, so it can be
revisited with information rather than re-argued from scratch.

## Tier 1 — natural next steps

**In-place editing on the diagram.** Click a node, edit its title on the canvas.
Deferred because it needs either `<foreignObject>` (rejected, DR-013) or a positioned
HTML overlay mirroring the SVG geometry. The overlay is viable — the layout object
already provides absolute rects — and does not fork the renderer. Bodies stay in the
popover. *~1 week; main risk is scroll/zoom sync.*

**Markdown code-block renderer.** ```` ```d4-data ```` blocks rendered in a docs site or
notes app (`01 §1.5`). A markdown document wants to reference a shared frame rather than
inline 200 lines, so it resolves `preset=` against the published preset documents (DR-046).
Also needs a sandboxed iframe and its own CSP. *~2 weeks.*

**Frame reuse for hand-rolled frames.** Presets already cover the published case: a
frame-only d4 document, referenced live by `preset:` (DR-046). What remains is reuse of a
frame *you* authored. The naive version is a remote `$ref`, which violates the no-network
rule (DR-026). The correct version is a local library with **inlining at export time**: the
document always carries its full frame, and a hint detects divergence. *~1 week, plus a
frame-diff view so drift is visible.*

**SVG font embedding.** Subset and base64-embed fonts so exported SVG renders
identically everywhere. Deferred because subsetting CJK is genuinely hard — a full font
is 10–20MB and a correct subset requires parsing glyph coverage of the actual content.
PNG already solves sharing. *~1 week with `fontkit`/`subset-font`, plus a build-time font
pipeline.*

**PDF and print export.** Mostly solved by SVG plus a print stylesheet. A dedicated PDF
path only matters for multi-page or vector-precise output. *2–3 days for print CSS, ~1
week for real PDF.*

## Tier 2 — capability expansion

**More diagram kinds** — character relationship graph, scene grid, beat sheet, tension
curve. Deferred because v1 must prove the frame/view/data pattern on two kinds first. The
`kind` discriminator makes this additive. *A character graph is the first kind that
genuinely needs free-position layout, which would justify a graph library. Every v1 kind
deliberately does not.*

**Per-entry style overrides.** Override colour or shape for one specific entry. Distinct
from the colour deferral itself (DR-045), which is about whether colour exists at all; this
is about it being addressable *per entry*. Deferred because it introduces the three-way
keying DR-003 avoided: a fourth mapping keyed by frame key, with its own orphan class. If
added it is a `style` mapping — never inside `data`, so the markdown projection stays clean,
and never merged into `view`, which is keyed by nothing. *~3 days plus a sanitizer extension
and a `STYLE_ORPHAN` diagnostic.*

**Markdown in `body`.** Deferred because it means adding a parser, sanitizer, allowlist,
and test suite to a codebase whose current guarantee is "no HTML is ever constructed".
That guarantee is cheap to keep and expensive to reinstate. Bodies never render on the
diagram, so the payoff is limited to the popover. *~1 week including security work.*

**Non-normalized axes** — page numbers, word counts, scene numbers instead of 0–1.
Deferred because the normalized axis is what keeps position expressions and retiming
simple. Add it as a **display transform** in `view`, where the rest of the axis already
lives (DR-045): `axisDisplay: { unit: 'pages', total: 320 }`, mapping `t` to a label without
changing the stored model. *~3 days as a display transform. Weeks and a format break as a
model change — do it as a display transform.*

**Comparison / diff view.** Deferred because canonical serialization already makes text
diffs readable in git. *~1 week for a structural view.*

## Tier 3 — infrastructure

**Strict `style-src`** (dropping `'unsafe-inline'`). Route dynamic colours through CSSOM
against a static token stylesheet. Deferred past v2: near-zero payoff given no HTML is
constructed from document content, against a real cross-browser staging matrix — engines
disagree on whether CSSOM writes fall under `style-src` (DR-022). Pure hardening, no
format or UI consequences. *~2 days plus standing CI cost.*

**Sharing links.** URL-encoded documents hit length limits at these sizes, and auto-import
from a URL is forbidden (`07 §7.7`). Would need a storage backend, changing the app from
a client-side tool into a service.

**Collaborative editing.** Needs a backend, presence, and CRDTs. The document is small
enough that Yjs on the tree is feasible; the surrounding infrastructure is the real cost.

**Version history.** Git already provides this for exported files.

**Mobile in-place editing.** Explicitly last. The mobile priority is a legible,
exportable read view; editing happens through the form surfaces, already fully
functional there.

## Permanently rejected

| Idea | Why |
|------|-----|
| Remote `$ref` / URL frame loading | Breaks portability, turns every shared document into a tracking beacon, taints the export canvas (DR-026) |
| Icon or image URLs in config | Same, plus arbitrary-content injection |
| Inline SVG in config | Carries `<script>`, event handlers, `foreignObject` |
| `dangerouslySetInnerHTML` anywhere | No use case justifies it here |
| A graph layout library for v1 kinds | Both v1 diagrams have derived positions. Force layout would be strictly worse output plus a dependency |
| Auto-import from URL hash or query | Phishing surface |
| Silent truncation of over-limit text | Hostile, and destructive with IME composition |
| Refusing to render a **cross-field**-invalid document | DR-012, and DR-034 narrows it: a document that fails the *published contract* does refuse, and offers the read-only raw view. Tiling, references, collisions and orphans still draw annotated |
| Measuring text limits in pixels | Font-dependent, platform-unstable, unpredictable (DR-015). Moot since DR-036: there is one cap, counted in code points |
| Arrays instead of keyed mappings in `data` | Reorder drift and noisy diffs (DR-019). Extended to every frame collection by DR-044, except the two whose order is semantic |
| Warning on text past a recommended length | Reports taste as a finding, trains people to ignore findings (DR-006) — and there is no longer a recommended length to pass. DR-036 deleted the ladder for one absurdity cap |
