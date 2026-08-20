# ADR-0048 — The schema is attached by an inline `$schema` property; the modeline retires

**Context.** `01 §1.5` emitted a `# yaml-language-server: $schema=` comment as the first line
of every canonical YAML document, and DR-032 documented two constraints that comment inherits
from the editor's own parser: whitespace after `#` is required, and the schema path may not
contain spaces. It also gave the modeline precedence over an inline `$schema` property when
both are present.

DR-032 then established, and DR-046 relied on, the fact that undercuts all of that: **inline
`$schema` is a real property, not a comment.** It is interoperable between YAML and JSON and
survives the JSON projection intact. `yaml-language-server` honours it as one of its three
attachment mechanisms, alongside URI globs and the modeline.

So the format carried two mechanisms for one job, and the redundant one is the one with the
parser quirks.

**Decision.** A document attaches its contract with an **inline `$schema` property**, in YAML
and JSON alike. The modeline is **not emitted and not required**.

```yaml
$schema: https://d4.chuangcaleb.com/v1/d4.timeline.schema.json
version: 1
kind: timeline
```

`$schema` stays **optional** and stays a known key that never triggers `UNKNOWN_KEY`
(DR-031, DR-033). What changes is that it is now the *only* way the format attaches a schema,
so `01 §1.5`'s "one leading comment, the only comment ever emitted" clause is deleted rather
than reworded. Canonical serialization emits **no comments at all**.

A consumer who prefers a modeline, or a URI glob in their editor settings, is not prevented
from using one — the editor resolves whichever mechanism it finds. The format simply stops
specifying one.

**Rejected.** *Keeping the modeline as the YAML mechanism and `$schema` as the JSON one.* The
status quo. It reads as symmetry and is really two code paths, two failure modes, and a
precedence rule, for a property that already works in both formats.

*Keeping both and dropping the precedence rule.* Precedence exists because both can disagree.
Removing the rule without removing a mechanism leaves the disagreement undefined.

*Making `$schema` required, now that it is the sole mechanism.* Tempting once it is
load-bearing, and wrong for the same reason DR-033 kept it optional: a document pasted into
the app, or handed over as JSON interchange, is a valid document whether or not anyone
recorded where its schema lives. Requiring it would also make every hand-typed fragment
invalid before its second line.

**Consequences.** `kind` and `preset` are **unaffected**, and this is worth stating plainly so
it is not re-asked: the case for deriving either one from `$schema` does not improve when
`$schema` becomes a real property, because DR-046 already rejected it **on that assumption**.
It withdrew the modeline objection explicitly and rested on identity instead — `$schema` names
a *schema*, not a *frame*; it is optional, and an optional key cannot carry identity; and
resolution would mean regexing a name out of a URI that is often relative, sometimes a fork's
host, and sometimes a file someone renamed, each of which breaks resolution while validation
stays green. That is DR-008's mistake at document scale: meaning derived from a location
rather than from a stable name.

DR-041's first reason for keeping `kind` is untouched — a blank frame is valid in both kinds,
so `frame: {}` sniffs as neither and the app needs `kind` to choose a parser.

DR-041's third reason needs **restating, not deleting**. It read "keeps a document
self-describing when the modeline is gone." The durable form is *when `$schema` is absent* —
which is a standing possibility by decision, not an accident of comments being fragile.

Two of DR-032's constraints lose their subject: the whitespace-after-`#` regex and the
no-spaces-in-path rule were properties of the modeline. The third survives and is now more
important, because it is the only remaining relative-path rule: a **relative** `$schema`
resolves against the document's own directory, so a consumer can vendor the artifact beside
their documents and validate fully offline. That is why the filename keeps its `d4.` prefix
(DR-041).

DR-031's build-time-constant rule stands and its example was already stale twice over. The
emitted value is `./d4.<kind>.schema.json` before deployment and
`https://d4.chuangcaleb.com/v1/d4.<kind>.schema.json` after — never `./d4.schema.json`, which
DR-041 deleted, and never a path derived from the document's own location, which would make
identical documents serialize to different bytes.

`$schema` sorts first in canonical key order, which it already did.

**Do not confuse the two `$schema` keywords.** A *document*'s `$schema` names the d4 artifact
it validates against. An *artifact*'s own `$schema` names JSON Schema draft 2020-12, and
DR-031's first authoring constraint — TypeBox never emits it, and `yaml-language-server`
silently falls back to draft-07 semantics without it — is about the artifact and is
completely unaffected by this record.
