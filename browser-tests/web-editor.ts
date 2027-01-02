import { expect, type Dialog, type Locator, type Page, type TestInfo } from "@playwright/test";

// How tests reach the web editor's controls, so a redesign changes only this file.

export type View = "Source" | "Side by side" | "Diagram";

export const source = (page: Page) => page.getByRole("textbox", { name: "Timeline source" });

export const headerTitle = (page: Page) => page.getByRole("heading", { level: 1 });

/** The timeline's title in the diagram. */
export const title = (page: Page) => page.getByRole("heading", { level: 2 });

export const lane = (page: Page, name: string) =>
  page.getByRole("heading", { level: 3, name, exact: true });

export const entry = (page: Page, name: string) =>
  page.getByRole("heading", { level: 4, name, exact: true });

export const sourcePane = (page: Page) => page.getByRole("region", { name: "Source", exact: true });

export const diagramPane = (page: Page) =>
  page.getByRole("region", { name: "Diagram", exact: true });

export const credit = (page: Page) => diagramPane(page).getByText("Made with d4.chuangcaleb.com");

export type Zoom = "Fit" | "Actual";

export const zoomButton = (page: Page, current: Zoom) =>
  page.getByRole("button", { name: `Zoom: ${current}`, exact: true });

export const laneHeadings = (page: Page) => page.getByRole("heading", { level: 3 });

/** Playwright gives `<summary>` no role to find it by. */
const summary = (page: Page, details: string, name: string) =>
  page.locator(`${details} > summary`).filter({
    has: page.getByText(name, { exact: true }).filter({ visible: true }),
    visible: true,
  });

export const more = (page: Page, name: string) =>
  summary(page, "details:not([open])", `More: ${name}`);

export const less = (page: Page, name: string) => summary(page, "details[open]", `Less: ${name}`);

export const errorCount = (page: Page) => page.getByRole("button", { name: /^\d+\+? errors?$/ });

export const errorsPane = (page: Page) => page.getByRole("region", { name: "Errors", exact: true });

export const errorRows = (page: Page) => errorsPane(page).getByRole("button");

/** Hidden from screen readers, so it has no role to find it by. */
export const errorMarks = (page: Page) => page.locator(".error-marks span");

export const errorPopover = (page: Page) =>
  page
    .locator("[data-side]")
    .filter({ has: page.locator("p") })
    .last();

export const fixErrors = (page: Page) =>
  page.getByRole("button", { name: "Fix errors.", exact: true });

export const errorNotice = (page: Page) =>
  page.getByRole("paragraph").filter({ has: fixErrors(page) });

export const fileButton = (page: Page) => page.getByRole("button", { name: "File", exact: true });

export const menu = (page: Page) => page.getByRole("menu");

export const menuItem = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });

async function chooseFromFileMenu(page: Page, name: string) {
  await fileButton(page).click();
  await menuItem(page, name).click();
}

export const loadTemplate = (page: Page, name: "Story Circle" | "Save the Cat") =>
  chooseFromFileMenu(page, name);

export const viewSelect = (page: Page) => page.getByRole("combobox", { name: "View", exact: true });

export const viewList = (page: Page) => page.getByRole("listbox");

export const viewOption = (page: Page, view: View) =>
  page.getByRole("option", { name: view, exact: true });

async function chooseFromViewList(page: Page, name: string) {
  await viewSelect(page).click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(viewList(page)).toBeHidden();
}

export const chooseView = (page: Page, view: View) => chooseFromViewList(page, view);

export const chooseExportView = (page: Page, view: "Export" | "Diagram") =>
  chooseFromViewList(page, view);

export async function openFile(page: Page, path: string) {
  const chooser = page.waitForEvent("filechooser");
  await chooseFromFileMenu(page, "Open…");
  await (await chooser).setFiles(path);
}

export function answerNextDialog(page: Page, answer: "accept" | "dismiss", text?: string) {
  return new Promise<Dialog>((resolve) => {
    page.once("dialog", async (dialog) => {
      await (answer === "accept" ? dialog.accept(text) : dialog.dismiss());
      resolve(dialog);
    });
  });
}

export const clickSaveAs = (page: Page) => chooseFromFileMenu(page, "Save as…");

export const clickExpandPreset = (page: Page) => chooseFromFileMenu(page, "Expand preset");

export const startExport = (page: Page) => chooseFromFileMenu(page, "Export diagram…");

export const exportPane = (page: Page) => page.getByRole("region", { name: "Export", exact: true });

export const exportButton = (page: Page) =>
  exportPane(page).getByRole("button", { name: "Export", exact: true });

