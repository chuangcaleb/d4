import type { Page } from "@playwright/test";

// How tests reach the web editor's controls, so a redesign changes only this file.

export type View = "Editor" | "Side by side" | "Diagram";

export const source = (page: Page) => page.getByRole("textbox", { name: "Timeline YAML" });

export const title = (page: Page) => page.getByRole("heading", { level: 1 });

/** An entry's heading in the diagram. */
export const entry = (page: Page, name: string) =>
  page.getByRole("heading", { level: 3, name, exact: true });

export const error = (page: Page) => page.getByRole("alert");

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

export const chooseView = (page: Page, view: View) =>
  page.getByRole("radio", { name: view, exact: true }).check();

export async function openFile(page: Page, path: string) {
  const chooser = page.waitForEvent("filechooser");
  await chooseFromFileMenu(page, "Open…");
  await (await chooser).setFiles(path);
}

export const clickSaveAs = (page: Page) => chooseFromFileMenu(page, "Save as…");

export async function pressSaveHotkey(page: Page) {
  // The source editor picks Cmd or Ctrl from the browser's platform, not the host's.
  const isMac = await page.evaluate(() => /Mac|iPhone|iP[ao]d/.test(navigator.platform));
  await source(page).press(isMac ? "Meta+s" : "Control+s");
}

export const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 768;

/** A narrow screen shows one pane at a time. */
export async function showDiagram(page: Page) {
  if (isNarrow(page)) await chooseView(page, "Diagram");
}

export async function showEditor(page: Page) {
  if (isNarrow(page)) await chooseView(page, "Editor");
}
