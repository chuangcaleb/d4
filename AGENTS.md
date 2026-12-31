Branch `archive/v0` is the old codebase: a source of ideas, not of decisions
or reasons. Justify every suggestion from the current repo or the user's words.

Keep the repo AI-vendor-agnostic: no lock-in to one provider or model.

Before changing the web editor's look, layout or labels, read `DESIGN.md`.

## Implementing a ticket

- While iterating, run browser tests in one browser: `pnpm test:browser --project=chromium-wide`. Run the full suite once at the end.
- Review sub-agents read the diff; they run no tests.
- After the review fixes, push the branch and open a PR with the `pr` skill. The maintainer decides when to merge.

## Agent skills

### Issue tracker

GitHub Issues, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context. See `docs/agents/domain.md`.