export const exportOption = (page: Page, label: string) =>
  exportPane(page).getByRole("combobox", { name: label, exact: true });

export async function chooseExportOption(page: Page, label: string, choice: string) {
  await exportOption(page, label).click();
  await page.getByRole("option", { name: choice, exact: true }).click();
  await expect(viewList(page)).toBeHidden();
}

export const closeExport = (page: Page) =>
  page.getByRole("button", { name: "Close export", exact: true });

export const fileNameField = (page: Page) =>
  exportPane(page).getByRole("textbox", { name: "File name", exact: true });

async function pressInSource(page: Page, key: string) {
  // The source editor picks Cmd or Ctrl from the browser's platform, not the host's.
  const isMac = await page.evaluate(() => /Mac|iPhone|iP[ao]d/.test(navigator.platform));
  await source(page).press(`${isMac ? "Meta" : "Control"}+${key}`);
}

export const pressSaveHotkey = (page: Page) => pressInSource(page, "s");

export const pressUndo = (page: Page) => pressInSource(page, "z");

export async function roundedBox(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("the element is not on screen");
  return {
    left: Math.round(box.x),
    top: Math.round(box.y),
    right: Math.round(box.x + box.width),
    bottom: Math.round(box.y + box.height),
  };
}

/** Chromium's own dialog can't be driven, so tests take the download other browsers get. */
export const withoutNativeDialog = (page: Page) =>
  page.addInitScript(() => Reflect.deleteProperty(window, "showSaveFilePicker"));

export async function saveExport(page: Page, testInfo: TestInfo) {
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  const file = await download;
  const path = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return { name: file.suggestedFilename(), path };
}

export const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

export const offeredViews = (page: Page): View[] =>
  isNarrow(page) ? ["Source", "Diagram"] : ["Source", "Side by side", "Diagram"];

/** A narrow screen shows one pane at a time. */
export async function showDiagram(page: Page) {
  if (isNarrow(page)) await chooseView(page, "Diagram");
}

export async function showEditor(page: Page) {
  if (isNarrow(page)) await chooseView(page, "Source");
}

export async function breakSource(page: Page) {
  await source(page).fill('version = 2\nkind = "timeline"\nshape = "nonsense"');
  await expect(errorCount(page)).toHaveText("2 errors");
}

/** "Tight" has no room for its text; "Roomy" has much more than it needs. */
export const CROWDED = `
version = 1
kind = "timeline"
[shape.acts]
type = "interval"
entries.tight = { at = 0 }
entries.roomy = { at = 0.1 }
[data]
acts.tight = "${"A long story in a short act. ".repeat(20)}"
acts.roomy = "${"A long story in a long act. ".repeat(12)}"
`;

export const suggestions = (page: Page) =>
  sourcePane(page).getByRole("listbox", { name: "Suggestions" });

export const suggestion = (page: Page, name: string) =>
  suggestions(page).getByRole("option", { name });

export async function typeAfter(page: Page, start: string, typed: string) {
  await source(page).fill(start);
  await source(page).press("ControlOrMeta+End");
  await page.keyboard.type(typed);
}

export const textFitProblems = (page: Page) =>
  diagramPane(page)
    .getByRole("listitem")
    .evaluateAll((items) => {
      if (items.length === 0) return ["no Entries"];
      return items.flatMap((item) => {
        const problems: string[] = [];
        const texts = [...item.querySelectorAll("p")];
        for (const text of texts) {
          const control = text.parentElement?.querySelector("summary");
          const isCollapsed = text.scrollHeight > text.clientHeight + 1;
          if (isCollapsed && control?.checkVisibility({ visibilityProperty: true }) !== true) {
            problems.push(`collapsed without More: ${text.textContent}`);
          }
        }
        const last = texts.at(-1)?.getBoundingClientRect().bottom ?? 0;
        const isInterval = item.closest("section")?.dataset["type"] === "interval";
        const next = item.nextElementSibling?.querySelector("h4")?.getBoundingClientRect().top;
        if (next !== undefined && last > next + 1) problems.push(`overlaps: ${item.textContent}`);
        if (isInterval && last > item.getBoundingClientRect().bottom + 1) {
          problems.push(`spills over: ${item.textContent}`);
        }
        return problems;
      });
    });

/** Makes the browser fail to draw on canvases taller than this, as it does past its limit. */
export const limitCanvasHeight = (page: Page, limit: number) =>
  page.evaluate((limit) => {
    const { getImageData } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.getImageData = function (...area) {
      return this.canvas.height > limit ? new ImageData(1, 1) : getImageData.apply(this, area);
    };
  }, limit);
