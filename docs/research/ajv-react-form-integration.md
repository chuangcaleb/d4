# Research — `@hookform/resolvers/ajv`, JSON Schema 2020-12, and form validation in a React app

**Date:** 2026-08-19 · **Question:** is `@hookform/resolvers/ajv` a dead end, and what is the
right way to wire a JSON Schema 2020-12 + ajv validation layer into a React form?

All version, size, and behaviour numbers below were measured on this machine against packages
installed from npm on 2026-08-19. Commands and reproduction notes are inline. Primary sources
only: package source, official docs, registry/GitHub APIs.

---

## 1. Verdict up front

`@hookform/resolvers/ajv` is a dead end for this project — all three claims are confirmed, and
there is a fourth, larger problem underneath them: **`ajv.compile()` at runtime requires
`script-src 'unsafe-eval'`, which `docs/specs/07-limits-and-safeguards.md` §7.4 forbids.** That
rules out *every* runtime-compiling ajv integration, not just the hookform one.

The recommendation is in §7. Short version: no form manager, no runtime ajv, a build-time
**ajv standalone** precompiled validator running in the worker (2.0 KB gzip instead of 40.9 KB),
and immediate field-local checks on the main thread that never touch a schema.

---

## 2. Claim verification — `@hookform/resolvers/ajv`

Package under test: `@hookform/resolvers@5.9.1`, published 2026-08-17
(`npm view @hookform/resolvers time.modified` → `2026-08-17T07:36:58.249Z`).

Source read from the installed tarball:
`node_modules/@hookform/resolvers/ajv/src/ajv.ts`. Same file on GitHub:
<https://github.com/react-hook-form/resolvers/blob/master/ajv/src/ajv.ts>

### (a) Draft-07 default import → throws on a 2020-12 schema — **CONFIRMED**

The source imports the draft-07 entry point:

```ts
import Ajv, { DefinedError } from 'ajv';
```

`ajv`'s root export is the draft-07 `Ajv` class. The 2020-12 class is a *different* entry point;
ajv's own docs are explicit that this is a breaking change:

> `const Ajv2020 = require("ajv/dist/2020")`
> — <https://github.com/ajv-validator/ajv/blob/master/docs/json-schema.md#draft-2020-12> (lines 96–110)
> "draft-2020-12 is not backwards compatible … You cannot use draft-2020-12 and previous JSON
> Schema versions in the same Ajv instance." — <https://ajv.js.org/json-schema.html>

Empirical (Node 26, `@hookform/resolvers@5.9.1`, `ajv@8.20.0`):

```
2020-12 THREW: Error no schema with key or ref "https://json-schema.org/draft/2020-12/schema"
draft-07 RESULT {"values":{},"errors":{"title":{"message":"must NOT have fewer than 1 characters","type":"minLength"}}}
prefixItems THREW: strict mode: unknown keyword: "prefixItems"
```

So it fails two ways: the `$schema` declaration is unresolvable, and even with `$schema` stripped
the 2020-12 vocabulary (`prefixItems`, `unevaluatedProperties`, `$dynamicRef`) is unknown.

There is **no escape hatch**. `ajvResolver(schema, schemaOptions, resolverOptions)` passes
`schemaOptions` to `new Ajv(...)` as *constructor options*; there is no `AjvClass` parameter and
no way to hand it an instance. (Contrast rjsf, §5.2, which does have `AjvClass`.)

### (b) New Ajv + recompile on every validation call — **CONFIRMED**

The `new Ajv(...)` and `ajv.compile(...)` calls are inside the returned resolver function, not the
factory:

```ts
export const ajvResolver: Resolver =
  (schema, schemaOptions, resolverOptions = {}) =>
  async (values, _, options) => {
    const ajv = new Ajv(/* … */);   // ← per call
    ajvErrors(ajv);
    addFormats(ajv);
    const validate = ajv.compile(/* … */);   // ← per call
    const parsedValues = structuredClone(values);   // ← per call
    const valid = validate(parsedValues);
```

Measured cost, 40 top-level string props + a 24-element array of objects, 100 iterations:

| Path | ms per call |
|---|---|
| `ajvResolver` (constructs Ajv, adds two plugins, compiles, clones) | **2.717** |
| precompiled `ajv/dist/2020` validator + `structuredClone` | 0.014 |
| precompiled `ajv/dist/2020` validator, no clone | 0.0023 |

**~194× slower than a precompiled validator with the same clone, ~1180× without.** On
`mode: 'onChange'` that is 2.7 ms of main-thread work per keystroke, which is squarely against
`docs/specs/04-validation.md` §4.6 ("never synchronously per keystroke") and
`docs/specs/05-ui-architecture.md` §5.6.

There is a `// This function will be cached.` note in RHF's docs about the *resolver reference*
(<https://github.com/react-hook-form/documentation/blob/master/src/content/docs/useform.mdx>,
`### resolver` → Rules), but that caches the closure, not the compiled schema — the compile is
inside the closure body.

### (c) `ajv-formats ^2.1.1` pinned while latest is 3.0.1 — **CONFIRMED**

From the installed `package.json` `peerDependencies`:

```
"ajv": "^8.12.0",
"ajv-errors": "^3.0.0",
"ajv-formats": "^2.1.1",
```

`ajv-formats` latest is **3.0.1**, published **2024-03-30**
(`npm view ajv-formats dist-tags` / registry `time`). `^2.1.1` does not admit 3.x.

