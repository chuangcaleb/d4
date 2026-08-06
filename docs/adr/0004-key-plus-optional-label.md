# ADR-0004 — `key` plus optional `label`. No `shortcode`

**Context.** Three name fields per entry (`key`, `shortcode`, `label`) was one too
many, and a 4-unit `shortcode` cap rejected ordinary CJK abbreviations.

**Decision.** Two fields.

- `key` — the identifier, used in the data map. Drawn on the diagram when there is no
  label. Short keys are a quality-of-life convenience for writing data
  (`spp: {title: ...}`), not a requirement — long keys are legal
  (`"Second Pinch Point": {title: ...}`).
- `label` — optional. **Always** overrides the key for display, whatever the available
  space.

Rendered name is therefore `label ?? key`, one string, always.

**Rejected.** Keeping `shortcode` as a separate always-drawn mark. It only earns its
place if you want an entry whose drawn name differs from both its key and its long
name, which is a rare enough case to not tax every entry with a third field.

**Consequences.** `view.showLabels` deleted — there is only one name now, and it is
always drawn. The density ladder degrades `name + title` to `name only`, never to a
distinct short form. Key grammar had to loosen to permit spaces and capitals (DR-005).
