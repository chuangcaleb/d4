# ADR-0007 — No document `id`; `version` not `narrative`

**Context.** The document carried `narrative: 1` as a version and `id: 01J8ZK3Q2P` as
an identifier.

**Decision.** The version key is `version`. There is no `id`.

**Rejected.** Keeping `id`. It existed for autosave keys and import de-duplication,
both of which are *application storage* concerns, not properties of a portable
document. The local store generates its own identifier and maps it to a document; the
file stays clean. An id in the file is also noise in every git diff and a weak trace
carried between people who share diagrams.

**Consequences.** `kind` is the format discriminator, and the project wrapper becomes
`kind: project` rather than a separate `narrativeProject` key. Importing the same file
twice produces two documents, which is already the specified import behaviour
(`07 §7.7`).
