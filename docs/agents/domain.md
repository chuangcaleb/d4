# Domain Docs

How the engineering skills should consume this repo's domain documentation.

## Before exploring, read these

- `GLOSSARY.md` at the repo root.
- ADRs in `docs/adr/` that touch the area you're about to work in.

If these don't exist, proceed silently. Don't suggest creating them upfront:
`/domain-modeling` creates them when a term or decision is resolved.

## Use the glossary's vocabulary

Name domain concepts as `GLOSSARY.md` defines them. Don't drift to synonyms it
avoids. If a concept is missing, reconsider the word or note the gap for
`/domain-modeling`.

## Keep accepted ADRs as written

An ADR on `main` is a record. When a decision changes, write a new ADR that names the
one it replaces.

## Flag ADR conflicts

If your output contradicts an ADR, say so explicitly. Don't silently override it.
