# d4 — data-driven drama diagrams

Web app for authoring and rendering narrative structure diagrams — Map and Timeline in v1.
Pre-implementation: the specs in `docs/specs/` are complete, the code is not written yet.
`docs/specs/` is mid-revision against DR-038…DR-047 and lags the records.

## Agent skills

### Issue tracker

Issues and PRDs live as GitHub issues, driven by the `gh` CLI. See
`docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary, label strings unchanged: `needs-triage`, `needs-info`,
`ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. `CONTEXT.md` is the naming authority, `docs/adr/` holds append-only
decision records (`DR-NNN` → `docs/adr/NNNN-*.md`), `docs/specs/` holds the normative
specs. See `docs/agents/domain.md`.
