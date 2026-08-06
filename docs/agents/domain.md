# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root
- **`docs/adr/`** — read ADRs that touch the area you're about to work in.
- **`docs/specs/`** — `00-index.md` is the map; read the spec file covering the area
  you're about to work in. These specs are normative, not aspirational.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

```
/
├── CONTEXT.md              ← glossary + ubiquitous language
├── docs/
│   ├── adr/                ← ADR-0001 … ADR-0026, append-only
│   └── specs/               ← 00-index.md … 11-tech-stack.md
└── src/                     ← does not exist yet
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_

ADRs in this repo are append-only — never edit an existing record. A reversal is a new
ADR that supersedes the old one, so the reasoning that led somewhere wrong stays
visible. Reference records as `DR-NNN` in prose (the specs already do) and as
`docs/adr/NNNN-*.md` when linking.
