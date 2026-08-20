---
status: provisional
---

# ADR-0035 — No runtime schema compilation; ajv is precompiled at build time

**Status — provisional, and deliberately split.** The *constraint* is settled and is a fact
about the platform, not a preference: `script-src 'self'` and `new Function` cannot coexist,
so nothing compiles a schema in the browser. The *response* — standalone precompilation — is
provisional. It is not on the critical path (no schema is authored yet, and Phase 0.5 targets
the editor rather than the app), so the alternatives stay live: relaxing the CSP, a
non-compiling validator, or shipping no in-app validation at all. Revisit before the web app
validates anything. Records that lean on this one inherit the provisional half, notably
DR-037's rejection of per-frame generated schemas.

**Context.** DR-031 makes ajv the validator. ajv compiles a schema into a validation function
with `new Function`, and its own documentation says that requires `script-src 'unsafe-eval'`.
`07 §7.4` ships `script-src 'self'`.

So every runtime-compiling integration is unavailable: `@hookform/resolvers/ajv`,
`react-jsonschema-form`'s default validator, JSON Forms' `createAjv`, and any hand-rolled
`new Ajv2020()` in the browser. This is not a preference between libraries — it is a
constraint that removes a whole category of them.

**Decision.** The validator is **precompiled at build time** with ajv's standalone code
generation. The generated module is the runtime artifact; **ajv itself is a
devDependency**. Measured: 2.0 KB gzip for the standalone path against 40.9 KB for shipping
the compiler.

The threat model in `07` is that every document is untrusted input and the renderer is the
boundary. Relaxing the CSP so a validator can JIT runs directly against that, and costs 39 KB
to do it. DR-022 already declined to weaken `script-src`; this holds the same line.

**Rejected.** *Adding `'unsafe-eval'` to the CSP.* The straightforward option, and the one
that keeps every integration on the table. Rejected on the threat model, and because the
thing it buys — runtime-dynamic schemas — is a feature the format does not currently have.

*`@hookform/resolvers/ajv`.* Independently unusable: it imports the draft-07 Ajv default
export and throws on a 2020-12 `$schema` with no way to inject an instance, and it constructs
a new Ajv and recompiles the schema **on every validation call** — measured at 2.717 ms
against 0.014 ms for a precompiled validator. The upstream issue asking for 2020-12 support
was closed as "completed" with no commits behind it.

**Consequences.** What this gives up, in rough order of cost:

- **No user-supplied schemas validated in-app.** A consumer who extends the format validates
  in their editor, not here. Worth naming, since extension is a stated goal.
- **No runtime-generated schemas.** A per-frame validator cannot be built for a hand-rolled
  frame. It *can* be built for a preset, since presets are app-provided and known at build
  time — which narrows how per-frame schemas could ever work.
- **A codegen step that can go stale**, needing a CI gate of the same kind the schema
  artifact already needs.
- **Opaque debugging** — stack traces land in generated code.
- **Formats and plugins fixed at build time.** `ajv-formats` and `ajv-errors` register at
  compile; nothing can be added later.
- **Linear bundle growth** — one module per compiled schema.

What it does not give up: error detail (`instancePath`, `keyword`, `params` survive intact),
2020-12 coverage, or strictness. Meta-schema validation moves to build time, so a malformed
schema fails the build instead of the browser.

ajv errors are mapped onto the existing `04 §4.3` codes and localized messages rather than
handed to `ajv-i18n`, which has no Hebrew and no Hindi — both required by `08 §8.8` — and no
message for `unevaluatedProperties`. One diagnostic vocabulary, whichever layer found the
problem, which is also the only way a schema error can carry the `target` DR-034 requires.

No form manager is adopted (DR-025 stands). If one is ever needed it is TanStack Form, not
react-hook-form: it has `asyncDebounceMs`, `onChangeAsyncDebounceMs`, and `AbortSignal` on
async validators, all three of which this app wants given DR-023 puts validation on a
debounced copy in a Worker. Separately, `Diagnostic.path` stays an **array** — `data` keys may
contain `.` and `/`, which collide with dotted field-name conventions and with naive JSON
Pointer handling.
