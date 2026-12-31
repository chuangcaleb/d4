#!/bin/sh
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
  git_folder=$(git -C "$worktree" rev-parse --absolute-git-dir)

  if ! git merge-base --is-ancestor "$head" origin/main; then
    keep "not merged"
  # PRs land as merge commits, so a merged branch's tip is never on main's own line.
  elif git rev-list --first-parent origin/main | grep -qx "$head"; then
    keep "no commits yet"
  elif [ -d "$git_folder/rebase-merge" ] || [ -d "$git_folder/rebase-apply" ]; then
    keep "a rebase is in progress"
  elif [ -n "$(git -C "$worktree" status --porcelain --untracked-files=normal)" ]; then
    keep "uncommitted files"
  elif git -C "$worktree" status --porcelain --untracked-files=normal --ignored | cut -c4- |
    grep -qvxE '(.*/)?(node_modules/|dist/|test-results/|playwright-report/|screenshots/|\.wrangler/|\.DS_Store)'; then
    keep "ignored files that a build can't recreate"
  # lsof can print other characters as escapes, which would hide a running process.
  elif printf '%s' "$worktree" | LC_ALL=C grep -q '[^ -~]'; then
    keep "can't check for processes in a path with non-ASCII characters"
  elif printf '%s\n' "$used_folders" | grep -qF "$worktree/"; then
    keep "a process is using it as its working folder"
  elif git worktree remove "$worktree"; then
    [ -z "$branch" ] || git branch --quiet -D "$branch"
    echo "removed  $worktree"
  else
    keep "git refused to remove it"
  fi
done
