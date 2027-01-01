# TOML is the only timeline format

Timeline files were YAML, and are now TOML, because TOML is easier to author. `acts.setup = "…"` is native TOML for a value inside a table, where YAML reads `acts.setup` as one flat key that d4 had to interpret with a rule of its own. Indentation never matters, and quotes mark where text starts and ends, so prose no longer needs care around `: `, `#`, `&`, `*` or `!`.

We considered offering YAML and JSON as well. Each would need its own parsing, error locations, error wording, highlighting and docs, so we offer one format until there is a reason for more.

## Consequences

- All text needs quotes.
- Only the first syntax error is shown, in the parser's own words, because our parser stops there.
- A top-level field written below a `[header]` belongs to that header's table.
- Writing `data` in story order interleaves lanes, which the TOML specification allows but discourages. Some linters warn about it.
- YAML files and drafts stopped working, without a converter. `version` stayed `1`, since a YAML file can't be mistaken for a TOML one.
