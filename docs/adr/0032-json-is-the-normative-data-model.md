# ADR-0032 — JSON is the normative data model; YAML is a restricted surface syntax

**Context.** `01 §1.5` said "YAML is the human format, JSON the interchange format. Both
import" — a statement about serialization, not about meaning. Once the JSON Schema is the
normative contract (DR-031), the format needs one *data model*, and JSON Schema's is JSON's:
string keys, no timestamps, no `NaN` or `Infinity`.

There is no such thing as a YAML Schema standard. YAML is validated by JSON Schema, through
the `# yaml-language-server: $schema=` modeline that `01 §1.5` already emits. So the two
formats need one artifact and two attachment mechanisms, not two schemas. What they do need
is a definition of exactly which YAML maps losslessly onto JSON — because any construct a
YAML parser resolves differently from its JSON projection is a place where the editor and
the app disagree, which is the class of bug DR-031 exists to eliminate.

**Decision.** A document is valid **iff its JSON projection validates**. YAML is a surface
syntax with a lossless mapping onto that model. Spec examples stay in YAML, because people
read them.

The **d4 YAML profile** is the subset that maps losslessly. Beyond the anchors, aliases,
merge keys, and custom tags already rejected by `07 §7.3`, these are errors
(`YAML_PROFILE_VIOLATION`):

- Non-string mapping keys (`1: foo`, `true: foo`)
- Duplicate mapping keys — YAML says error, many parsers say last-wins
- Multi-document streams (`---` separated)
- `.inf`, `-.inf`, `.nan` — no JSON representation exists

The YAML 1.2 **core schema** is pinned by name, as an explicit option on the `yaml` library
alongside the `merge`, `customTags`, and `uniqueKeys` options `07 §7.3` already sets. This is
what makes `createdAt: 2026-07-31T00:00:00Z` a string rather than a Date, and what stops
`on`/`yes`/`off` resolving as YAML 1.1 booleans.

Three consequences of the model, each of which needs to be true in the schema:

- **Timestamps are strings**, `format: date-time`.
- **Numbers** are parse-permissive and emit-canonical: any YAML-legal finite number is
  accepted on parse, while `01 §1.5` cl. 7's canonical form governs output.
- **Explicit `null` on an optional scalar is accepted as absent.** `label: null` is a
  reasonable thing for a person to write; punishing it teaches nothing. Emission still omits
  empty optionals rather than writing `null`.

**Key casing is a rule, not a habit.** Format keys are **camelCase**, enum values are
**kebab-case**, and matching is **exact** — there is no case-insensitive fallback, because a
schema cannot express one. `emptyentries` is an unknown key (DR-033), not a near-miss to be
helpfully corrected. Kebab-case format keys are therefore forbidden, which is a real
constraint given that YAML authors reach for them naturally.

**Rejected.** *A permissive profile that coerces rather than rejects.* Coercion is where the
editor and the app diverge invisibly: the editor validates what you wrote, the app validates
what it decided you meant.

*Publishing a second, YAML-specific schema.* Nothing to publish — the modeline points at the
same file.

**Consequences.** NFC normalization of keys (`01 §1.3`) has no JSON Schema vocabulary and
stays **out of contract** — enforced in-app only, on the same shelf as tiling and reference
resolution.

Two modeline constraints, from the editor's own parser: the regex requires **whitespace
after `#`** (`#yaml-language-server:` does not match), and the schema path **cannot contain
spaces**. The modeline also outranks an inline `$schema` property when both are present.

Relative modeline paths resolve against the **document's own directory**, not the workspace
root, so a consumer can vendor `d4.schema.json` beside their documents and validate fully
offline.
