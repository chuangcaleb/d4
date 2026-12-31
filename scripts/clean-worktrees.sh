#!/bin/sh
# Removes finished worktrees and their branches. Finished: merged into origin/main, no
# uncommitted or unusual ignored files, and no process running inside.
set -eu
command -v lsof >/dev/null || { echo "lsof is required" >&2; exit 1; }

git fetch --quiet --prune origin
main_worktree=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
cd "$main_worktree"
used_folders=$(lsof -a -d cwd -Fn 2>/dev/null | sed -n 's|^n\(.*\)|\1/|p') || true
[ -n "$used_folders" ] || { echo "Could not list running processes" >&2; exit 1; }

git worktree list --porcelain | sed -n 's/^worktree //p' | tail -n +2 | while IFS= read -r worktree; do
  keep() { echo "kept     $worktree: $1"; }
  [ -d "$worktree" ] || { keep "folder is missing, see git worktree prune"; continue; }
  head=$(git -C "$worktree" rev-parse HEAD)
  branch=$(git -C "$worktree" branch --show-current)

  if ! git merge-base --is-ancestor "$head" origin/main; then
    keep "not merged"
  # PRs land as merge commits, so a merged branch's tip is never on main's own line.
  elif git rev-list --first-parent origin/main | grep -qx "$head"; then
    keep "no commits yet"
  elif [ -n "$(git -C "$worktree" status --porcelain)" ]; then
    keep "uncommitted files"
  elif git -C "$worktree" status --porcelain --ignored | cut -c4- |
    grep -qvxE '(.*/)?(node_modules/|dist/|test-results/|playwright-report/|\.wrangler/|\.DS_Store)'; then
    keep "ignored files that a build can't recreate"
  elif printf '%s\n' "$used_folders" | grep -qF "$worktree/"; then
    keep "a process is running inside"
  elif git worktree remove "$worktree"; then
    [ -z "$branch" ] || git branch --quiet -D "$branch"
    echo "removed  $worktree"
  fi
done
