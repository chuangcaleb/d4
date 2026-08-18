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
  projectDocuments: 20,

  // text, in TEXT UNITS (08), never characters.
  // `recommended` is advisory UI only and produces NO diagnostic (13 DR-006).
  // `max` is enforced as an error.
  text: {
    key:         { recommended: 24,    max: 80    },
    label:       { recommended: 24,    max: 80    },
    description: { recommended: 200,   max: 400   },
    title:       { recommended: 60,    max: 120   },
    body:        { recommended: 400,   max: 1_000 },
    metaTitle:   { recommended: 120,   max: 240   },
    metaNotes:   { recommended: 1_000, max: 2_000 },
    relation:    { recommended: 24,    max: 48    },
  },

  // theme map
  gridCols: 10,
  gridRows: 10,
  slots: 60,
  slotTypes: 12,
  links: 80,

  // plot structure
  intervalSets: 4,
  intervalsPerSet: 8,
  intervalsTotal: 24,
  points: 50,
  axisTicks: 50,

  // view — presentation only, clamped not rejected
  slotWidth:    { min: 80,  max: 480,   default: 200 },
  slotHeight:   { min: 60,  max: 360,   default: 120 },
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
| Text `max` | `error` |
| Text `recommended` | **Nothing.** Advisory display only (DR-006) |
| `view` dimensions | Clamp to range, `VIEW_VALUE_CLAMPED` warning. A 40,000px slot is a typo, not an attack |
| `docBytes` | Hard abort before parse |
| `exportMaxPx` | Refuse with computed dimensions, offer a lower scale |

Worst case at every maximum: 60 slots × (80+80+1000+400 units) ≈ 94k units, 80 links, 24
intervals, 50 points — and bounded by `docBytes` long before layout sees it. Caps are
chosen for legibility and resource bounds, not performance; performance is not the
constraint at these sizes.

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

## 7.3 Safe parsing

### YAML

`yaml` (eemeli), `core` schema, every expansion feature explicitly off:

```ts
parse(raw, {
  schema: 'core',
  merge: false,           // no << merge keys
  maxAliasCount: 0,       // no aliases at all → kills billion-laughs
  customTags: [],         // no custom constructors
  strict: true,
  uniqueKeys: true,       // duplicate keys error, not last-wins
  prettyErrors: true,
});
```

Then scan the raw text for anchor (`&name`), alias (`*name`), merge (`<<:`), or tag
(`!`) syntax outside quoted scalars → `UNSAFE_YAML_FEATURE`. Belt and braces: relying
only on parser options means a dependency upgrade changing a default silently reopens
the hole.

`uniqueKeys` matters specifically because a document defining the same slot twice, with
the second silently winning, is exactly the *coherent but wrong* class (`04 §4.4`).

### JSON

`JSON.parse` is safe by construction. Afterward, reject `__proto__`, `constructor`, or
`prototype` as keys at any depth. Zod `.strict()` catches these in most positions, but
`data` is a record with dynamic keys, so an explicit check is required there. Build the
data record with `Object.create(null)` or a `Map`.

### Depth and timeout

- Reject nesting deeper than `LIMITS.parseDepth` levels.
- Wrap parse in a 2s watchdog. Parsing runs in a Web Worker so `terminate()` is real
  (DR-023).

## 7.4 Injection defence

Every channel by which a document string could become code or a network request is
closed.

**Text.** Never `dangerouslySetInnerHTML`, `innerHTML`, or `insertAdjacentHTML`. All
user text goes through React children or SVG `<text>` children, which escape by
construction. `react/no-danger` is a project-wide error with no exceptions. No markdown
rendering of `title` or `body` in v1.

**Colour.** Never pass a config string into a style. Two accepted forms:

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

Rejects `url(https://tracker/x.png)`, `expression(...)`, `var(--anything)`, and any
attribute-breakout attempt during serialization.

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
