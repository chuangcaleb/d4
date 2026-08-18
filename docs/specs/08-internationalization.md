# 08 — Internationalization

## 8.1 Text units

Rationale in DR-015. `String.length` is never used on user text: every length the app
counts, limits, or reports is a text unit (`11 §11.2`).

```ts
const CJK_WIDE = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303F\uFF00-\uFF60\uFFE0-\uFFE6]/u;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function textUnits(s: string): number {
  let n = 0;
  for (const { segment } of segmenter.segment(s.normalize('NFC'))) {
    n += CJK_WIDE.test(segment) ? 2 : 1;
  }
  return n;
}
```

1. `normalize('NFC')` first, so precomposed and decomposed forms count alike. Normalize
   on input commit, so what is stored is what was counted.
2. Segment by grapheme cluster. An emoji ZWJ sequence, a Thai syllable with combining
   marks, a Devanagari cluster: one each.
3. Weight 2 for East-Asian wide scripts: Han, Hiragana, Katakana, Hangul, CJK
   punctuation, fullwidth forms.

### Effective lengths

| Field | Recommended | Latin | CJK | Max | Latin | CJK |
|-------|------------|-------|-----|-----|-------|-----|
| `key` | 24 | 24 | 12 | 80 | 80 | 40 |
| `label` | 24 | 24 | 12 | 80 | 80 | 40 |
| `title` | 60 | 60 | 30 | 120 | 120 | 60 |
| `body` | 400 | 400 | 200 | 1000 | 1000 | 500 |
| `description` | 200 | 200 | 100 | 400 | 400 | 200 |

Only `max` is enforced. Recommendations produce no diagnostic (DR-006), which is what
makes the weighting safe for CJK: 第一幕 as a key is 6 units, well inside every bound,
and nothing complains.

## 8.2 Counter UI

- Primary readout in units against the recommendation: `312 / 400`.
- Tooltip and `aria-label` give the grapheme count: "312 of 400 units · 156 characters".
- A short explainer on first encounter. Without it, a Chinese author typing 200
  characters and seeing `400/400` reads it as a bug.
- No state change past the recommendation. Red only at `max`. Never truncated.

## 8.3 Wrapping

- Break opportunities from `Intl.Segmenter(locale, {granularity: 'word'})`. Never
  `split(' ')` — Chinese has no spaces and would never wrap; Thai likewise.
- Overlong single segments break by grapheme cluster.
- CJK kinsoku table per `06 §6.2`.
- No hyphenation.
- In HTML form fields: `overflow-wrap: anywhere; word-break: normal; line-break: strict;
  hanging-punctuation: allow-end`. Never `word-break: break-all`, which breaks Latin
  words mid-letter.

## 8.4 Bidirectional text

| Concern | Behaviour |
|---------|-----------|
| **UI chrome** | Mirrors with locale. CSS logical properties throughout, never `left`/`right` |
| **Text runs** | Every user-content node gets `dir="auto"`, so an Arabic title in an English UI lays out correctly |
| **Plot time axis** | Controlled **only** by `frame.axis.direction`, default `ltr`. Never inferred from UI locale |

Whether narrative time runs right-to-left for an RTL reader is an authorial choice, not
a locale fact. Silently flipping a diagram when the interface language changes would be
alarming — hence an explicit frame field with a visible toggle.

In SVG, `dir` is not reliably honoured. Bidi runs are resolved during the wrap step into
pre-ordered display strings, with `text-anchor` set from each run's resolved base
direction. Wrapping already produces explicit line arrays, so this is its natural home.

## 8.5 Fonts

System stack with explicit CJK fallbacks, so no remote font ever loads (`07 §7.4`):

```css
--font-ui: system-ui, -apple-system, "Segoe UI", Roboto,
           "Hiragino Sans", "Noto Sans CJK JP", "Microsoft YaHei",
           "PingFang SC", "Malgun Gothic", sans-serif;
```

Measure with the identical `FontSpec` used for the SVG `font-family` attribute. Never
assume a fixed character advance ratio; always measure.

## 8.6 Collation, numbers, dates

- Sort user-visible lists with `Intl.Collator(locale)`. Default `Array.sort()` is
  code-point order — it puts `Ä` after `Z` and mis-sorts every CJK list.
- Percentages via `Intl.NumberFormat(locale, { style: 'percent' })`.
- Stored axis values are plain decimals with `.`, locale-independent. Input accepts
  locale separators and normalizes on blur — a German author typing `0,25` must not
  silently become `25`.
- `meta` dates stored ISO 8601 UTC, displayed with `Intl.DateTimeFormat(locale)`.

## 8.7 UI localization

- All UI strings, including diagnostic messages, externalized from the start.
  Retrofitting extraction later is far more expensive.
- Diagnostic `code` values are stable identifiers, **never** translated. The `message`
  is. The code appears beside the message so support and search work across languages.
- Never build sentences by concatenation. ICU MessageFormat with named arguments and
  plurals: `{count, plural, one {# error} other {# errors}}`.
- `meta.locale` drives that document's content handling, independently of UI language. A
  German author can write a Japanese document.

## 8.8 Test fixtures

Each exercises the full pipeline through render and export:

English · Chinese Simplified and Traditional · Japanese (mixed kana/kanji/Latin, kinsoku
cases) · Korean · Arabic · Hebrew (mixed with Latin numerals) · Thai (no spaces,
combining marks, no wide weighting) · Hindi (Devanagari clusters) · emoji and ZWJ
sequences · mixed-script single titles.

Per fixture: unit counts match hand-computed expectations, wrapping orphans no combining
marks, no clipping at declared maxima, exported PNG byte-stable across runs.
