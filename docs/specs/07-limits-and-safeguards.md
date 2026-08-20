# 07 — Limits and Safeguards

Threat model: every config document is **untrusted input**, including ones the user
believes they authored. Documents are built to be pasted, shared, and committed, so they
arrive from other people. There is no server-side trust boundary; the renderer is the
boundary.

## 7.1 Limits

```ts
export const LIMITS = {
  // document
  docBytes: 262_144,            // 256 KiB, pre-parse
  docLines: 20_000,             // pre-parse scan — §7.2
  docLineBytes: 65_536,         // any single line, pre-parse scan — §7.2
  parseDepth: 12,               // maximum nesting — §7.3

  // text, in code points, never text units — text units are layout-only and
  // govern no limit (DR-036 narrows DR-015). One uniform absurdity cap,
  // published as `maxLength`, enforced as one code, `TEXT_TOO_LONG`.
  text: { max: 4096 },

  // map — `grid` is retired; `at` carries `integer, minimum 1, maximum 10`
  // per axis in the contract, which caps a map at 10×10 = 100 cells
  // structurally, so no separate canvas cap exists (DR-042).
  nodes: 60,
  edges: 80,

  // timeline
  intervalSets: 4,
  intervalsPerSet: 8,
  intervalsTotal: 24,
  points: 50,
  axisTicks: 50,

  // view — presentation only, rejected out of range, not clamped (DR-045)
  nodeWidth:    { min: 80,  max: 480,   default: 200 },
  nodeHeight:   { min: 60,  max: 360,   default: 120 },
  gapX:         { min: 0,   max: 160,   default: 32  },
  gapY:         { min: 0,   max: 160,   default: 32  },
  padding:      { min: 0,   max: 96,    default: 24  },
  trackHeight:  { min: 24,  max: 160,   default: 56  },
  trackGap:     { min: 0,   max: 48,    default: 8   },
  canvasLength: { min: 320, max: 4_000, default: 960 },

  // export
  exportScale: { min: 1, max: 3, default: 2 },
  exportMaxPx: 8_000,

  // runtime
  undoDepth: 50,
  textMetricCacheEntries: 2_000,
  localStorageBytes: 2_097_152,
  parseTimeoutMs: 2_000,
} as const;
```

### Handling policy

| Breach | Response |
|--------|----------|
| Counts | `error`. Still render what is renderable, with the error ribbon |
| Text `max` | `error`, `TEXT_TOO_LONG`. In contract as `maxLength` — refuses to render (DR-034) |
| `view` dimensions | `error`, `VIEW_VALUE_OUT_OF_RANGE`. In contract — refuses to render. The clamp is gone, not renamed (DR-045) |
| `SET_EMPTY` | In contract, yet draws annotated with a warning rather than refusing. A closed exception list of one; any addition is a new record (DR-039) |
| `SET_HEAD_UNCOVERED` | Out of contract — cross-field, no 2020-12 expression under identity-keyed intervals (DR-050). Draws annotated regardless |
| `docBytes` | Hard abort before parse |
| `exportMaxPx` | Refuse with computed dimensions, offer a lower scale |

Worst case at every maximum: 60 nodes and 80 edges, each string at the 4096-code-point
cap; 4 interval sets × 8 intervals (24 total), 50 points, 50 axis ticks — bounded by
`docBytes` long before layout sees it. Caps are chosen for legibility and resource
bounds, not performance; performance is not the constraint at these sizes.

## 7.2 Pre-parse size gate

```
bytes = new TextEncoder().encode(raw).byteLength
if (bytes > LIMITS.docBytes) abort SIZE_EXCEEDED
```

Bytes, not `String.length`: a 256k-character CJK document is 768 KB of UTF-8, and the
gate exists to bound parser work, which scales with bytes.

Also reject before parse: more than `LIMITS.docLines` lines, or any single line over
`LIMITS.docLineBytes`. Cheap scans that stop pathological inputs technically under the
byte cap.

`docBytes` fires **pre-parse, and only pre-parse.** Nothing gates a document assembled
in the app, so it can build and export a document it would then refuse to
re-import. The document-size gate belongs at **every boundary that produces or accepts
a document** — import, export, autosave, and the app's own commit path — not only in
front of the parser (DR-036).

## 7.3 Safe parsing

### The d4 YAML profile

A document is valid iff its **JSON projection** validates (DR-032). The **d4 YAML
profile** is the subset of YAML that maps losslessly onto that JSON model. Beyond
anchors, aliases, merge keys, and custom tags — already rejected below — these are
`YAML_PROFILE_VIOLATION`:

- Non-string mapping keys (`1: foo`, `true: foo`)
- Duplicate mapping keys
- Multi-document streams (`---` separated)
- `.inf`, `-.inf`, `.nan` — no JSON representation exists

### YAML

`yaml` (eemeli), `core` schema, every expansion feature explicitly off:

```ts
parse(raw, {
  schema: 'core',        // YAML 1.2 core schema, pinned by name (DR-032)
  merge: false,           // no << merge keys
  maxAliasCount: 0,       // no aliases at all → kills billion-laughs
  customTags: [],         // no custom constructors
  strict: true,
  uniqueKeys: true,       // duplicate keys error, not last-wins
  prettyErrors: true,
});
```

Pinning `core` by name is what makes `createdAt: 2026-07-31T00:00:00Z` a string rather
than a Date, and what stops `on`/`yes`/`off` resolving as YAML 1.1 booleans. Three
consequences follow: timestamps are strings, `format: date-time`; numbers are
parse-permissive and emit-canonical; and explicit `null` on an optional scalar is
accepted as absent.

