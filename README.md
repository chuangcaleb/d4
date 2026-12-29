# d4 — data-driven drama diagrams

Standard plaintext syntax and web app for authoring and rendering narrative structure diagrams. Two kinds in v1: **Map** and **Timeline**. Each diagram is one portable document carrying its structure, presentation, and content together.

> **Status:** pre-implementation. Specs in [`docs/specs/`](docs/specs) are complete; code is not written yet.

This is an example document, and more-or-less the expected final version.

```yaml
$schema: ./d4.timeline.schema.json
version: 1
kind: timeline
meta:
  title: 'Star Wars: A New Hope'
# preset: no-frame-example # (optional)
shape:
  intervalSets:
    - harmon-story-circle:
        label: 'Story Circle segments'
        intervals:
          you: { at: 0, label: You } # (optional label)
          need: { at: 0.125 }
          go: { at: 0.25 }
          search: { at: 0.375 }
          find: { at: 0.5 }
          take: { at: 0.625 }
          return: { at: 0.75 }
          change: { at: 0.875 }
  points:
    - harmon-story-circle:
      hook: { at: 0.01, label: Hook, icon: 'lucide:hook' }
      midpoint: { at: 0.5 }
      lpp: { at: { after: "take"} }
      climax: { at: { center: change } }
      resol: { at: { after: change } }
data:
  you: 'Luke stuck farming on Tatooine, yearning for adventure'
  hook: 'Darth Vader captures Princess Leia; droids escape with plans'
  need: 'Obi-Wan and Leia needs to deliver Death Star plans'
  go: 'With uncle & aunt murdered, Luke leaves home'
  search: 'Luke's training, and Destroyer assault on the Falcon'
  midpoint: 'Heroes run towards and into Death Star for princess'
  find: 'Rescuing Leia and avoiding danger'
  lpp: "Vader kills Obi-Wan, Falcon narrowly escapes"
  return: 'Rebels formulate plan at rebel base on Yavin IV'
  change: 'Luke must become a brave Jedi'
  climax: 'Luke "uses The Force" to destroy the Death Star'
  resol: 'Luke awarded medals for his hero's journey'
```

## Problem

**Drama diagrams** are great at identifying patterns of effective narratives. We can chart how all the important characters relate to each other, or why certain plot beats felt off because they just occurred too late. And it's much quicker and intuitive to glance at a visual diagram, versus reading long blocks of prose.

Such diagrams are trivial to express hand-drawn on physical paper. But in this digital age, we author on laptops instead of typewriters. We share clipboard snippets rather than sticky notes.

Digital diagramming/whiteboard tools exist, and serve their purpose well. However, they are not portable — once they get exported to image, and the original project file is deleted, they are stuck and uneditable. Their storage formats are also not easy to read.

Also, there are so many different narrative frameworks that a diagram must freely represent. Harmon's _Story Circle_ divides cleanly eight even segments. Snyder's _Save the Cat_ has three irregularly-sized Acts, and THEN fifteen sporadic beats within those acts.

## Solution

### JSON Schema

At its core, `d4` is a JSON object schema. JSON is structured text data, which means you can write into a normal text file, and then everyday text editors (like Notepad++ or VS Code) will give you automatic structure **parsing** and shape **validation**.

Writing in plaintext means no weird/proprietary format, fully portable, and stupid simple to learn (inspired by [Fountain](https://fountain.io)!).

`d4` accommodates for a variety of narrative frameworks. The `frame` segment lets you define your diagram/framework's structure/slots. The `data` segment is your story's actual information. You have infinite personal customisability.

But instead of defining the `frame` every time, you will get `presets` — pre-defined `frame` configurations for popular frameworks, so all you need to do is fill in the blanks in `data`.

### Diagram Engine

A diagram engine takes your text content, and exports your diagram as HTML or image.

<!-- TODO: presentation/layout options, themes, colors, etc. -->
<!-- TODO: consuming: plaintext, web app, Obsidian plugin renderer -->

### Web Interface

The web app offers a user-friendly interface to author and preview your diagrams. Use any browser — even on your phone — and fill in your analysis while walking out of the cinema.

## Docs

- [`CONTEXT.md`](CONTEXT.md) — naming authority, single source of truth for domain terms
- [`docs/specs/`](docs/specs) — normative specs (mid-revision against DR-038…DR-047,
  may lag the ADRs)
- [`docs/adr/`](docs/adr) — append-only architectural decision records (`DR-NNN` →
  `docs/adr/NNNN-*.md`)

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for stack, setup, scripts, and issue/PR flow.

## License

[MIT](LICENSE)
