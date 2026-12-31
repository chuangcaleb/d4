import { fileURLToPath } from "node:url";
import { expect, test, type Locator } from "@playwright/test";
import {
  breakSource,
  chooseView,
  entry,
  error,
  goToEditor,
  headerTitle,
  isNarrow,
  offeredViews,
  openFile,
  roundedBox,
  source,
  title,
  viewSelect,
  warning,
} from "./web-editor";

const FULL_ERROR = "line 1, column 1: version: must be 1\nline 3, column 1: shape: must be object";
const brokenFile = fileURLToPath(new URL("./fixtures/broken.yaml", import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the full error shows with the source, and only a warning without it", async ({ page }) => {
  await breakSource(page);

  for (const view of offeredViews(page)) {
    await chooseView(page, view);
    if (view === "Diagram") {
      await expect(warning(page)).toBeVisible();
      await expect(error(page)).toBeHidden();
    } else {
      await expect(error(page)).toHaveText(FULL_ERROR, { useInnerText: true });
      await expect(warning(page)).toHaveCount(0);
    }
  }
});

test("source and its errors share a font, and the diagram has the display font", async ({
  page,
}) => {
  await breakSource(page);
  const font = (locator: Locator) =>
    locator.evaluate((element) => getComputedStyle(element).fontFamily);
  const sourceFont = await font(source(page));

  expect(sourceFont).toMatch(/^ui-monospace/);
  expect(await font(error(page))).toBe(sourceFont);
  await chooseView(page, "Diagram");
  expect(await font(warning(page))).toBe(sourceFont);
  expect(await font(entry(page, "Hook"))).toMatch(/^"?Courier Prime/);
});

test("the warning leads to Source, with focus on the full error", async ({ page }) => {
  await breakSource(page);
  await chooseView(page, "Diagram");

  await goToEditor(page).click();

  await expect(viewSelect(page)).toHaveText(/Source/);
  await expect(error(page)).toBeFocused();
});

test("opening a broken file warns in the Diagram view, without the earlier story", async ({
  page,
}) => {
  await openFile(page, brokenFile);
  await expect(error(page)).toBeVisible();
  await chooseView(page, "Diagram");

  await expect(warning(page)).toBeVisible();
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  await expect(title(page)).toHaveCount(0);

  await page.reload();
  await chooseView(page, "Diagram");
  await expect(warning(page)).toBeVisible();
  await expect(title(page)).toHaveCount(0);
});

test("the warning stays in place while the diagram scrolls", async ({ page }) => {
  await breakSource(page);
  await chooseView(page, "Diagram");
  const before = await roundedBox(warning(page));

  await title(page).hover();
  await page.mouse.wheel(isNarrow(page) ? 200 : 0, 400);
  await expect(title(page)).not.toBeInViewport();

  expect(await roundedBox(warning(page))).toEqual(before);
});
