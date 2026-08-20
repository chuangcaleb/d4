# yaml-language-server resolves TypeBox's bare $id/$ref form

Tested directly in VS Code (`redhat.vscode-yaml`) with two hand-built schemas
mirroring TypeBox's `T.Module` (inline) and `T.Cyclic` (bare `$id: "Node"` /
`$ref: "Node"`) output: completions, hovers, and `additionalProperties`
diagnostics were identical between the inlined and `$ref`-heavy schemas. The
previously-unverified editor risk behind DR-031's inlining choice does not exist — `$ref`/`$defs` is a
safe choice for d4's published schema, purely a file-size/readability trade now,
not a risk trade. Future sessions on this topic should treat "does the editor
resolve $ref" as settled, not open.
