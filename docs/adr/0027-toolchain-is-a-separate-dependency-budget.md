# ADR-0027 — The toolchain is a separate dependency budget

**Context.** `11 §11.1` listed eight packages and called that "the whole list", while
`11 §11.3` demanded property tests and golden images and `11 §11.2` demanded lint and
stylelint enforcement — none of which those eight can provide. Either the testing plan
was fiction or the list meant something narrower than it said.

**Decision.** The list means **runtime** dependencies: everything that ships in the
bundle. That budget stays closed at eight. Dev dependencies are a separate, looser budget
(`11 §11.1a`), because the thing DR-025 is protecting against is shipped supply-chain
surface — a test runner cannot reach a user. They are still pinned and still audited, and
each still has to name what it replaces.

Toolchain choices: **pnpm**, latest **Node LTS**, **GitHub Actions** for CI.
**ESLint + typescript-eslint + Prettier + stylelint** for lint and format,
**fast-check** for property tests, **Playwright + axe-core** from Phase 2,
**lint-staged + simple-git-hooks** for the pre-commit pass.

**Rejected.** *Biome* — one binary for lint and format, fast, and genuinely the smaller
maintenance surface. Rejected because the rules `11 §11.2` already names are
ecosystem-specific — `react/no-danger` from `eslint-plugin-react`, and the
logical-properties rule from stylelint, whose CSS coverage Biome does not match. Adopting
Biome would mean respecifying those rules against a different engine for a gain that is
speed, not correctness. Revisit if Biome's CSS linting closes the gap.

*Hosting* was not decided here. Phase 0 is a headless library and Phases 1–5 build a
client-side app with no backend, so hosting can be chosen at any point before release
without affecting the format or the code.

**Consequences.** DR-015's consequence line calls the `String.length` ban "a lint rule".
It is an application rule — every count, limit, and diagnostic goes through `textUnits()`
(`11 §11.2`). Any static check for `.length` is a convenience on top, and no tool choice
rests on it.

`11 §11.1` is the shipped surface and the number to defend; a growing
`11 §11.1a` is not the same alarm. Adding a runtime dependency still requires the DR-025
argument.
