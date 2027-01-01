# Design

The web editor looks like a shooting script: typewriter type on flat sheets of
paper. Source is a plain sheet, the diagram is a blue sheet, and popups are plain
sheets laid on top. The About Page uses the same sheets. Plain paper is white in
light mode and dark slate in dark mode. When
nothing below decides, choose what fits that picture and gives the source and
diagram the most space.

To see the components, run `pnpm dev` and open `/gallery.html`.

## Rules

Breaking one blocks merge. Changing one needs the maintainer's agreement first.

- Accessibility: meet WCAG 2.2 AA.
- Each colour has one job:
  - Diagram surface: only the diagram.
  - Paper: Source, the Export pane, popups and the About Page's text.
  - Page: the header, Errors pane, boxes about errors, the space around an
    Export's preview, and inline code in the About Page's text. Hatching marks
    the space around a preview, and nothing else.
  - Red: only errors.
- Take design values from the variables in `src/design-system/variables.css`,
  in inline styles too. If none fits, add one there, or in the page's own
  `variables.css` if only that page needs it.
- Every control has words. An icon may join them, never replace them.
- In the web editor, panes scroll and the page stays still. The About Page
  scrolls as a normal page.
- Hover styles apply only where the device can hover, because touch screens
  keep them after a tap.
- Motion is only for popups opening and closing: brief, and off with reduced
  motion.

Banned, as clichés:

- cream with serif and terracotta
- near-black with one neon accent
- gradients, glass blur and glow
- rounded corners with a soft shadow
- all-caps mini labels
- emoji or sparkle icons

## Guidelines

The default. Deviate when a screen needs it, and say why in the PR.

- Extend before adding. Put a new control in an existing menu before the
  header. Reuse a component; if none fits, change one; add one only when a real
  screen needs it.
- Responsive: CSS first. Use code only for what CSS can't do.
- Courier Prime is the display font: the diagram, headings and controls. Source,
  errors about it and inline code use the source font. The source editor's own controls, such
  as find and replace, use the system font.
- Links and actions within text or a diagram are blue and underlined. Controls in
  the header, popups and lists are ink.
- Square corners. Soft shadow only on what floats above other content.
- Labels: sentence case, `GLOSSARY.md` terms, and "…" when the action needs
  more input.
