# Implementing a ticket or spec

## Build

While iterating, run browser tests in one browser:
`pnpm test:browser --project=chromium-wide`. Run the full suite once, before review.

## Review

Review sub-agents read the diff. They run no tests.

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

Delete the branch and its worktree. If the work replaces a prototype branch, ask
before deleting that one: its commits are not on `main`.
