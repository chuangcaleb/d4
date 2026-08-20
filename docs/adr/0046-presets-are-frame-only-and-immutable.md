# ADR-0046 — Presets define `frame` only, are immutable in their key set, and ship as d4 documents

**Context.** DR-033 reserved `preset` as a known optional top-level key, typed `string`, unused
until Phase 5, so that shipping presets would not force a `version` bump. DR-037 left per-preset
generated schemas open as the one way to make `DATA_ORPHAN` in-contract — a schema whose `data`
properties are exactly one preset's keys, with real editor completion of real node keys — noting
that it only works where the frame is known at build time, which is precisely the preset case
(DR-035).

`docs/adr/README.md` listed the rest as open: whether `preset:` is a load-bearing reference or an
expanding directive, and whether preset values can be overridden.

**Decision.** Four parts.

**1. A preset defines `frame` and nothing else.** A referencing document supplies `data` and
`view` freely, with no merge and no precedence rules, because there is nothing to collide with.
`frame` inside a preset document is `UNKNOWN_KEY` (DR-033), so the frame cannot be overridden.

```yaml
# yaml-language-server: $schema=https://d4.chuangcaleb.com/v1/d4.map.four-opposition-corners.schema.json
version: 1
kind: map
preset: four-opposition-corners
data:
  thesis: { title: "Loyalty above all" }
```

**2. `preset: <name>` stays in the document.** The preset artifact pins it with `const`.

**3. The key set is immutable.** Cosmetic edits (label wording, `icon`) and additive edits (a new
node key) happen in place. A **rename or removal** of a key is a **new preset name** — never a
new version of an old one.

**4. Each preset is published as a real d4 document** — a frame-only map or timeline, valid
against the base artifact, at `/v1/presets/<name>.d4.yaml`. The app bundles it and the preset
schema artifact is *generated* from it at build time.

The base artifact keeps `preset` as a plain `string` and keeps `frame` optional, so a preset
document pointed at the base artifact still validates — it just gets no `data` completion and no
orphan detection. Graceful degradation, and no conditional applicators anywhere.

**Rejected.** *Dropping `preset` from the document and deriving it from `$schema`.* The obvious
economy once the preset is encoded in its own artifact, and the objection is not the one that
first suggests itself: inline `$schema` is a real property, interoperable between YAML and JSON,
so it survives the JSON projection intact. It fails on identity. `$schema` names a *schema*, not
a *frame*, so resolution means regexing a preset name out of a URI that is optional (DR-033),
often relative (DR-031 emits `./d4.schema.json` verbatim so canonical bytes stay deterministic),
sometimes a fork's host, and sometimes a file someone renamed — each of which breaks resolution
while validation stays green. It is DR-008's mistake at document scale: meaning derived from a
location rather than from a stable name.

It also contradicts DR-041's reason for keeping `kind`. A document with no `frame` and no
`preset` is **meaningless** without its `$schema` — strip the modeline and you have a `data`
mapping and nothing that says where anything sits. Keeping `kind` for self-description while
dropping `preset` is the incoherent middle.

*A version segment in the artifact path* (`d4.map.<preset>.2026-08.schema.json`). Any version the
app must *resolve* ends up inside the `preset` value anyway, so the filename copy is either
redundant or unresolvable. If a preset needs a second generation, the name carries it
(`four-opposition-corners-2`) — ugly enough to make you think twice, which is the correct amount
of friction for breaking other people's documents.

*Polymorphic `frame: string | object`*, so that naming a preset and declaring a frame are the same
key. Conceptually the cleanest thing considered — the preset *is* the frame, one key, and each
artifact types it monomorphically so no union appears in any schema. It loses on DR-033: adding
`preset` is pre-authorised and free, while changing `frame`'s type is a format change a v1
consumer breaks on. A `version` bump for aesthetics.

*`preset` plus an overriding `frame`.* **Deferred, not dead.** If `frame` can add or replace
entries, the frame is document-dependent, so `data` cannot be closed at build time and the preset
artifact's completion becomes a lie. That blocker is DR-035, which is **provisional** — if it
softens, this reopens on its own.

*Frame by external reference.* Dead on DR-026: a config document can never cause a network
request.

*Inheriting suggested `data` from a preset.* Attractive — a preset with pre-filled example
content is a better starting point — and it fails on deletion: DR-032 treats explicit `null` as
*absent*, so against an inherited value there is no way to write "this suggestion is wrong,
remove it" without inventing a tombstone. Suggested content is therefore **copy-only**, which is
what a template already is. Deferred with `view` inheritance.

**Consequences.** `DATA_ORPHAN` becomes in-contract **for preset documents only**: the preset
artifact closes `data` with `additionalProperties: false` over exactly that preset's node keys,
so an orphan is a schema error and the editor completes real keys. For hand-rolled frames it
stays cross-field, exactly as DR-037 has it. This is DR-037's open option, taken.

**A preset document is not self-contained.** Nothing in it says where its nodes sit. That is the
price of the 95% workflow DR-037 chose, and part 4 mitigates it: the frame's home is a *document*
a third-party tool can fetch and render, not a schema it would have to introspect.

**Presets and templates collapse into one artifact.** Both are frame-only published d4 documents
differing only in how complete the frame is — a difference in content, not in kind. `§12.6`'s
separate `template` reservation retires; "template" survives as UI vocabulary for the copy
action, against "preset" for the live reference.

The immutability rule is mechanically checkable: a CI diff on a published preset document's key
set is the breaking-change gate.

DR-031's "adding a preset never moves the published artifact" survives — a new preset is a new
file, and no existing artifact enumerates preset names.
