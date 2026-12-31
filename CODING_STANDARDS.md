# Coding standards

Judgement calls for reviewers. Anything a tool can check belongs in that tool instead.

- A change to the file format's rules or error messages updates `docs/format.md` in the same commit.
- Avoid redundant comments; prefer smooth-reading, self-explanatory code. If a comment excuses a workaround, first check whether the workaround can be resolved neatly. Comments that summarise a complex black box are fine. Review lists every added comment with a verdict: keep, rewrite or delete.
- Each test catches a bug that no other test would. Merge tests that catch the same bug, and delete ones that would pass even if the feature broke. Review lists every added test with a verdict: keep, merge or delete.
- Fix the cause of a lint or type error instead of silencing it. If you must silence it, disable one rule on one line and say why.
- Avoid media queries on width. Prefer layouts that adapt by themselves, such as wrapping, `auto-fit` grids and `clamp()`. If only a width query works, say why in the PR.
- Interface changes follow `DESIGN.md`.
