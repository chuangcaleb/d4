import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import favicon from "../public/favicon.svg?raw";

// Vitest empties CSS imports, even with ?raw.
const variables = readFileSync("src/design-system/variables.css", "utf8");

// A favicon cannot read the page's CSS variables, so it repeats their values.
// If this fails, update public/favicon.svg, then redraw favicon.ico and apple-touch-icon.png.
function token(name: string) {
  const [, light, dark] = variables.match(
    new RegExp(`--d4-color-${name}: light-dark\\((#\\w+), (#\\w+)\\)`),
  )!;
  // Six digits, as the favicon writes them.
  const long = (hex: string) => (hex.length === 4 ? hex.replace(/\w/g, "$&$&") : hex);
  return { light: long(light!), dark: long(dark!) };
}

test("the favicon's colours match the design tokens", () => {
  const page = token("page");
  const ink = token("ink-strong");

  expect(favicon).toContain(
    `<style>.b{fill:${page.light}}.f{fill:${ink.light}}` +
      `@media (prefers-color-scheme:dark){.b{fill:${page.dark}}.f{fill:${ink.dark}}}</style>`,
  );
});
