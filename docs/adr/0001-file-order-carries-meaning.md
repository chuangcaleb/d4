# File order of lanes and intervals carries meaning

Lanes display in the order they appear in the file, and intervals must be written in ascending order. TOML officially treats table keys as unordered, as JSON does, but we accept that mismatch because keyed entries (`entries.you = { at = 0 }`) read and reference better than lists of objects with a `key` field.

## Consequences

- A tool that sorts keys can reorder lanes, or make a file invalid.
- Keys must start with a letter: JavaScript moves purely numeric keys to the front of an object.
- JSON Schema cannot check order, so code does.
