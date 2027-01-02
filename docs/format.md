# Timeline format

A timeline is a [TOML](https://toml.io) file. It describes a structure that any story could follow (`shape`), and fills it with one story's text (`data`).

```toml
version = 1
kind = "timeline"
meta.title = "Cinderella"

[shape.acts]
type = "interval"
entries.setup = { at = 0 }
entries.the_ball = { at = 0.3 }
entries.the_search = { at = 0.75 }

[shape.moments]
label = "Key Moments"
type = "point"
entries.invitation = { at = 0.15 }
entries.midnight = { at.end = "acts.the_ball" }

[data]
acts.setup = "Cinderella serves her stepfamily"
moments.invitation = "The palace invites every young woman to a ball"
acts.the_ball = "Cinderella dances with the prince"
moments.midnight = "The spell breaks and she loses a slipper"
```

`data` omits `acts.the_search`, so it shows "No text yet".

## Top level

| Field     | Required         | Meaning                           |
| --------- | ---------------- | --------------------------------- |
| `version` | Yes              | Always `1`                        |
| `kind`    | Yes              | Always `timeline`                 |
| `meta`    | No               | `title`, shown above the timeline |
| `shape`   | Yes, or `preset` | The timeline's lanes              |
| `preset`  | Yes, or `shape`  | A [ready-made shape](#presets)    |
| `data`    | No               | Text for the entries              |

A field that isn't described on this page is an error, so typos don't go unnoticed. So is writing the same key twice.

Write `version`, `kind`, `preset` and `meta.title` at the top of the file. Anything below a `[header]` belongs to that header, up to the next one.

The shorter examples below leave out `version` and `kind`, but your file needs them.

## Lanes

`shape` holds one or more lanes, shown as columns in the order you write them. Each lane has:

| Field     | Required | Meaning                         |
| --------- | -------- | ------------------------------- |
| `type`    | Yes      | `interval` or `point`           |
| `label`   | No       | Name shown above the lane       |
| `entries` | Yes      | One or more intervals or points |

Each entry has an `at`, and optionally a `label`.

One exception to showing every lane: [a lane with no entries in `data` is hidden once another lane has one](#text).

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

```toml
[shape.acts]
type = "interval"
entries.one = { at = 0 }
entries.two = { at = 0.25 }
entries.three = { at = 0.75 }

[shape.moments]
type = "point"
entries.inciting_incident = { at = 0.1 }
entries.act_two_begins = { at.start = "acts.two" }
entries.midpoint = { at.center = "acts.two" }
entries.ending = { at.end = "acts.three" }
```

Use one of `start`, `center` or `end`. They are exact: here they are `0.25`, `0.5` and `1`. If you move the interval, the point follows. A point can refer to an interval in any lane, but not to another point.

## Keys and labels

The names you give lanes and entries, such as `the_ball`, are keys. A key starts with a letter, followed by letters, digits or underscores. Only the letters A to Z work in keys; a `label` can use any language. Capitals matter: `Midnight` and `midnight` are different keys.

Without a `label`, the key is shown in title case: `the_ball` becomes "The Ball". Write a `label` when you want anything else:

```toml
[shape.moments]
type = "point"
entries.return_home = { at = 0.9, label = "Return with the Elixir" }
```

## Text

`data` gives entries their text, using `lane.entry` keys. Each key must match an entry in `shape`, or in your [preset](#presets). Order doesn't matter, so you can group text by lane or follow the story across lanes.

If you haven't written an entry's text yet, leave the entry out or give it empty text: `acts.setup = ""`. Both show "No text yet" while the lane is shown. A label or title can't be blank.

Once any entry is in `data`, a lane with no entries there is hidden. This lets you keep one `shape` for many stories, and skip a lane by leaving its entries out. Empty text counts, so `acts.setup = ""` keeps the `acts` lane shown. While `data` has no entries at all, every lane is shown.

A hidden lane is still checked for errors, and points can still refer to its intervals.

Text, labels and the title always need quotes. Inside double quotes, write `\"` for a double quote and `\\` for a backslash. Inside single quotes, everything is kept as you typed it, so text can contain double quotes but not single ones.

Use three quotes for text over several lines, or text with both kinds of quotes:

```toml
[shape.acts]
type = "interval"
entries.one = { at = 0 }
entries.two = { at = 0.5 }

[data]
acts.one = 'They call her "Cinderella"'
acts.two = """
"Where's my slipper?" she asks,
and runs."""
```

## Presets

A preset is a ready-made shape. Name a preset with `preset`, and leave out `shape`:

```toml
preset = "story_circle@1"

[data]
story_circle.you = "Cinderella serves her stepfamily"
story_circle.need = "She longs to go to the ball"
```

This gives the same timeline as writing out the preset's shape. Each link below shows a preset's lanes and keys:

| Preset                                                          | Contents                                    |
| --------------------------------------------------------------- | ------------------------------------------- |
| [`story_circle@1`](../src/timeline/presets/story_circle@1.toml) | Dan Harmon's eight steps                    |
| [`save_the_cat@1`](../src/timeline/presets/save_the_cat@1.toml) | Blake Snyder's three acts and fifteen beats |

A preset's name uses lowercase letters, digits and underscores, and starts with a letter. The number after `@` is the preset's version: a whole number from 1. The version is required.

Your file keeps the preset version it names. A newer version can't break your keys or move your entries. Only the wording of a label can change within a version.

A dot can group related presets under one name, as in `name.variant@1`. No preset uses a dot yet.

### Expanding a preset

A file can't have both `preset` and `shape`, so you can't change part of a preset. To do that, choose **Expand preset** in the web editor's File menu. It writes the preset's full shape into your file, ready to edit. The `preset` line stays as a comment:

```toml
# preset = "story_circle@1"

[shape.story_circle]
label = "Story Circle Stages"
type = "interval"
entries.you = { at = 0 }
entries.need = { at = 0.125 }
# …and the other six steps

[data]
story_circle.you = "Cinderella serves her stepfamily"
story_circle.need = "She longs to go to the ball"
```

Your title, `data` and comments don't change, and the timeline looks the same. Undo restores the file from before.

Expand a preset before you share the file with a tool without d4's presets. The expanded file works there, because it defines its own shape.

**Expand preset** is disabled if the file isn't valid TOML, already has a `shape`, or doesn't name a preset that exists.

## Crowded entries

Scaling on the timeline always matches position, so two entries close together make the whole timeline taller. Each entry has room for its label and at least two lines of text. If longer text doesn't fit, it is collapsed, with a "More" button that shows the rest.

Points too close together to fit even this way, instead share one block of text, in story order, with a dot at each exact position. If there isn't room for everyone's text, labels come first. An interval that short can't be moved, so the next interval may cover its label and text.

## Errors

Each error says what is wrong and where. It gives the line and column, unless the error is with the whole file, such as a missing `version`. The web editor underlines errors in the source and lists them by line; click one to go to it.

A misspelled field. You see what is missing and what you wrote instead:

```toml
version = 1
kind = "timeline"

[shape.acts]
tpye = "interval"
entries.setup = { at = 0 }
```

```text
line 4, column 8: shape.acts: missing "type"
line 5, column 1: shape.acts: unknown field "tpye"
```

Errors are checked in three steps, and only the first step that finds any is shown:

1. Is the file valid TOML? You see only the first error, so fixing it can reveal another.
2. Does it have the right fields and values? You see every error.
3. Do its positions and references fit together? You see every error that doesn't depend on fixing another first. For example, if a lane's intervals are out of order, points that refer to that lane aren't checked for sharing a position.

Text without quotes. The message doesn't mention quotes, but it points to where the text starts:

```toml
version = 1
kind = "timeline"

[shape.acts]
type = "interval"
entries.one = { at = 0 }

[data]
acts.one = Cinderella serves her stepfamily
```

```text
line 9, column 12: Unexpected character
```

A misspelled reference:

```toml
version = 1
kind = "timeline"

[shape.acts]
type = "interval"
entries.one = { at = 0 }

[data]
acts.won = "Cinderella serves her stepfamily"
```

```text
line 9, column 6: data.acts.won: no entry "acts.won" in shape
```

A preset without its version:

```toml
version = 1
kind = "timeline"
preset = "story_circle"
```

```text
line 3, column 1: preset: must look like name@version
```

A misspelled preset. The keys in `data` aren't checked until you fix the name:

```toml
version = 1
kind = "timeline"
preset = "story_circel@1"
```

```text
line 3, column 1: preset: no preset "story_circel"
```

A preset version that doesn't exist:

```toml
version = 1
kind = "timeline"
preset = "story_circle@9"
```

```text
line 3, column 1: preset: no version 9 of "story_circle"
```

A key that isn't in the preset:

```toml
version = 1
kind = "timeline"
preset = "story_circle@1"

[data]
story_circle.won = "Cinderella serves her stepfamily"
```

```text
line 6, column 14: data.story_circle.won: no entry "story_circle.won" in preset "story_circle@1"
```

Neither a preset nor a shape:

```toml
version = 1
kind = "timeline"
```

```text
missing "shape" or "preset"
```

A preset together with a shape:

```toml
version = 1
kind = "timeline"
preset = "story_circle@1"

[shape.acts]
type = "interval"
entries.one = { at = 0 }
```

```text
line 3, column 1: preset: can't be used together with "shape"
```

Intervals out of order:

```toml
version = 1
kind = "timeline"

[shape.acts]
type = "interval"
entries.one = { at = 0 }
entries.three = { at = 0.75 }
entries.two = { at = 0.25 }
```

```text
line 8, column 17: shape.acts.entries.two.at: must be greater than 0.75, where the interval before it ("three") starts
```

A top-level field below a header, which makes it part of that header's table:

```toml
kind = "timeline"

[shape.acts]
type = "interval"
entries.one = { at = 0 }

version = 1
```

```text
missing "version"
line 7, column 1: shape.acts: unknown field "version"
```
