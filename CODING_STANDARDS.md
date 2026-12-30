# Coding standards

Judgement calls for reviewers. Anything a tool can check belongs in that tool instead.

- A change to the file format's rules or error messages updates `docs/format.md` in the same commit.
- Fix the cause of a lint or type error instead of silencing it. If you must silence it, disable one rule on one line and say why.
- Interface changes follow `DESIGN.md`.
