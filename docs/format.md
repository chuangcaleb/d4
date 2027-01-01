# Timeline format

A timeline is a YAML file. It describes a structure that any story could follow (`shape`), and fills it with one story's text (`data`).

```yaml
version: 1
kind: timeline
meta:
  title: Cinderella
shape:
  acts:
    type: interval
    entries:
      setup: { at: 0 }
      the_ball: { at: 0.3 }
      the_search: { at: 0.75 }
  moments:
    label: Key Moments
    type: point
    entries:
      invitation: { at: 0.15 }
      midnight: { at: { end: acts.the_ball } }
data:
  acts.setup: Cinderella serves her stepfamily
  moments.invitation: The palace invites every young woman to a ball
  acts.the_ball: Cinderella dances with the prince
  moments.midnight: The spell breaks and she loses a slipper
```

`data` omits `acts.the_search`, so it shows "No text yet".

## Top level

| Field     | Required | Meaning                           |
| --------- | -------- | --------------------------------- |
| `version` | Yes      | Always `1`                        |
| `kind`    | Yes      | Always `timeline`                 |
| `meta`    | No       | `title`, shown above the timeline |
| `shape`   | Yes      | The timeline's lanes              |
| `data`    | No       | Text for the entries              |

A field that isn't described on this page is an error, so typos don't go unnoticed. So is writing the same key twice. A file holds one timeline, so a `---` line that starts a second YAML document is an error too.

The shorter examples below leave out `version` and `kind`, but your file needs them.

## Lanes

`shape` holds one or more lanes, shown as columns in the order you write them. Each lane has:

| Field     | Required | Meaning                         |
| --------- | -------- | ------------------------------- |
| `type`    | Yes      | `interval` or `point`           |
| `label`   | No       | Name shown above the lane       |
| `entries` | Yes      | One or more intervals or points |

Each entry has an `at`, and optionally a `label`.

## Positions

Positions run from `0`, the beginning of the story, to `1`, the end. `0.5` is halfway.

## Intervals

An interval is a stretch of the story, such as an act. Its `at` is where it starts. It ends where the next interval in its lane starts, and the last one implicitly ends at `1`.

- The first interval always starts at `0`.
- Write intervals in order, each starting later than the one before.
- `at` is a number less than `1`.

## Points

A point marks a single position, such as a turning point. You can write points in any order, but two points in one lane can't share a position.

A point's `at` is either a number or a place on an interval, written as `lane.entry`:

```yaml
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
      two: { at: 0.25 }
      three: { at: 0.75 }
  moments:
    type: point
    entries:
      inciting_incident: { at: 0.1 }
      act_two_begins: { at: { start: acts.two } }
      midpoint: { at: { center: acts.two } }
      ending: { at: { end: acts.three } }
```

Use one of `start`, `center` or `end`. They are exact: here they are `0.25`, `0.5` and `1`. If you move the interval, the point follows. A point can refer to an interval in any lane, but not to another point.

## Keys and labels

The names you give lanes and entries, such as `the_ball`, are keys. A key starts with a letter, followed by letters, digits or underscores. Only the letters A to Z work in keys; a `label` can use any language. Capitals matter: `Midnight` and `midnight` are different keys.

Without a `label`, the key is shown in title case: `the_ball` becomes "The Ball". Write a `label` when you want anything else:

```yaml
shape:
  moments:
    type: point
    entries:
      return_home: { at: 0.9, label: Return with the Elixir }
```

## Text

`data` gives entries their text, using `lane.entry` keys. Each key must match an entry in `shape`. Order doesn't matter, so you can group text by lane or follow the story across lanes.

Leave an entry out if you haven't written its text yet. A key with nothing after it is an error.

A label or title can't be blank, even in quotes.

Text, labels and the title must be text, so put quotes around one that is only a number: `label: "1977"`.

Use `|-` for text over several lines, or text containing characters that YAML treats specially. A colon followed by a space, or a leading `&`, `*` or `!`, causes an error. A space followed by `#` starts a comment, which silently drops the rest of the line:

```yaml
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
data:
  acts.one: |-
    *Once upon a time*: a kingdom, a ball,
    and slipper #1.
```

## Crowded entries

Scaling on the timeline always matches position, so two entries close together make the whole timeline taller. Each entry has room for its label and at least two lines of text. If longer text doesn't fit, it is truncated, with a "More" button that shows the rest.

Points too close together to fit even this way, instead share one block of text, in story order, with a dot at each exact position. If there isn't room for everyone's text, labels come first. An interval that short can't be moved, so the next interval may cover its label and text.

## Errors

Each error says what is wrong and where. It gives the line and column, unless the error is with the whole file, such as a missing `version`. The web editor underlines errors in the source and lists them by line; click one to go to it.

A misspelled field. You see what is missing and what you wrote instead:

```yaml
version: 1
kind: timeline
shape:
  acts:
    tpye: interval
    entries:
      setup: { at: 0 }
```

```text
line 4, column 3: shape.acts: missing "type"
line 5, column 5: shape.acts: unknown field "tpye"
```

Errors are checked in three steps, and only the first step that finds any is shown:

1. Is the file valid YAML? You see every error.
2. Does it have the right fields and values? You see every error.
3. Do its positions and references fit together? You see every error that doesn't depend on fixing another first. For example, if a lane's intervals are out of order, points that refer to that lane aren't checked for sharing a position.

Text that YAML treats specially:

```yaml
version: 1
kind: timeline
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
data:
  acts.one: !wow she serves
```

```text
line 9, column 3: data.acts.one: tag "!wow" is not supported
If this is text, put it in quotes or use |-
```

`&` starts an anchor, `*` an alias and `!` a tag. d4 doesn't support these YAML features, even when used correctly.

A misspelled reference:

```yaml
version: 1
kind: timeline
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
data:
  acts.won: Cinderella serves her stepfamily
```

```text
line 9, column 3: data.acts.won: no entry "acts.won" in shape
```

Intervals out of order:

```yaml
version: 1
kind: timeline
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
      three: { at: 0.75 }
      two: { at: 0.25 }
```

```text
line 9, column 14: shape.acts.entries.two.at: must be greater than 0.75, where the interval before it ("three") starts
```

Blank text:

```yaml
version: 1
kind: timeline
shape:
  acts:
    type: interval
    entries:
      one: { at: 0 }
data:
  acts.one:
```

```text
line 9, column 3: data.acts.one: is blank
```
