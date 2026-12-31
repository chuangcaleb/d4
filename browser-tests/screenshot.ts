import { mkdirSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

const USAGE = "Usage: pnpm screenshot <url> [--width 360,1280] [--source file.yaml]";
const FOLDER = "test-results/screenshots";

const { positionals, values } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    width: { type: "string", default: "360,1280" },
    source: { type: "string" },
  },
});
const [url] = positionals;
const widths = values.width.split(",").map(Number);
if (!url || !widths.every((width) => width > 0)) {
  console.error(USAGE);
  process.exit(1);
}
const source = values.source === undefined ? null : readFileSync(values.source, "utf8");

mkdirSync(FOLDER, { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of widths) {
    for (const colorScheme of ["light", "dark"] as const) {
      const page = await browser.newPage({ viewport: { width, height: 740 }, colorScheme });
      await page.addInitScript((draft) => {
        localStorage.setItem("d4.visited", "yes");
        if (draft !== null) localStorage.setItem("d4.source", draft);
      }, source);
      await page.goto(url, { waitUntil: "networkidle" });
      const path = `${FOLDER}/${width}-${colorScheme}.png`;
      await page.screenshot({ path });
      await page.close();
      console.log(path);
    }
  }
} finally {
  await browser.close();
}
