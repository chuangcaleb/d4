# 08 — Internationalization

## 8.1 Text units

Rationale in DR-015, **narrowed to layout only** by DR-036. Text units govern no limit and
feed no counter — they exist so wrapping and the density ladder can estimate drawn width.
`String.length` is never used on user text inside `layout/` (`11 §11.2`).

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

### Effective width

Weighting is an estimate of **drawn width**, not a budget. A 60-unit title is roughly 30 CJK
characters or 60 Latin, occupying about the same space — which is what the density ladder and
the wrap step need to know, and the only thing they use it for.

There is exactly one bound on any string, and it is not measured in units: the single
absurdity cap of 4096 **code points**, published as `maxLength` and enforced as
`TEXT_TOO_LONG` (DR-036, `07 §7.1`). Per-field maxima and the whole `recommended` ladder are
deleted, which is what makes the weighting safe for CJK — 第一幕 as a key is 6 units, and
nothing anywhere compares that number to anything.

## 8.2 No length feedback

This section previously specified a counter UI. There is none. DR-036 deleted length feedback
of every kind, at every threshold, everywhere in the app: no `312 / 400` readout, no unit
tooltip, no first-encounter explainer, no colour change approaching a bound.

The section is kept rather than renumbered, because committed records cite `§8.4` and `§8.8`
and `docs/adr/` is append-only.

What survives is the reason the counter was hard to get right, now discharged instead of
solved: a Chinese author typing 200 characters and seeing `400/400` reads it as a bug. With no
counter there is nothing to misread. Input is never blocked or truncated, and the one cap a
document can breach is far outside anything a person types.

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
| **Timeline axis** | Always runs `0 → 1` in the reading direction of the axis labels. Never inferred from UI locale |

The axis is not flipped by the UI locale: silently reversing a diagram when the interface
language changes would be alarming, and whether narrative time reads right-to-left is an
authorial question v1 does not answer (DR-028).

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
marks, no text falls below the 11px floor, exported PNG byte-stable across runs.
