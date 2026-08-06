# ADR-0022 — CSP ships with `style-src 'unsafe-inline'`

**Context.** Eliminating it requires routing dynamic colours through CSSOM, and engines
disagree about whether CSSOM writes fall under the policy.

**Decision.** Ship the strict directives in v1 and accept `'unsafe-inline'` on
`style-src` only. Tightening it is deferred past v2.

**Consequences.** The residual risk is near zero here: no HTML is constructed from
document content, every colour passes an allowlist before reaching a style, and
`unsafe-inline` on `style-src` grants no script execution. Settling it properly needs a
cross-browser staging matrix, which is the actual cost being deferred.
