# Changing the favicon

"d4" in Courier Prime Bold, drawn as outlines because an icon cannot load the
site's font. All three files are in `public/`.

| File                   | What it is                                          |
| ---------------------- | --------------------------------------------------- |
| `favicon.svg`          | The original. Light and dark colours. 12% padding.  |
| `favicon.ico`          | 16, 32 and 48px. Dark colours. Safari shows this.   |
| `apple-touch-icon.png` | 180px, square corners. Light colours. 9.5% padding. |

1. Edit `favicon.svg`. Its colours are `--d4-color-page` (background) and
   `--d4-color-ink-strong` (letters) from `src/design-system/styles/variables.css`.
   `src/design-system/styles/favicon.test.ts` fails when they differ.
2. Export the other two from it with any image tool: `favicon.ico` with the dark
   colours, `apple-touch-icon.png` with the light. The test does not check them.
3. Check the result: run `pnpm build`, then `pnpm exec vite preview --port 4817`,
   and in a second terminal `npx realfavicon check 4817`. This uploads a report
   to realfavicongenerator.net.

Browsers cache favicons, so reload without the cache to see a change.

## Why `favicon.ico` is dark

The icon files alone give Safari one icon for both themes, so it is the dark one:

- It picks `favicon.ico` over `favicon.svg`.
- It reads `prefers-color-scheme` inside an SVG favicon as light, even in dark
  mode ([WebKit bug 309949](https://bugs.webkit.org/show_bug.cgi?id=309949)).
  Making the SVG dark by default does not help.
- It ignores `media` on `<link rel="icon">` and takes the first `.ico` listed.

Both seen in Safari 26.6.2. Chrome uses the SVG and follows the theme. A script
that swapped an SVG icon took effect in Safari only after a reload.

Safari also draws a border around the dark icon in its tab. It is not in the
file; it is likely Safari adding contrast.