Then scan the raw text for anchor (`&name`), alias (`*name`), merge (`<<:`), or tag
(`!`) syntax outside quoted scalars → `UNSAFE_YAML_FEATURE`. Belt and braces: relying
only on parser options means a dependency upgrade changing a default silently reopens
the hole.

`uniqueKeys` matters specifically because a document defining the same node twice, with
the second silently winning, is exactly the *coherent but wrong* class (`04 §4.4`).

### JSON

`JSON.parse` is safe by construction. Afterward, reject `__proto__`, `constructor`, or
`prototype` as keys at any depth. The precompiled ajv validator closes every object with
`additionalProperties: false` (DR-033), so this check is needed only where `data` is
open — its properties are author-chosen frame keys, so it is the one object not closed
(DR-037, DR-047). Build the data record with `Object.create(null)` or a `Map`.

### Depth and timeout

- Reject nesting deeper than `LIMITS.parseDepth` levels.
- Wrap parse in a 2s watchdog. Parsing runs in a Web Worker so `terminate()` is real
  (DR-023).

This safe-parse layer is **deferred** out of the earliest phases. It must land **before
the first public deployment** — a hard gate, not a preference.

## 7.4 Injection defence

Every channel by which a document string could become code or a network request is
closed.

**Text.** Never `dangerouslySetInnerHTML`, `innerHTML`, or `insertAdjacentHTML`. All
user text goes through React children or SVG `<text>` children, which escape by
construction. `react/no-danger` is a project-wide error with no exceptions. No markdown
rendering of `title` or `body` in v1.

**Colour.** All colour configuration is deferred to a later phase (DR-045): v1 has no
`color` field, so no document string ever reaches a style. `safeColor`, `PALETTE`, and
`HEX` below are **specified and unreferenced** in v1, retained for when colour returns:

```ts
const PALETTE = ['slate','emerald','sky','violet','amber','rose', ...] as const;
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

function safeColor(input: unknown, fallback: Token): string {
  if (typeof input !== 'string') return resolve(fallback);
  if (PALETTE.includes(input as Token)) return resolve(input as Token);
  if (HEX.test(input)) return input;
  return resolve(fallback);   // + COLOR_INVALID warning
}
```

The rule they encode — never pass a config string into a style — is what stops
`url(https://tracker/x.png)`, `expression(...)`, `var(--anything)`, and attribute
breakout when colour returns.

**Icons.** Allowlisted name only, resolved against a bundled set. Never inline SVG, data
URIs, or URLs (DR-026).

**Numbers.** Every numeric field `Number.isFinite`-checked and clamped. `NaN`,
`Infinity`, and `-0` rejected explicitly — a `NaN` in an SVG coordinate silently drops
the element, which looks like data loss.

**Network.** A config document can never cause a request (DR-026).

### CSP

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' blob: data:;
font-src 'self';
connect-src 'self';
object-src 'none';
frame-ancestors 'none';
base-uri 'none';
form-action 'none';
```

`img-src blob: data:` is required for PNG export. `style-src 'unsafe-inline'` is
accepted in v1 — rationale and the deferred tightening in DR-022.

`script-src 'self'` is precisely what forces the schema validator to be compiled at
**build time**: ajv compiles with `new Function`, which cannot coexist with this CSP.
The runtime artifact is ajv's standalone codegen output, and ajv itself is a
devDependency (DR-035, **provisional**: the constraint is settled, the response is
not).

The future markdown code-block renderer (`10`) will run in a sandboxed iframe
(`sandbox="allow-scripts"`, no `allow-same-origin`) with its own CSP, since at that
point documents arrive from arbitrary third-party markdown.

## 7.5 Export-path safety

- Serialize with `XMLSerializer` on a real DOM tree. Never assemble SVG by string
  concatenation — hand-rolled escaping of user text is how an XSS lands in a file
  someone later opens in a browser.
- Exported SVG resolves tokens to literal hex and contains no `<script>`, no event
  attributes, no external references. Asserted by a test grepping serialized output for
  `script|on[a-z]+=|href|xlink:href|@import|url\(`.
- Downloads use `Blob` + `URL.createObjectURL`, revoked after. Never `data:text/html`.

## 7.6 Filename sanitization

```ts
function safeFilename(s: string): string {
  return (s || 'diagram')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '')   // control + illegal
    .replace(/^\.+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i, '_$1')
    .slice(0, 60) || 'diagram';
}
```

Truncate by grapheme cluster to 60, then verify UTF-8 byte length under 80 — filesystems
cap on bytes, and CJK filenames hit that at 27 characters.

## 7.7 Import safeguards

- Import never overwrites the current document. It opens as a new one.
- Pre-import summary: kind, title, counts, diagnostic count, before committing.
- Documents with errors still import — refusing means the user cannot fix a document in
  the tool that reports the breakage.
- Accept `.yaml`, `.yml`, `.json`, `.txt`, and plain text only. Reject other MIME types
  before reading.
- **Never auto-import from a URL query parameter or hash.** A link that silently loads a
  document is a phishing surface.

## 7.8 Other

- **Autosave quota** — check remaining budget before writing; on `QuotaExceededError`
  show a non-dismissable warning with an export prompt. A silently failing autosave is
  worse than none.
- **Worker isolation** — parse and validate from Phase 1, layout from Phase 2 (DR-023).
- **No telemetry of document content.** Event names and counts only, never titles,
  bodies, or serialized documents.
- **Small dependency surface** (`11`), pinned exactly, lockfile audited in CI.
