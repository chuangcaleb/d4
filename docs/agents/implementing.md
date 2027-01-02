# Implementing a ticket or spec

## Build

Before you start, run `gh pr list --json number,title,headRefName,files` and compare the
files with those you expect to change:

- **No shared files**: start.
- **Shared files, separate changes**: start, and name the other PR in yours.
- **Your work replaces or depends on code in an open PR**: stop. Ask the
  maintainer whether to wait for that PR, branch from it, or go first.

Playwright can't exercise some browser behaviour, such as printing. Confirm such behaviour
in the browser's documentation or the real browser before building on it.

Build in a worktree, on a branch from `origin/main`. The maintainer switches
branches in the main checkout while you work. Before you create the
worktree, run `pnpm clean:worktrees` to remove merged ones.

While iterating, run browser tests in one browser:
`pnpm test:browser --project=chromium-wide`. Run the full suite once, before review.
Skip browser tests for a docs-only change, as defined by the `changes` job in
`.github/workflows/ci.yml`.

To look at a page, start `pnpm dev` and run `pnpm screenshot <url>`. Write your own
script only when you must interact with the page first.

## Review

Review sub-agents read the diff and `CODING_STANDARDS.md`. They run no tests.

After the review fixes, run only the affected browser tests. CI runs the full suite.
If many tests fail in the same browser, run `pnpm test:browser --last-failed` before
looking for a bug.

Review again after any substantial change, such as new behaviour or a rewrite, even if the
change fixes a review finding. Small changes, such as copy or spacing, don't run a
second review.

In the PR, list each review finding you declined, with the reason.

## Open the PR

After the review fixes, push the branch and open a PR with the `pr` skill. The
maintainer decides when to merge.

End the PR body with one closing line per issue it finishes:

- **The ticket**: `Closes #<ticket>`. If a check is left for the maintainer, such
  as trying it on a phone, write `Refs #<ticket>` and name the check.
- **Its parent spec, when this is the last open ticket**: compare every requirement
  in the spec with the code. If all are met, or were changed on purpose, add
  `Closes #<spec>` and list the changes in the PR. Otherwise, tell the maintainer
  what is missing and leave the spec open.

## After the merge

From the main checkout's folder, run your worktree's `scripts/clean-worktrees.sh` by its
full path: that checkout may be on a branch without the script. If it keeps your worktree, tell the
maintainer the reason it prints. If the work replaces a prototype branch, ask
before deleting that one: its commits are not on `main`.
