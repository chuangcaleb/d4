import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import {
  chooseExportOption,
  chooseExportView,
  CROWDED,
  diagramPane,
  entry,
  exportButton,
  exportOption,
  exportPane,
  headerTitle,
  isNarrow,
  less,
  limitCanvasHeight,
  more,
  source,
  startExport,
  viewList,
} from "./web-editor";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "showSaveFilePicker"));
  await page.goto("/");
});

async function saveHtml(page: Page, testInfo: TestInfo) {
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  const file = await download;
  const path = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return { name: file.suggestedFilename(), path, html: await readFile(path, "utf8") };
}

async function exportHtml(page: Page, testInfo: TestInfo) {
  await startExport(page);
  await chooseExportOption(page, "Format", "HTML");
  return saveHtml(page, testInfo);
}

/** The saved file, as a reader opens it. */
async function openSaved(browser: Browser, path: string, { javaScriptEnabled = false } = {}) {
  const reader = await browser.newPage({ javaScriptEnabled });
  const requests: string[] = [];
  reader.on("request", (request) => requests.push(request.url()));
  await reader.goto(pathToFileURL(path).href);
  return { reader, requests };
}

const selectedText = async (page: Page, text: string) => {
  await page.getByText(text).filter({ visible: true }).first().click({ clickCount: 3 });
  return page.evaluate(() => getSelection()?.toString().trim());
};

test("the saved page shows the Diagram without scripts, and More opens cut text", async ({
  page,
  browser,
}, testInfo) => {
  await source(page).fill(CROWDED);
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  const { name, path, html } = await exportHtml(page, testInfo);
  expect(name).toBe("timeline.html");
  expect(html).not.toContain("<script");

  const { reader, requests } = await openSaved(browser, path);
  await expect(entry(reader, "Tight")).toBeVisible();
  expect(await selectedText(reader, "A long story in a long act")).toContain("A long story");

  await more(reader, "Tight").click();
  await expect(less(reader, "Tight")).toBeVisible();
  await less(reader, "Tight").click();
  await expect(more(reader, "Tight")).toBeVisible();

  // Polled, as Firefox runs no promise callbacks where scripts are off.
  const hasOwnFont = () =>
    reader.evaluate(() =>
      [...document.fonts].some(
        (font) => font.family.includes("Courier Prime") && font.status === "loaded",
      ),
    );
  await expect.poll(hasOwnFont).toBe(true);
  // Firefox doesn't report the file itself.
  const own = pathToFileURL(path).href;
  expect(requests.filter((url) => url !== own && !url.startsWith("data:"))).toEqual([]);
  await reader.close();
});

const SHEET = { light: "rgb(207, 226, 240)", dark: "rgb(38, 62, 80)" };

/** The page around the sheet, and the sheet. */
const backgrounds = (page: Page) =>
  page.evaluate(() =>
    ["html", "[data-sheet]"].map((selector) => {
      const element = document.querySelector(selector);
      return element && getComputedStyle(element).backgroundColor;
    }),
  );

test("a Dynamic page follows the reader's light or dark setting", async ({
  page,
  browser,
}, testInfo) => {
  await startExport(page);
  await chooseExportOption(page, "Format", "HTML");
  const explanation = exportPane(page).getByText("Follows each reader's light or dark setting.");
  await expect(explanation).toHaveCount(0);
  await chooseExportOption(page, "Colours", "Dynamic");
  await expect(explanation).toBeVisible();

  const { reader } = await openSaved(browser, (await saveHtml(page, testInfo)).path);
  for (const colorScheme of ["light", "dark"] as const) {
    await reader.emulateMedia({ colorScheme });
    expect(await backgrounds(reader)).toEqual([SHEET[colorScheme], SHEET[colorScheme]]);
  }
  await reader.close();
});

for (const [chosen, theme] of [
  ["Light", "dark"],
  ["Dark", "light"],
] as const) {
  test(`a ${chosen} page stays ${chosen} for a ${theme} reader`, async ({
    page,
    browser,
  }, testInfo) => {
    await startExport(page);
    await chooseExportOption(page, "Format", "HTML");
    await chooseExportOption(page, "Colours", chosen);
    const { reader } = await openSaved(browser, (await saveHtml(page, testInfo)).path);
    await reader.emulateMedia({ colorScheme: theme });
    const sheet = SHEET[chosen === "Light" ? "light" : "dark"];
    expect(await backgrounds(reader)).toEqual([sheet, sheet]);
    await reader.close();
  });
}

test("Dynamic is for HTML only, and a picture goes back to the browser's colours", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await startExport(page);
  const expectColours = async (...names: string[]) => {
    await exportOption(page, "Colours").click();
    await expect(page.getByRole("option")).toHaveText(names.map((name) => new RegExp(name)));
    await page.keyboard.press("Escape");
    await expect(viewList(page)).toBeHidden();
  };
  await expectColours("Light", "Dark");

  await chooseExportOption(page, "Format", "HTML");
  await expect(exportOption(page, "Size")).toHaveCount(0);
  await expectColours("Light", "Dark", "Dynamic");
  await chooseExportOption(page, "Colours", "Dynamic");

  await chooseExportOption(page, "Format", "PNG");
  await expect(exportOption(page, "Colours")).toHaveText(/Dark/);
  await expect(exportPane(page).getByText(/reader's/)).toHaveCount(0);
});

test("only an HTML preview has More, and its note says readers can use it", async ({ page }) => {
  await source(page).fill(CROWDED);
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  await startExport(page);
  const note = exportPane(page).getByText(/collapsed/);
  await expect(note).toHaveText("1 entry is collapsed. Choose Expanded to show all text.");
  await chooseExportOption(page, "Format", "HTML");
  await expect(note).toHaveText('1 entry is collapsed. Readers can open it with "More".');

  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  await expect(more(page, "Tight")).toBeVisible();
  if (isNarrow(page)) await chooseExportView(page, "Export");
  await chooseExportOption(page, "Format", "PNG");
  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  await expect(diagramPane(page).locator("[data-sheet]")).toBeVisible();
  await expect(more(page, "Tight")).toHaveCount(0);
});

test("an Entry opened in the preview is closed in the saved page", async ({
  page,
  browser,
}, testInfo) => {
  await source(page).fill(CROWDED);
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  await startExport(page);
  await chooseExportOption(page, "Format", "HTML");
  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  await more(page, "Tight").click();
  await expect(less(page, "Tight")).toBeVisible();
  if (isNarrow(page)) await chooseExportView(page, "Export");

  const { reader } = await openSaved(browser, (await saveHtml(page, testInfo)).path);
  await expect(entry(reader, "Tight")).toBeVisible();
  await expect(more(reader, "Tight")).toBeVisible();
  await reader.close();
});

test("HTML is saved even when the browser can't draw the picture", async ({ page }, testInfo) => {
  await limitCanvasHeight(page, 100);
  await startExport(page);
  await expect(exportButton(page)).toBeDisabled();
  await chooseExportOption(page, "Format", "HTML");
  expect((await saveHtml(page, testInfo)).html).toContain("Made with d4.chuangcaleb.com");
});
