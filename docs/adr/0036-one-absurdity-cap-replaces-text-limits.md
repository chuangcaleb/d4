# ADR-0036 — One absurdity cap replaces the text-limit ladder

**Context.** DR-006 split text length into `recommended` (advisory, no diagnostic) and `max`
(an enforced error), both measured in the script-weighted text units of DR-015. The maxima
existed as a proxy for *drawn width*: a 60-unit title is roughly 30 CJK characters or 60
Latin, occupying about the same space.

Two things broke that. JSON Schema counts `maxLength` in characters, with no notion of script
weighting, so the limits could not be published — DR-030 left them out and accepted the
divergence. And the premise itself does not hold up: overflowing text is a layout problem,
and layout already has the density ladder (DR-017), wrapping, and truncation to deal with it.

**Decision.** Limits protect the *data*, not the rendered diagram. There is a **single uniform
absurdity cap** on every string in the format — 4096 code points — published as `maxLength`
and enforced as one code, `TEXT_TOO_LONG`.

`recommended` is **deleted**. Not demoted, not made advisory-er: there is no length feedback
of any kind, at any threshold, anywhere in the app.

The seven per-field codes — `KEY_TOO_LONG`, `LABEL_TOO_LONG`, `TITLE_TOO_LONG`,
`BODY_TOO_LONG`, `DESCRIPTION_TOO_LONG`, `RELATION_TOO_LONG`, `META_TEXT_TOO_LONG` —
collapse into `TEXT_TOO_LONG`.

**Rejected.** *Publishing nothing and keeping the weighted maxima in-app*, which is what
DR-030 chose. It leaves the contract silent about a rule the app enforces, which DR-031 no
longer tolerates.

*Redefining the limits in code units so they become publishable.* This silently halves the
budget for CJK authors, which is a worse outcome than having no per-field limit at all.

*Dropping per-field caps entirely.* The safety case is already carried by `docBytes`
(256 KiB, pre-parse), `docLines`, `docLineBytes`, `parseDepth`, and the collection count
caps — so the seven codes were adding nothing there. But `docBytes` alone permits a single
200 KiB `title`, and layout would then run grapheme segmentation and text measurement over it
against a 2-second parse timeout. That is a hang, not a squiggle. One uniform cap closes it
for one line of schema.

**Two size rules, two jobs.** The uniform cap does not replace the document-level gate and is
not made redundant by it. They bound different things and reach different places:

| | Bounds | In the contract | Applies at |
|---|--------|-----------------|------------|
| `docBytes` and the count caps | The pipeline — parse time, memory, storage | **No** — JSON Schema has no vocabulary for total document size | Pre-parse |
| The uniform cap | One absurd field inside an otherwise legal document | **Yes**, as `maxLength` | Everywhere the schema runs |

The decisive reason to keep a per-string bound is expressibility. Under DR-031 the published
schema *is* the format, and it cannot say anything about total bytes — so any size statement
the contract makes has to be per-field. Without one, the contract is silent on size entirely.

**A gap this exposes.** `docBytes` is enforced **pre-parse**, which means it fires on import
and nowhere else. Nothing gates a document assembled in the editor, so the app can build and
export a document it would then refuse to re-import. The document-size gate belongs at every
boundary that produces or accepts a document — import, export, autosave, and the editor's own
commit path — not only in front of the parser.

**Consequences.** DR-006 is superseded. DR-015 narrows to **layout only** — wrapping and
kinsoku — and no longer governs any limit.

`textUnits()` loses its last non-layout consumer, so text units, grapheme segmentation, and
script weighting move out of the headless core and ship with the renderer.

The live unit counters in the data form disappear from the editor's scope.

The code-point versus UTF-16 question that made this hard becomes moot: at 4096 the two
counting methods differ only for astral characters, and only near a bound no legitimate
document approaches. (For the record: the spec says code points, ajv counts code points, and
`yaml-language-server` counts UTF-16 code units.)
