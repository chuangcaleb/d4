# d4 — data-driven drama diagrams

Plaintext format and web editor for narrative structure diagrams.

> **Status:** minimum viable product (MVP). See the [roadmap](ROADMAP.md) for what comes next.

## Problem

**Drama diagrams** are great at identifying patterns of effective narratives. We can chart how all the important characters relate to each other, or why certain plot beats felt off because they just occurred too late. And it's much quicker and intuitive to glance at a visual diagram, versus reading long blocks of prose.

Such diagrams are trivial to express hand-drawn on physical paper. But in this digital age, we author on laptops instead of typewriters. We share clipboard snippets rather than sticky notes.

Digital diagramming/whiteboard tools exist, and serve their purpose well. However, they are not portable — once they get exported to image, and the original project file is deleted, they are stuck and uneditable. Their storage formats are also not easy to read.

Also, there are so many different narrative frameworks that a diagram must freely represent. Harmon's _Story Circle_ divides cleanly eight even segments. Snyder's _Save the Cat_ has three irregularly-sized Acts, and THEN fifteen sporadic beats within those acts.

## Solution

> Provisional vision, not finalised.

### Structured Data

At its core, `d4` is a structured object schema format. Structured text data means you can write into a normal text file, and then everyday text editors (like Notepad++ or VS Code) will give you automatic structure **parsing** and shape **validation**.

Writing in plaintext means no weird/proprietary format, it's fully portable, and it's stupid simple to learn (inspired by [Fountain](https://fountain.io)!).

`d4` can accommodate a variety of narrative frameworks. The `shape` segment lets you define your diagram's lanes and entries. The `data` segment is your story's actual information. You have infinite personal customisability.

[WIP] But instead of defining the `shape` every time, you will get `presets` — pre-defined `shape` configurations for popular frameworks, so all you need to do is fill in the blanks in `data`.

We use [TOML](https://toml.io) as the base language grammar. It's easy to author: dots name an entry, as in `acts.setup`, and indentation never matters.

See [Timeline format](docs/format.md) for the schema format, so far.

### Diagram Engine

A diagram engine takes your text content, and exports your diagram as HTML or image.

<!-- TODO: presentation/layout options, themes, colors, etc. -->
<!-- TODO: consuming: plaintext, web editor, Obsidian plugin renderer -->

### Web Editor

The web editor offers a user-friendly interface to author and preview your diagrams. Use any browser — even on your phone — and fill in your analysis while walking out of the cinema.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development and deployment.

## License

[MIT](LICENSE), except the font.

The web editor's font, [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime), is copyright 2015 The Courier Prime Project Authors and licensed under the [SIL Open Font License 1.1](public/fonts/courier-prime/OFL.txt), not MIT.
