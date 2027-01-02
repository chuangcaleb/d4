# Presets are a separate field with pinned versions

A file either defines its own `shape` or names a preset, as in `preset = "story_circle@1"`. The preset has its own field because TOML rejects `[shape.moments]` in a file that also says `shape = "story_circle@1"`, which would rule out adding lanes to a preset later. The version is required, because `data` names a preset's keys: if a file could follow the latest version, changing a preset could break the file or move its entries.

## Considered options

- `shape = "story_circle@1"`: one field fewer, but leaves no room for adding lanes.
- `shape.preset = "story_circle@1"`: leaves room, but mixes a setting with the author's lane names and reserves one of them.
- Overriding parts of a preset: deferred. Removing an entry would need syntax of our own, since TOML has no null, and an added interval would need a rule for its place, since file order carries meaning (ADR 0001). Authors expand the preset into a full shape instead.
- Semantic versions: every file names an exact version, so minor and patch numbers would tell d4 nothing.

## Consequences

- d4 keeps every released version of a preset.
- Adding, removing or renaming a key, moving a position or reordering lanes needs a new version. Rewording a label does not.
- A file that uses a preset needs a tool that has that preset. Expanding it makes the file self-contained.
- A preset's version is separate from the file's `version`, which is the version of the format.
- A dot in a preset's name, as in `save_the_cat.novel@1`, groups related presets. They need not share lanes or keys.
