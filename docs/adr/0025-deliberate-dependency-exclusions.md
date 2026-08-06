# ADR-0025 — Deliberate dependency exclusions

**Decision.** `react`, `typescript`, `vite`, `zod`, `yaml`, `@radix-ui/react-*`,
`@mdx-js/rollup`, `vitest`. Nothing else.

**Rejected**, each for a stated reason:

| Excluded | Why |
|----------|-----|
| Graph/flow libraries | Both v1 diagrams derive position from data. A layout engine is overhead plus a major-version treadmill |
| `d3` | The math is `padding + t * length` |
| Chart libraries | Neither diagram is a chart |
| `html-to-image` and kin | See DR-013 |
| CSS-in-JS | Plain CSS with custom properties; inline styles are avoided for CSP anyway |
| Form libraries | The data form is generated from the frame and its state lives in the document store. A form library would fight that |
| i18n frameworks | A flat record with ICU patterns and a small formatter. Adopt `intl-messageformat` only if plural complexity grows past a page |
| State libraries | `useReducer` and context suffice for one immutable document. `zustand` is a drop-in later |
| `lodash`, date libraries | `structuredClone`, `Object.groupBy`, `Intl` cover it |
| Icon packages | ~24 hand-picked SVG paths, which the icon allowlist requires anyway |

**Consequences.** Adding a dependency should require naming what it replaces and what
it costs at its next major version. A client-side app that parses third-party pasted
content has real supply-chain exposure: pin exact versions, audit the lockfile in CI.
