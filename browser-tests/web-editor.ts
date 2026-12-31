import { expect, type Locator, type Page } from "@playwright/test";

// How tests reach the web editor's controls, so a redesign changes only this file.

export type View = "Source" | "Side by side" | "Diagram";

export const source = (page: Page) => page.getByRole("textbox", { name: "Timeline YAML" });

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

export const laneHeadings = (page: Page) => page.getByRole("heading", { level: 3 });

export const more = (page: Page, name: string) =>
  page.getByRole("button", { name: `More: ${name}`, exact: true });

export const less = (page: Page, name: string) =>
  page.getByRole("button", { name: `Less: ${name}`, exact: true });

/** The full message, shown with the source. */
export const error = (page: Page) => sourcePane(page).getByRole("alert");

/** The short warning, shown where the source is not. */
export const warning = (page: Page) =>
  page.getByRole("alert").filter({ hasText: "The source has an error." });

export const goToEditor = (page: Page) =>
  warning(page).getByRole("button", { name: "Go to Source" });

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

export async function chooseView(page: Page, view: View) {
  await viewSelect(page).click();
  await viewOption(page, view).click();
  await expect(viewList(page)).toBeHidden();
}

export async function openFile(page: Page, path: string) {
  const chooser = page.waitForEvent("filechooser");
  await chooseFromFileMenu(page, "Open…");
  await (await chooser).setFiles(path);
}

export const clickSaveAs = (page: Page) => chooseFromFileMenu(page, "Save as…");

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

/** Gives the source two errors. */
export async function breakSource(page: Page) {
  await source(page).fill("version: 2\nkind: timeline\nshape: nonsense");
  await expect(error(page)).toBeVisible();
}

/** "Tight" has no room for its text; "Roomy" has much more than it needs. */
export const CROWDED = `
version: 1
kind: timeline
shape:
  acts:
    type: interval
    entries:
      tight: { at: 0 }
      roomy: { at: 0.1 }
data:
  acts.tight: ${"A long story in a short act. ".repeat(20)}
  acts.roomy: ${"A long story in a long act. ".repeat(12)}
`;
