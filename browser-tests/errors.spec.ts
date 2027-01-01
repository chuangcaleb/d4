import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import {
  breakSource,
  chooseView,
  diagramPane,
  errorCount,
  errorMarks,
  errorNotice,
  errorPopover,
  errorRows,
  errorsPane,
  fixErrors,
  headerTitle,
  isNarrow,
  offeredViews,
  openFile,
  roundedBox,
  showDiagram,
  source,
  title,
  viewSelect,
} from "./web-editor";

const brokenFile = fileURLToPath(new URL("./fixtures/broken.toml", import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("errors are underlined, counted and announced, until they are fixed", async ({ page }) => {
  const valid = await source(page).inputValue();
  await expect(page.getByRole("status")).toHaveText("No errors");

  await breakSource(page);
  await expect(errorMarks(page)).toHaveText(["version", "shape"]);
  await expect(page.getByRole("status")).toHaveText("2 errors");

  await errorCount(page).click();
  await expect(errorRows(page)).toHaveText([
    "Line 1 · version: must be 1",
    "Line 3 · shape: must be object",
  ]);
  await errorCount(page).click();

  await source(page).fill(valid);
  await expect(errorCount(page)).toBeHidden();
  await expect(errorMarks(page)).toHaveCount(0);
});

test("the count stops at 9+", async ({ page }) => {
  const valid = await source(page).inputValue();
  const unknownFields = (count: number) =>
    Array.from({ length: count }, (_, index) => `unknown${index} = 1\n`).join("");

  await source(page).fill(unknownFields(9) + valid);
  await expect(errorCount(page)).toHaveText("9 errors");
  await source(page).fill(unknownFields(10) + valid);
  await expect(errorCount(page)).toHaveText("9+ errors");
});

test("underlines stay on their text while the author types above them", async ({ page }) => {
  await breakSource(page);
  await source(page).press("ControlOrMeta+Home");
  await source(page).evaluate((element: HTMLTextAreaElement) => element.setSelectionRange(0, 0));
  await page.keyboard.type("# a");
  await page.keyboard.press("Enter");
  await expect(errorMarks(page)).toHaveText(["version", "shape"]);
  const mark = await roundedBox(errorMarks(page).last());
  const line = await roundedBox(page.locator(".pce-line").nth(3));
  expect(Math.abs((mark.top + mark.bottom - line.top - line.bottom) / 2)).toBeLessThanOrEqual(2);
});

test("the Errors pane opens from every view, and closes back to it", async ({ page }) => {
  await breakSource(page);
  for (const view of offeredViews(page)) {
    await chooseView(page, view);
    await errorCount(page).click();
    await expect(errorsPane(page)).toBeVisible();
    await expect(source(page)).toBeVisible({ visible: !isNarrow(page) });
    await expect(title(page)).toBeHidden();

    await errorCount(page).click();
    await expect(errorsPane(page)).toBeHidden();
    await expect(viewSelect(page)).toHaveText(new RegExp(view));

    await errorCount(page).click();
    await chooseView(page, view);
    await expect(errorsPane(page)).toBeHidden();
  }
});

test("clicking an error goes to its location in the source", async ({ page }) => {
  await breakSource(page);
  await chooseView(page, "Diagram");
  await fixErrors(page).click();
  await expect(errorsPane(page)).toBeFocused();

  await errorRows(page).last().click();

  await expect(source(page)).toBeFocused();
  const cursor = await source(page).evaluate((element: HTMLTextAreaElement) =>
    element.value.slice(element.selectionStart),
  );
  expect(cursor).toBe('shape = "nonsense"');
  await expect(errorsPane(page)).toBeVisible({ visible: !isNarrow(page) });
  await expect(viewSelect(page)).toHaveText(isNarrow(page) ? /Source/ : /Side by side/);
});

test("clicking an error far along a line scrolls to it", async ({ page }) => {
  const valid = await source(page).inputValue();
  const at = `{ ${" ".repeat(300)}extra = 1, at = 0 }`;
  await source(page).fill(valid.replace("you = { at = 0 }", `you = ${at}`));
  await errorCount(page).click();
  await errorRows(page).click();
  await expect(errorMarks(page)).toBeInViewport();
});

test("line numbers are red as soon as a broken draft loads", async ({ page }) => {
  await breakSource(page);
  await page.clock.install();
  await page.reload();
  await expect(errorMarks(page)).toHaveCount(2);
  await expect(page.locator(".pce-line[data-error]")).toHaveCount(2);
});

test("clicking an error far down scrolls to it", async ({ page }) => {
  const valid = await source(page).inputValue();
  await source(page).fill(`${valid}${"#\n".repeat(200)}extra = 1\n${"#\n".repeat(50)}`);
  await errorCount(page).click();
  await errorRows(page).click();
  await expect(errorMarks(page)).toBeInViewport();
});

test("fixing the last error closes the pane, and a new one doesn't reopen it", async ({ page }) => {
  test.skip(isNarrow(page), "a narrow screen shows Errors without the source");
  const valid = await source(page).inputValue();
  await breakSource(page);
  await errorCount(page).click();

  await source(page).fill(valid);
  await expect(errorsPane(page)).toBeHidden();
  await expect(title(page)).toBeVisible();
  await breakSource(page);
  await expect(errorsPane(page)).toBeHidden();
});

test("pointing at an underline shows its error until the pointer leaves", async ({ page }) => {
  test.skip(isNarrow(page), "Phones have no pointer to hover with: authors use the Errors pane.");
  await breakSource(page);
  const mark = await roundedBox(errorMarks(page).first());
  await page.mouse.move(mark.left + 4, mark.top + 4);
  await expect(errorPopover(page)).toHaveText("version: must be 1");

  const popover = await roundedBox(errorPopover(page));
  await page.mouse.move(popover.left + 10, popover.bottom - 5, { steps: 4 });
  await page.waitForTimeout(400);
  await expect(errorPopover(page)).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(errorPopover(page)).toHaveCount(0);

  await page.mouse.move(mark.left + 150, mark.top + 300);
  await page.mouse.move(mark.left + 4, mark.top + 4);
  await expect(errorPopover(page)).toBeVisible();
  await page.mouse.move(mark.left + 150, mark.top + 300, { steps: 4 });
  await expect(errorPopover(page)).toHaveCount(0);
});

test("the notice leaves the last valid diagram where it was", async ({ page }) => {
  await showDiagram(page);
  const scrollToEnd = () =>
    diagramPane(page).evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await scrollToEnd();
  const before = await roundedBox(title(page));
  if (isNarrow(page)) await chooseView(page, "Source");
  await breakSource(page);
  await showDiagram(page);
  await scrollToEnd();

  await expect(errorNotice(page)).toHaveText("Showing last valid rendered diagram. Fix errors.");
  expect(await roundedBox(title(page))).toEqual(before);
});

test("a broken file opens without the previous timeline", async ({ page }) => {
  await openFile(page, brokenFile);
  await showDiagram(page);

  await expect(errorNotice(page)).toHaveText("No last diagram to render. Fix errors.");
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  await expect(title(page)).toHaveCount(0);

  await page.reload();
  await showDiagram(page);
  await expect(errorNotice(page)).toHaveText("No last diagram to render. Fix errors.");
});
