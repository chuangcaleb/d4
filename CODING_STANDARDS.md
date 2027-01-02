# Coding standards

Judgement calls for reviewers. Anything a tool can check belongs in that tool instead.

- A change to the file format's rules or error messages updates `docs/format.md` in the same commit.
- Prefer smooth-reading, self-explanatory code to comments. If a comment excuses a workaround, first check whether the workaround can be resolved neatly.
- Review lists every added comment, doc comments included, with a verdict. Keep one only if it gives a cause outside this repo that the code can't show, such as a browser or library bug, a specification or a tool directive, and only in its shortest form. Delete any other, or name the rename or refactor that replaces it.
- Each test catches a bug that no other test would. Merge tests that catch the same bug, and delete ones that would pass even if the feature broke. Review lists every added test with a verdict: keep, merge or delete.
- Fix the cause of a lint or type error instead of silencing it. If you must silence it, disable one rule on one line and say why.
- Use an established library, with its defaults, before writing custom code. If you depart from either, say why in the PR.
- Avoid `useRef` where state, a derived value or a ref callback works. If only a ref works, say why in the PR. Lint covers effects, but its exceptions apply to a whole file, so review each effect added to an excepted one.
- Avoid media queries on width. Prefer layouts that adapt by themselves, such as wrapping, `auto-fit` grids and `clamp()`. If only a width query works, say why in the PR.
- Write docs, comments, test names and interface text as plain, direct sentences: "tests cannot drive the print dialog", not "the print dialog, which no test can drive".
- Interface changes follow `DESIGN.md`.
