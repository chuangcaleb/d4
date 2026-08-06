# ADR-0020 — Docs are pages in the app, not a docs site

**Context.** Five documentation pages, and a requirement that every error code be
reachable in one click from its diagnostic.

**Decision.** Five routes in the same Vite build, authored as MDX compiled at build
time by `@mdx-js/rollup`. Routing is a hand-rolled `switch` on `location.pathname`.

**Rejected.** *Docusaurus / Starlight / VitePress / Nextra* — a second build, deploy
target, CSP, and token set, plus cross-origin links that break the one-click
requirement. Frameworks earn their keep at fifty pages with versioning and search.
Nextra would additionally force the app off Vite.

*Runtime markdown* (`react-markdown`) — ships a parser and needs a sanitizer, for zero
benefit on first-party content. *Hand-written `.tsx`* — no dependency, but escaping
every apostrophe and `<` across five pages of prose is a permanent tax.

*A router* — around eight flat routes, no nesting, no loaders. `wouter` is the drop-in
if nested layouts appear.

**Consequences.** Docs import from `core/`: the limits table is generated from `LIMITS`
and the error reference from the error-code registry, so a new code with no docs entry
is a build failure rather than documentation debt. Docs that import their own facts
cannot go stale. No runtime markdown parser ships, so the "no HTML is ever constructed
from document content" guarantee is untouched.
