import { expect, test, type Page } from "@playwright/test";
import {
  breakSource,
  chooseView,
  credit,
  CROWDED,
  diagramPane,
  entry,
  errorNotice,
  isNarrow,
  loadTemplate,
  roundedBox,
  showDiagram,
  showEditor,
  source,
  textFitProblems,
  title,
  zoomButton,
} from "./web-editor";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

const hiddenByScrolling = (page: Page) =>
  diagramPane(page).evaluate((element) => [
    element.scrollWidth - element.clientWidth,
    element.scrollHeight - element.clientHeight,
  ]);

async function expectWholeDiagram(page: Page) {
  await expect.poll(() => hiddenByScrolling(page)).toEqual([0, 0]);
  await expect(title(page)).toBeInViewport({ ratio: 0.99 });
  await expect(credit(page)).toBeInViewport({ ratio: 0.99 });
}

async function diagramSize(page: Page) {
  const { left, top, right } = await roundedBox(title(page));
  const { bottom } = await roundedBox(credit(page));
  return { width: right - left, height: bottom - top };
}

test("the keyboard switches between Actual size and the whole Diagram in proportion", async ({
  page,
}) => {
  await loadTemplate(page, "Save the Cat");
  await showDiagram(page);
  const actual = await diagramSize(page);
  expect((await hiddenByScrolling(page))[1]).toBeGreaterThan(500);

  await zoomButton(page, "Actual").press("Enter");
  await expect(zoomButton(page, "Fit")).toBeFocused();
  await expectWholeDiagram(page);
  const fit = await diagramSize(page);
  expect(fit.height).toBeLessThan(actual.height);
  expect(Math.abs(fit.width - (actual.width * fit.height) / actual.height)).toBeLessThan(2);

  await zoomButton(page, "Fit").press("Enter");
  await expect(zoomButton(page, "Actual")).toBeFocused();
  expect(await diagramSize(page)).toEqual(actual);
});

test("Fit never enlarges a Diagram that already fits", async ({ page }) => {
  await source(page).fill(`
version = 1
kind = "timeline"
meta.title = "Short"
[shape.acts]
type = "interval"
entries.one = { at = 0 }
`);
  await showDiagram(page);
  await expect(title(page)).toHaveText("Short");
  const actual = await diagramSize(page);

  await zoomButton(page, "Actual").click();
  await expect(zoomButton(page, "Fit")).toBeVisible();
  expect(await diagramSize(page)).toEqual(actual);
});

test("Fit follows the pane's size", async ({ page }) => {
  await chooseView(page, "Diagram");
  await zoomButton(page, "Actual").click();
  for (const size of [
    { width: 1280, height: 400 },
    { width: 360, height: 740 },
    { width: 900, height: 1400 },
  ]) {
    await page.setViewportSize(size);
    await expectWholeDiagram(page);
    const pane = await roundedBox(diagramPane(page));
    const { right } = await roundedBox(title(page));
    const { bottom } = await roundedBox(credit(page));
    const padding = 24;
    const spare = [pane.right - padding - right, pane.bottom - bottom];
    expect(Math.min(...spare.map(Math.abs)), JSON.stringify(size)).toBeLessThanOrEqual(1);
  }
});

test("Fit follows the Source, and its text still fits its Entries", async ({ page }) => {
  // A short pane makes Fit small, where measuring scaled text would be off by whole lines.
  await page.setViewportSize({ width: isNarrow(page) ? 360 : 1280, height: 400 });
  await showDiagram(page);
  await zoomButton(page, "Actual").click();
  await showEditor(page);
  await source(page).fill(`meta.title = "Crowded"\n${CROWDED}`);
  await showDiagram(page);
  await expect(title(page)).toHaveText("Crowded");
  await expect(entry(page, "Tight")).toBeVisible();
  await expectWholeDiagram(page);
  expect(await textFitProblems(page)).toEqual([]);
});

test("the zoom button and error notice never cover each other or the last Entries", async ({
  page,
}) => {
  if (!isNarrow(page)) await page.setViewportSize({ width: 768, height: 740 });
  await showDiagram(page);
  const before = await roundedBox(zoomButton(page, "Actual"));
  await showEditor(page);
  await breakSource(page);
  await showDiagram(page);

  const notice = await roundedBox(errorNotice(page));
  const button = await roundedBox(zoomButton(page, "Actual"));
  expect(button).toEqual(before);
  expect(notice.bottom <= button.top || notice.right <= button.left).toBe(true);

  await diagramPane(page).evaluate((element) => element.scrollTo(0, element.scrollHeight));
  const entriesEnd = (await roundedBox(credit(page))).top;
  expect(entriesEnd).toBeLessThanOrEqual(Math.min(notice.top, button.top));

  await zoomButton(page, "Actual").click();
  await expectWholeDiagram(page);
  const noticeAtFit = await roundedBox(errorNotice(page));
  expect((await roundedBox(credit(page))).bottom).toBeLessThanOrEqual(noticeAtFit.top);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("the zoom button looks compact, with a 44px touch area", async ({ page }) => {
    await showDiagram(page);
    const { left, top, bottom } = await roundedBox(zoomButton(page, "Actual"));
    expect(bottom - top).toBe(32);

    await page.touchscreen.tap(left + 5, top - 5);
    await expect(zoomButton(page, "Fit")).toBeVisible();
    await page.touchscreen.tap(left + 30, bottom + 5);
    await expect(zoomButton(page, "Actual")).toBeVisible();
  });
});