This is not cosmetic — it is an install-blocking conflict. Attempting to add another
`ajv-formats@^3` consumer alongside the resolver:

```
npm error Could not resolve dependency:
npm error peerOptional ajv-formats@"^2.1.1" from @hookform/resolvers@5.9.1
npm error Conflicting peer dependency: ajv-formats@2.1.1
```

Also note that `ajv-errors` and `ajv-formats` are marked `peerDependenciesMeta.optional`, but the
module imports both **unconditionally at the top of `ajv.ts`**. They are hard requirements
mislabelled as optional; omitting either is a module-resolution failure, not a graceful degrade.

### Issue / PR search on the upstream repo

Searched `repo:react-hook-form/resolvers` via the GitHub API.

| Item | Status |
|---|---|
| [#791 — "Add support for `ajv/dist/2020` that targets `…/2020-12/schema`"](https://github.com/react-hook-form/resolvers/issues/791) | Opened 2025-07-10. **Closed 2026-07-25 as `completed` with zero comments, zero linked PRs, and zero commits.** Its timeline is only `subscribed`, `added_to_project_v2`, `project_v2_item_status_changed`, `closed` — a board sweep, not a fix. |
| Open issues mentioning ajv | **0** (the repo carries `open_issues_count: 0` overall — it closes aggressively, so absence of open issues is not evidence of health here) |
| Commits touching `ajv/src/ajv.ts` | Last three: `5483a03` "improve all resolvers" (2026-08-01), `c4b6aab` "fix: AJV Resolver — schema `default` overwrites form data" (2026-07-26), `f040039` "feat(ajv): add ajv-formats for ajvResolver" (2025-07-25). **None address 2020-12, the per-call compile, or the `ajv-formats` pin.** |

The file is maintained but not on these axes. `#791` is closed and the behaviour it asked for is
still absent in `5.9.1` — verified empirically above.

**Conclusion: dead end. Not "needs a patch upstream" — the fix would be a new resolver.**

---

## 3. A hand-written RHF resolver over a precompiled `ajv/dist/2020` validator

It is 49 lines including comments and types, and it typechecks clean under
`strict` + `noUncheckedIndexedAccess` with `moduleResolution: bundler`.

```ts
import { toNestErrors } from '@hookform/resolvers';
import type { ErrorObject, ValidateFunction } from 'ajv';
import type { FieldError, FieldErrors, FieldValues, Resolver } from 'react-hook-form';

/** JSON Pointer token -> raw property name (RFC 6901 §4). */
const unescapePointerToken = (t: string) => t.replace(/~1/g, '/').replace(/~0/g, '~');

/** ajv instancePath -> RHF field name. Returns '' for document-root errors. */
export function instancePathToName(err: ErrorObject): string {
  const tokens = err.instancePath === '' ? [] : err.instancePath.slice(1).split('/');
  if (err.keyword === 'required') {
    tokens.push(String((err.params as { missingProperty: string }).missingProperty));
  } else if (err.keyword === 'additionalProperties') {
    tokens.push(String((err.params as { additionalProperty: string }).additionalProperty));
  }
  return tokens.map(unescapePointerToken).join('.');
}

/** Structural keywords whose own error duplicates a more specific child error. */
const NOISE = new Set(['if', 'allOf', 'anyOf', 'oneOf', 'not', '$ref']);

export function ajv2020Resolver<TFieldValues extends FieldValues>(
  validate: ValidateFunction,
  { rootName = 'root.document' }: { rootName?: string } = {},
): Resolver<TFieldValues> {
  return (values, _context, options) => {
    const ok = validate(values);
    if (ok) return { values, errors: {} };

    const flat: Record<string, FieldError> = Object.create(null);
    for (const err of validate.errors ?? []) {
      if (NOISE.has(err.keyword)) continue;
      const name = instancePathToName(err) || rootName;
      if (flat[name]) continue;                       // first error per field wins
      flat[name] = { type: err.keyword, message: err.message ?? err.keyword };
    }

    return { values: {}, errors: toNestErrors(flat as FieldErrors, options) };
  };
}
```

`toNestErrors` is the public helper from `@hookform/resolvers` root; it takes a flat
`Record<dottedPath, FieldError>`, nests it with RHF's `set`, attaches field `ref`s, and routes
field-array root errors to a `root` key
(<https://github.com/react-hook-form/resolvers/blob/master/src/toNestErrors.ts>). The RHF
`Resolver` type permits a sync or async return
(`react-hook-form/dist/types/resolvers.d.ts` line 19).

### Verified output

Against a 2020-12 schema with nested objects, arrays, `additionalProperties: false`, and an
`allOf`/`if-then`, the resolver produced correctly nested RHF errors — array indices intact,
`additionalProperties` attached to the offending key, `required` attached to the missing key:

```json
{
  "frame": {
    "slots": { "type": "required", "message": "must have required property 'slots'" },
    "stray": { "type": "additionalProperties", "message": "must NOT have additional properties" },
    "intervalSets": [
      { "key": { "type": "minLength", … },
        "intervals": [ { "bogus": { "type": "additionalProperties", … },
                        "start":  { "type": "maximum", "message": "must be <= 1" } } ] },
      { "intervals": { "type": "required", … } }
    ]
  },
  "extraTop": { "type": "additionalProperties", … },
  "data": { "act/one": { "title": { "type": "maxLength", … } } }
}
```

### What it actually costs — the edge cases

Raw ajv error output for the same document (`ajv@8.20.0`, `Ajv2020`, `allErrors: true`):

| # | Edge case | ajv output | Cost |
|---|---|---|---|
| 1 | **`required`** | `instancePath: "/frame"`, `params.missingProperty: "slots"` | Must append `missingProperty`, else the error lands on the parent object. The official resolver does this. |
| 2 | **`additionalProperties`** | `instancePath: "/frame"`, `params.additionalProperty: "stray"` | The official resolver does **not** append it, so every unknown-key error piles onto the parent and the first one wins. You must append it yourself. Note the appended key may not be a rendered field at all — then it is an error with nowhere to point, which `04 §4.2` says must be reclassified. |
| 3 | **Document-root errors** | `instancePath: ""` for top-level `additionalProperties`, `if`, `type` | No field exists. Needs an explicit root bucket. The official resolver maps these to the empty-string key, which RHF's `set` silently drops. |
| 4 | **`allOf` / `if-then`** | Two errors: the useful one at `/frame` (`required: slots`) *and* a useless `{instancePath:"", keyword:"if", message:'must match "then" schema'}` | Must filter `if`/`allOf`/`anyOf`/`oneOf`/`not`/`$ref`, or the root bucket fills with noise. Filtering `oneOf` also loses the *only* signal when a discriminated union fails to match any branch — you then have to synthesize a message. |
| 5 | **JSON Pointer escaping** | key `act/one` → `instancePath: "/data/act~1one/title"` | The official resolver does a bare `.replace(/\//g,'.')` and produces `data.act~1one.title` — wrong. RFC 6901 unescaping (`~1`→`/`, `~0`→`~`) is required. **This repo is directly exposed:** `data` is a keyed map (DR-019) with a loose key grammar (`01 §1.3`), so `/` and `~` in keys are legal. ajv's own standalone codegen emits `key.replace(/~/g,"~0").replace(/\//g,"~1")`, confirming the escaping is real. |
| 6 | **Keys containing `.`** | key `a.b` → `instancePath: "/data/a.b"` → RHF name `data.a.b` | **Unfixable.** RHF field names use `.` as the path separator, so a literal `.` in a document key is ambiguous with nesting. A key like `act.one` collides with a hypothetical `data.act.one`. This is a structural mismatch between the format's key grammar and RHF's name grammar, not a bug in the mapping code. |
| 7 | **Arrays** | `/frame/intervalSets/0/intervals/0/start` → `frame.intervalSets.0.intervals.0.start` | Works — RHF's `set` treats numeric segments as indices. But `05 §5.6` requires the generated form be "keyed by frame `key`, never array index"; ajv paths are index-based, so a key→index translation layer is needed anyway. |
| 8 | **ajv `strict` surprises** | `strict: true` (explicit) rejected the test schema twice before it compiled: `strictTypes` on a bare `required` inside `then`, then `strictRequired` | Generated schemas routinely trip these. Defaults are looser than `strict: true`; pick and pin the option set deliberately. |
| 9 | **`prefixItems` 1-tuple warning** | `strict mode: "prefixItems" is 1-tuple, but minItems or maxItems/items are not specified` | Logged, not thrown, at default strictness. Noise in the console unless configured. |

Net: ~50 lines of resolver, plus a key↔index translation layer, plus a root-error surface, plus
an unresolvable ambiguity for keys containing `.`. It works, and it is the wrong shape (§6).

### Two toolchain gotchas worth recording

- **TypeScript `nodenext` cannot type `ajv/dist/2020`.** `ajv@8.20.0` has **no `exports` map**
  (only `main`/`types`). Under `moduleResolution: nodenext`, `import Ajv2020 from 'ajv/dist/2020.js'`
  gives `TS2351: This expression is not constructable` — the CJS namespace is imported, not the
  class. Under `moduleResolution: bundler` (what Vite uses) it typechecks clean. At *runtime* in
  plain Node ESM it works (`typeof m === 'function'` via cjs-module-lexer), so this is a types-only
  divergence — but `11 §11.2` requires `core/` to be importable from Node, so it matters.
- **ajv standalone `code.esm: true` still emits a bare `require`.** The generated module contains
  `require("ajv/dist/runtime/ucs2length")` whenever a `minLength`/`maxLength` is present. It runs
  after bundling (verified with esbuild) but crashes under plain Node ESM. ajv documents the
  dependency: "the standalone generated functions still has a dependency on the Ajv" —
  <https://ajv.js.org/standalone.html>.

---

## 4. The constraint everything else hangs on: CSP

`docs/specs/07-limits-and-safeguards.md` §7.4 ships:

```
script-src 'self';
```

ajv compiles schemas with the `Function` constructor — verified in the installed source at
`ajv/dist/compile/index.js:89`:

```js
const makeValidate = new Function(`${names_1.default.self}`, `${names_1.default.scope}`, sourceCode);
```

ajv's own security docs:

> "When using Ajv in a browser page with enabled Content Security Policy (CSP), `script-src`
> directive must include `'unsafe-eval'`." … "`'unsafe-eval'` is NOT recommended in a secure CSP,
> as it has the potential to open the document to cross-site scripting (XSS) attacks."
> — <https://ajv.js.org/security.html#content-security-policy>

And the standalone page names this as the intended remedy:

> "to avoid dynamic code evaluation with Function constructor (used for schema compilation) —
> when it is prohibited by the browser page Content Security Policy"
> — <https://github.com/ajv-validator/ajv/blob/master/docs/standalone.md> (line 9)

**Consequence:** any design that calls `ajv.compile()` in the browser — the hookform resolver,
rjsf's default validator, JSON Forms' `createAjv`, or a hand-rolled runtime `new Ajv2020()` —
either fails under the specified CSP or forces `'unsafe-eval'` into it. That would be a strictly
worse trade than DR-022 already made for `style-src`, because `'unsafe-eval'` *does* grant script
execution.

### Standalone precompilation, measured

The schema is committed and static (DR-030), so it can be compiled at build time.

| Bundle | minified | **gzip** | brotli |
|---|---|---|---|
| `ajv/dist/2020` | 125.3 KB | **37.7 KB** | 33.3 KB |
| `ajv/dist/2020` + `ajv-formats` | 138.8 KB | **40.9 KB** | 36.0 KB |
| `ajv/dist/2020` + `ajv-formats` + `ajv-errors` | 144.8 KB | **42.8 KB** | 37.6 KB |
| `@hookform/resolvers/ajv` (pulls all of the above) | 133.3 KB | **41.2 KB** | 36.4 KB |
| **ajv standalone, precompiled, bundled** | 10.4 KB | **2.0 KB** | 1.7 KB |

*(esbuild `--bundle --minify --format=esm --platform=browser`, sizes of the emitted chunk. Schema
used: a representative d4-shaped document schema — `kind` enum, `frame.intervalSets[]` with
`key`/`start`/`end` bounds, `data` keyed map, `additionalProperties: false`.)*

**~20× smaller, no `unsafe-eval`, no compile at startup.** Verified the generated validator runs
and reports correct `instancePath`/`keyword`/`params`.

---

## 5. Alternatives

### 5.1 Form managers

| Package | Latest | Published | Weekly dl | Stars | Open issues | Last push |
|---|---|---|---|---|---|---|
| `react-hook-form` | 7.85.0 | 2026-08-08 | 50.6M | 44.8k | 7 | 2026-08-18 |
| `@hookform/resolvers` | 5.9.1 | 2026-08-17 | 43.1M | 2.3k | 0 | 2026-08-17 |
| `@tanstack/react-form` | 1.33.5 | 2026-08-11 | 2.33M | 6.7k | 176 | 2026-08-19 |
| `formik` | 2.4.9 | 2025-11-10 | 3.82M | 34.3k | **839** | 2025-11-10 |
| `final-form` | 5.0.1 | 2026-05-05 | 577k | 3.0k | 104 | 2026-05-30 |
| `react-final-form` | 7.0.1 | 2026-05-05 | 481k | 7.4k | **377** | 2026-05-30 |

*(npm registry `dist-tags`/`time` + `api.npmjs.org/downloads/point/last-week` + GitHub API,
2026-08-19.)*

- **Formik** — no first-class JSON Schema support; validation is a `validate` fn or a Yup schema.
  839 open issues and a 9-month-old last push. Not a candidate.
- **final-form / react-final-form** — no JSON Schema story; 377 open issues on the React binding.
  Not a candidate.
- **react-hook-form** — no JSON Schema support of its own; the only route is the resolver in §2 or
  the hand-roll in §3. Bundle 10.4 KB gzip. Excellent maintenance (7 open issues, daily pushes).
- **TanStack Form** — the one with a genuinely better *shape* for this problem (see §6). 17.3 KB
  gzip. No JSON Schema resolver either, but its validators are plain functions, so a precompiled
  ajv validator drops in with no adapter at all. Supports Standard Schema natively
  (<https://github.com/TanStack/form/blob/main/docs/framework/react/guides/validation.md>), which
  ajv is not — irrelevant if you pass a function.

### 5.2 Schema-driven form generators

| Package | Latest | Published | Weekly dl | Stars | Open issues |
|---|---|---|---|---|---|
| `@rjsf/core` | 6.8.0 | 2026-08-14 | 1.00M | 15.9k | 150 |
| `@rjsf/validator-ajv8` | 6.8.0 | 2026-08-14 | 842k | (same repo) | |
| `@jsonforms/core` | 3.8.0 | 2026-06-16 | 260k | 2.7k | 147 |
| `@jsonforms/react` | 3.8.0 | 2026-06-16 | 199k | (same repo) | |

**react-jsonschema-form (rjsf) 6.8.0**

- **2020-12: supported, with a caveat, and better-engineered than hookform's.**
  `customizeValidator({ AjvClass })` accepts an Ajv class
  (`@rjsf/validator-ajv8/lib/createAjvInstance.d.ts`). Verified empirically:

  ```
  default (draft-07 Ajv) => errors: [{"stack":"no schema with key or ref \"https://json-schema.org/draft/2020-12/schema\""}]
  AjvClass: Ajv2020        => errors: [required, type@.arr.0 (prefixItems), unevaluatedProperties]
  ```

  But their own docs hedge: **"NOTE: `draft-2020-12` has breaking changes and hasn't been fully
  tested with `@rjsf`."** —
  <https://rjsf-team.github.io/react-jsonschema-form/docs/usage/validation/>
- Also ships `compileSchemaValidators` / `createPrecompiledValidator` for the standalone path, and a
  `localizer` hook designed around `ajv-i18n`. Genuinely the best-designed ajv integration surveyed.
- Its own `validator-ajv8` still declares `ajv-formats: ^2.1.1` — the same stale pin as hookform.
- **Bundle: `@rjsf/core` alone is 128.8 KB gzip; with `validator-ajv8` + Ajv2020, 131.9 KB gzip.**
  That is ~13× the entire current runtime dependency budget's worth of form code, driven largely by
  `lodash` + `lodash-es` in its dependency tree.
- **Markup control:** total override is possible via `templates`/`widgets`/`fields`, but you are
  authoring against rjsf's registry API rather than writing JSX. Every layout decision in `05 §5.5`
  (fill chips, text-unit counters, jump-to-next-empty, IME composition rules) becomes a custom
  template.

**JSON Forms 3.8.0**

- **2020-12: works via injection.** `<JsonForms ajv={...} />` takes an Ajv instance
  (`@jsonforms/react/lib/JsonForms.d.ts:39`). Verified:

  ```
  default createAjv THREW: no schema with key or ref "https://json-schema.org/draft/2020-12/schema"
  injected Ajv2020: OK, errors= ["required","unevaluatedProperties"]
  ```

  Rendering with an injected `Ajv2020` succeeded under `renderToString`. Its own deps are
  `ajv ^8.18.0` + `ajv-formats ^2.1.0` (draft-07 root, stale formats pin).
- **Bundle: core + react + vanilla-renderers = 80.4 KB gzip** (core alone 76.1 KB; `lodash` again).
  The Material renderers would add MUI on top.
- **Markup control:** the renderer-registry model (`rankWith` + custom renderers) is more principled
  than rjsf's templates, but it is a whole second component architecture living next to React.
- Maintenance is real but slower: 260k weekly downloads, 147 open issues, minor releases roughly
  quarterly.

**Both are structurally wrong for this app regardless of the numbers.** `05 §5.5` specifies the
data editor is generated **from the frame** — from *document content*, in declaration order,
grouped by slot type or interval set, with per-entry fill chips and text-unit counters. It is not
generated from a static schema. To use rjsf or JSON Forms you would have to synthesize a *new*
JSON Schema per document from the frame on every structural edit (`05 §5.6`: 250 ms debounce, form
regeneration) and then fight the renderer for the markup you already specified. That is more work
than writing the form, and it contradicts DR-025's stated reason for excluding form libraries:
"The data form is generated from the frame and its state lives in the document store. A form
library would fight that."

### 5.3 Message quality — `ajv-errors` and `ajv-i18n`

| Package | Latest | Published | Weekly dl | Stars | Open issues | Last push |
|---|---|---|---|---|---|---|
| `ajv-errors` | 3.0.0 | 2021-03-27 | 7.3M | 289 | 41 | 2023-10-10 |
| `ajv-i18n` | 4.2.0 | 2021-11-08 | 1.4M | 180 | 28 | 2024-01-19 |
| `ajv-formats` | 3.0.1 | 2024-03-30 | 105M | 228 | 63 | 2024-08-18 |

**`ajv-errors` is disqualified by the artifact constraint.** It works by adding a custom
`errorMessage` **keyword to the schema** (verified: `errorMessage: { required: { t: '…' } }`
produced `Custom: title required`). The published `.schema.json` must stay standard-only for
yaml-language-server, so the messages cannot live in the artifact. Last publish 2021, last repo
push 2023.

**`ajv-i18n` is disqualified by spec 08.** Verified against `Ajv2020`:

- Locales shipped: `en, ar, ca, cs, de, es, fi, fr, hu, id, it, ja, ko, nb, nl, pl, pt-BR, ru, sk,
  sv, th, zh, zh-TW`. **`docs/specs/08-internationalization.md` §8.8 names Hebrew and Hindi as
  required test fixtures — neither exists.**
- It has **no message for 2020-12 keywords**. `unevaluatedProperties` fell through to English under
  `localize.ja`:
  ```
  raw: ["must NOT have more than 1 items", "must NOT have unevaluated properties"]
  ja : ["は1以上あってはいけない",           "must NOT have unevaluated properties"]
  ```
- It mangles `ajv-errors` custom messages (`localize.ja` overwrote `Custom: title required` with
  `must pass "errorMessage" keyword validation`).
- Architecturally it violates `08 §8.7`: strings are baked into the package, not externalized into
  the app's flat ICU record, and it is not ICU MessageFormat — no named arguments, no plurals.
- Cost: 13.4 KB gzip for all locales, 1.4 KB per single locale.

**Recommendation:** neither. Map `{ keyword, params }` → your own stable diagnostic `code` → ICU
message in `src/i18n/en.ts`. This is what `04 §4.2` and `08 §8.7` already specify (`code` stable and
never translated, `message` localized, ICU with named arguments), and ajv's `params` carry exactly
the arguments an ICU pattern needs (`limit`, `missingProperty`, `additionalProperty`,
`allowedValues`, `unevaluatedProperty`). Cost: one `Record<keyword, messageId>` table plus a
`params`→ICU-args mapper. Zero new dependencies, full locale coverage, plural support.

> Note for the published artifact: yaml-language-server does its own localization
> (`getAjvLocalizer` in `src/languageservice/services/yamlSchemaService.ts`), so editor-side
> messages are already localized independently of anything we ship.

### 5.4 Non-ajv validators considered

| Package | Latest | Published | Weekly dl | Note |
|---|---|---|---|---|
| `@cfworker/json-schema` | 4.1.1 | 2025-01-31 | 6.2M | Interpreter, not a compiler — **no `eval`, CSP-safe at runtime**. Supports 2020-12. Worth knowing if the schema ever has to be compiled at runtime. |
| `@exodus/schemasafe` | 1.3.0 | 2023-08-29 | 4.2M | Codegen-based, CSP-safe only when precompiled. Last publish 2023. |

Neither is needed if the schema is static, which it is. Listed so the option is on record.

---

## 6. Is a per-keystroke form resolver the right shape at all?

**No.** The specs already answer this, and the answer is incompatible with how RHF resolvers work.

`04 §4.6`: "Full validation runs on a debounced copy (`05 §5.5`), never synchronously per
keystroke. Field-local length counters are immediate." / "Validation output is advisory state,
never a gate on input."

`05 §5.6` budgets: keystroke → field counter **0 ms**; data text edit → full validation **300 ms**;
field blur → full validation **0 ms**.

DR-023: parse and validate run in a Worker from Phase 1, because `parseTimeoutMs` "has no teeth on
the main thread" and "a Worker is the only place `terminate()` is real."

### What RHF gives you

- **Async resolvers: yes.** `Resolver` returns `Promise<ResolverResult> | ResolverResult`
  (`react-hook-form/dist/types/resolvers.d.ts:19`). A worker-backed resolver
  (`postMessage` → `await` → `toNestErrors`) is type-legal.
- **But the shape is wrong in four ways:**
  1. **The resolver always validates the whole form.** RHF docs: `values` — "This object contains
     the entire form values." There is no partial mode. So every keystroke ships the entire
     document to the worker.
  2. **No built-in debounce on the resolver.** `delayError` only "delays the display of error
     states to the end user"
     (<https://github.com/react-hook-form/documentation/blob/master/src/content/docs/useform.mdx>,
     `### delayError`) — internally `delayErrorCallbacks[name] = debounce(...)` wrapping the error
     *setter*, not the resolver call. Debouncing the resolver means debouncing inside your own
     resolver body and returning stale results in between, which is a lie to RHF's `isValidating`.
  3. **No `AbortSignal`, no request sequencing.** Two in-flight worker round-trips can resolve out
     of order and RHF will take the last one to arrive.
  4. **Two sources of truth.** `05 §5.8` puts the canonical document in `useReducer` + context with
     an explicit `draft` layer for in-flight text and `diagnostics` as derived state. RHF wants to
     own form state. Running both means reconciling them on every structural regeneration
     (`05 §5.6`: 250 ms).

  The RHF-idiomatic way to inject *external async* errors is not the resolver at all — it is
  `setError` / `clearErrors` (`react-hook-form/dist/types/form.d.ts:479`: "Sets an error for a
  field. When setting an error that is not associated with a field, a manual `clearErrors` call is
  required"). At that point RHF is being used purely as a registration/ref layer, and the case for
  the 10.4 KB collapses.

### What TanStack Form gives you

Materially closer to the specified shape, and it is worth being honest about that:

- Per-field **sync** validators (`onChange`) *and* per-field **async** validators
  (`onChangeAsync`), with the sync one gating the async one: "The synchronous validation method
  (`onBlur`) is run first, and the asynchronous method (`onBlurAsync`) is only run if the
  synchronous one succeeds."
- **Built-in debounce**, per form and per validator: `asyncDebounceMs={500}` plus
  `onChangeAsyncDebounceMs: 1500` override — "This will debounce every async call with a 500ms
  delay."
  (<https://github.com/TanStack/form/blob/main/docs/framework/react/guides/validation.md> lines 418–462)
- **`AbortSignal` on async validators** (`@tanstack/form-core/dist/esm/FieldApi.d.ts:20`), so
  superseded worker round-trips cancel instead of racing.
- Form-level async validators propagate errors down to fields automatically.

That maps almost 1:1 onto `05 §5.6`: sync `onChange` = the 0 ms field counter; async
`onChangeAsync` + `onChangeAsyncDebounceMs: 300` = the 300 ms full validation; `onBlurAsync` with
`asyncDebounceMs: 0` = the 0 ms blur validation. 17.3 KB gzip.

### The idiomatic pattern, independent of library

1. **Field-local, synchronous, main thread, 0 ms** — `textUnits()` counters, numeric range on blur,
   locale decimal normalization. These touch one field, need no schema, and can never block.
   `08 §8.1` and `05 §5.5` already specify them.
2. **Whole-document, asynchronous, worker, debounced 300 ms** — `postMessage` the draft text (not
   the form object) to `worker/documentWorker.ts`; run the full `04 §4.2` pipeline including the
   precompiled ajv validator; `postMessage` back `Diagnostic[]`. Tag each request with a monotonic
   sequence number and drop stale replies. This is the authoritative result and it populates
   `AppState.diagnostics` (`05 §5.8`), which is derived state, not form state.
3. **Bind, don't resolve.** The diagnostics list is already keyed by `path` and `target`
   (`04 §4.2`), and `04 §4.4` / `05 §5.8` already require clicking a diagnostic to scroll to its target
   and selection to be shared across surfaces. Fields subscribe to `diagnostics` by path. No
   resolver, no error-mapping layer, no `instancePath`→field-name translation, no `.`-in-key
   ambiguity — because the paths are `(string | number)[]` arrays (`04 §4.2`), not dotted strings.

That last point is the crux. `Diagnostic.path` is specified as an **array**, precisely so it can
address a key containing `.` or `/` unambiguously. Adopting any form manager forces those arrays
through a dotted-string bottleneck and reintroduces edge case #6 from §3.

---

## 7. Recommendation

**Do not use `@hookform/resolvers/ajv`. Do not adopt a form manager. Do not run ajv in the browser.**

1. **Keep DR-025's exclusion of form libraries.** Nothing found here overturns it. rjsf (131.9 KB
   gzip) and JSON Forms (80.4 KB gzip) are both larger than the entire current runtime budget and
   both generate forms from a *static* schema, while `05 §5.5` generates from *document content*.
   RHF (10.4 KB) is cheap but adds a second state authority next to `05 §5.8` and a lossy dotted-path
   name space. TanStack Form (17.3 KB) has the right async/debounce/abort primitives, but they
   duplicate the debounce table `05 §5.6` already specifies and the worker plumbing DR-023 already
   requires.

2. **Compile the schema at build time with ajv standalone.**
   - Dev-time: `@sinclair/typebox` authors the schema; add `$schema:
     'https://json-schema.org/draft/2020-12/schema'` explicitly (TypeBox 0.34.52 emits no `$schema`
     by default — verified — so the dialect is fully under your control, and the emitted schema
     compiles clean under `Ajv2020`).
   - Build step: `new Ajv2020({ allErrors: true, code: { source: true, esm: true } })` →
     `standaloneCode()` → a committed/generated `.mjs`, diffed in CI exactly as DR-030 already does
     for `d4.schema.json`.
   - Ship: **2.0 KB gzip**, no `Function` constructor, **CSP-clean under `script-src 'self'`**, no
     `ajv`, `ajv-formats`, `ajv-errors`, or `ajv-i18n` in `11 §11.1`. The whole ajv surface moves to
     `11 §11.1a` (dev), which DR-027 explicitly permits.
   - Caveat: the generated module contains one `require("ajv/dist/runtime/ucs2length")` when
     `minLength`/`maxLength` are present. Vite resolves it; a Node-only import of the raw generated
     file will not. Either bundle it, or drop `minLength`/`maxLength` from the artifact — which
     DR-030 arguably already implies, since "Text maxima are absent" from the published schema.

3. **Run it in the worker, as one stage of the `04 §4.2` pipeline.** The precompiled validator is a
   plain function; it slots between "safe parse" and "limit validate" with no adapter. Measured at
   0.0023 ms/call for a 24-interval document — the 300 ms debounce is about coalescing renders, not
   about validator cost.

4. **Map ajv errors to the existing diagnostic registry, not to field names.**
   `ErrorObject.instancePath` → `(string|number)[]` via RFC 6901 unescaping (`~1`→`/`, `~0`→`~`),
   append `params.missingProperty` / `params.additionalProperty`, drop
   `if`/`allOf`/`anyOf`/`oneOf`/`not`/`$ref` structural noise, and look up a stable `code` from
   `{ keyword, schemaPath }`. Feed `params` as named ICU arguments into `src/i18n/en.ts`. This
   satisfies `04 §4.2`, `04 §4.3`, and `08 §8.7` with zero new runtime dependencies and full locale
   coverage — including the Hebrew and Hindi that `08 §8.8` requires and `ajv-i18n` lacks.

5. **Field-local feedback stays synchronous and schema-free.** `textUnits()` counters at 0 ms,
   IME-safe per `05 §5.5`, never gated on the worker. This is already specified; it just needs to
   not be replaced by a resolver.

6. **If a form manager is later judged necessary**, pick **TanStack Form**, not react-hook-form —
   for `asyncDebounceMs`, `onChangeAsyncDebounceMs`, and the `AbortSignal`, which are the three
   things a worker-backed validator actually needs and RHF has none of. Cost: +17.3 KB gzip and a
   new DR-025 argument naming what it replaces.

### Package status summary for everything recommended

| Package | Where | Version | Published | Weekly dl | Health |
|---|---|---|---|---|---|
| `@sinclair/typebox` | devDep | 0.34.52 | 2026-07-11 | 97.8M | 6.9k stars, **7 open issues**, pushed 2026-08-19 |
| `ajv` (build-time only) | devDep | 8.20.0 | 2026-04-24 | 313M | 14.8k stars, 376 open issues, pushed 2026-05-12. `dist-tags`: `latest 8.20.0`, `beta 8.11.1` — no v9 line |
| — nothing added to `11 §11.1` | runtime | — | — | — | generated validator is a committed source file |

Everything else surveyed — `@hookform/resolvers`, `ajv-formats`, `ajv-errors`, `ajv-i18n`,
`@rjsf/*`, `@jsonforms/*`, `formik`, `final-form` — is **not recommended**.

> Note on `ajv` maintenance: 376 open issues and a last publish of 2026-04-24 is unremarkable for a
> package at 313M weekly downloads, but it is not fast-moving. Confining it to build time means a
> stalled ajv cannot become a runtime CVE surface in a shipped bundle, which is exactly the risk
> DR-025 names ("a client-side app that parses third-party pasted content has real supply-chain
> exposure").

---

## 8. Cross-check against the published-artifact constraint

The premise says the `.schema.json` is consumed by VS Code's yaml-language-server, so it must stay
standard-only. Verified against yaml-language-server **1.25.0**
(`redhat-developer/yaml-language-server`, HEAD `316c2231`, 2026-08-01):

- It vendors its own JSON Schema engine under `src/languageservice/parser/schemaValidation/`, with
  `draft04Validator.ts`, `draft07Validator.ts`, `draft2019Validator.ts`, **`draft2020Validator.ts`**,
  and a `validatorFactory.ts` that dispatches on `SchemaDraft.v2020_12`. **2020-12 is genuinely
  supported.**
- It imports `Ajv2020 from 'ajv/dist/2020'` (`src/languageservice/services/yamlSchemaService.ts:24`)
  only to validate *the schema document itself* against the meta-schema and to detect the declared
  draft. Instance validation is its own code.
- Its `package.json` deps are `ajv ^8.17.1`, `ajv-draft-04`, `ajv-i18n ^4.2.0`, `yaml 2.8.3`.
- Corollary: `ajv-errors`' `errorMessage` and any `$data` reference would be inert or a hard error
  there. The standard-only constraint is real and correctly stated.

Related divergence to record (Microsoft's `vscode-json-languageservice`, the upstream this vendors
from, gates it the same way): in 2020-12, `format` is **annotation-only** by default per the
format-annotation vocabulary — `jsonParser.ts` guards it behind `isFormatAssertionEnabled(...)`.
`ajv-formats` **asserts** `format`. If the artifact ever uses `format`, the editor and the app will
disagree about it. Cleanest resolution: don't use `format` in the published artifact — consistent
with DR-030's existing list of deliberate divergences.

---

## 9. Unverified

Things I could not confirm and am not asserting:

1. **CSP enforcement was not tested in a real browser.** The chain is: spec 07 §7.4 says
   `script-src 'self'`; ajv's source uses `new Function`; ajv's docs say that needs
   `'unsafe-eval'`. I did not load a page with that CSP header and observe the violation, and I did
   not verify empirically that a **dedicated Worker inherits the owner document's CSP** (the CSP
   spec says it does; I did not test it).
2. **The 2.0 KB standalone figure is schema-dependent.** It is for my representative d4-shaped
   schema, not the real `d4.schema.json`, which does not exist yet. ajv's own docs warn the
   standalone bundle can exceed ajv itself "when the total size of generated validation code is
   bigger than Ajv code" (<https://github.com/ajv-validator/ajv/blob/master/docs/standalone.md>
   line 7). Re-measure once the real artifact exists.
3. **Bundle sizes are esbuild measurements, not Vite/Rollup.** Tree-shaking differs. Treat them as
   relative, not absolute. React/ReactDOM were marked external throughout.
4. **rjsf and JSON Forms 2020-12 support was verified only at the validation layer**, not through a
   full interactive render with a 2020-12 schema containing `$dynamicRef` or `unevaluatedItems`.
   rjsf's own docs say 2020-12 "hasn't been fully tested with `@rjsf`" and I have no evidence
   either way beyond the validator round-trip.
5. **TanStack Form's abort/debounce behaviour was read from its docs and `.d.ts`, not exercised.**
   I confirmed `signal: AbortSignal` exists on `FieldApi` and that the docs describe the debounce
   semantics; I did not build a form and observe cancellation.
6. **`@cfworker/json-schema` and `@exodus/schemasafe` were not tested at all** — listed from
   registry metadata only, as options if runtime compilation ever becomes necessary.
7. **The 194×/1180× perf ratio is a single-machine, single-schema microbenchmark** (Node 26,
   darwin/arm64, 100 iterations, no warmup control beyond one pre-call). The order of magnitude is
   the claim; the exact figure is not.
8. **Whether `@hookform/resolvers` maintainers intend to revisit #791** is unknown. The issue was
   closed as `completed` with no fix present, which reads as board hygiene, but I have no statement
   from a maintainer either way.
9. **Hebrew/Hindi absence from `ajv-i18n`** was determined from `Object.keys()` on the installed
   package's default export. If those locales exist under a non-default subpath I did not find
   them.

---

## Appendix — reproduction

All work done in throwaway dirs (`/tmp/ajvres`, `/tmp/rjsf`, `/tmp/jf`, `/tmp/tsf`) with
Node 26.7.0 on darwin/arm64, 2026-08-19. Nothing was installed into this repo.

Key invocations:

```sh
npm i @hookform/resolvers@5.9.1 react-hook-form ajv ajv-formats ajv-errors@3
node -e "…ajvResolver(schema2020)…"        # → "no schema with key or ref …/2020-12/schema"
npm i @rjsf/core@6.8.0 @rjsf/validator-ajv8@6.8.0   # customizeValidator({AjvClass: Ajv2020})
npm i @jsonforms/core@3.8.0 @jsonforms/react@3.8.0  # <JsonForms ajv={new Ajv2020(...)} />
node -e "standaloneCode(ajv, validate)"    # → 13,658 bytes source → 2.0 KB gzip bundled
```

Sizes via `esbuild --bundle --minify --format=esm --platform=browser` + `zlib.gzipSync` /
`brotliCompressSync`. Registry data via `registry.npmjs.org`,
`api.npmjs.org/downloads/point/last-week`, and `gh api repos/{owner}/{repo}`.
