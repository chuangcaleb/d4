# Changing the favicon

"d4" in Courier Prime Bold, drawn as outlines because an icon cannot load the
site's font. All three files are in `public/`.

| File                   | What it is                                          |
| ---------------------- | --------------------------------------------------- |
| `favicon.svg`          | The original. Light and dark colours. 12% padding.  |
| `favicon.ico`          | 16, 32 and 48px. Light colours.                     |
| `apple-touch-icon.png` | 180px, square corners. Light colours. 9.5% padding. |

1. Edit `favicon.svg`. Its colours are `--d4-color-page` (background) and
   `--d4-color-ink-strong` (letters) from `src/design-system/variables.css`.
   `src/favicon.test.ts` fails when they differ.
2. Export the other two from it with any image tool. The test does not check them.
3. Check the result: run `pnpm build`, then `pnpm exec vite preview --port 4817`,
   and in a second terminal `npx realfavicon check 4817`. This uploads a report
   to realfavicongenerator.net.

Browsers cache favicons, so reload without the cache to see a change.
