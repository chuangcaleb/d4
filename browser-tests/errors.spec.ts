import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import {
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

const brokenFile = fileURLToPath(new URL("./fixtures/broken.yaml", import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

async function breakSource(page: Page) {
  await source(page).fill("version: 1\nkind: timeline\nshape: nonsense");
  await expect(error(page)).toBeVisible();
}

test("the full error shows with the source, and only a warning without it", async ({ page }) => {
  await breakSource(page);

  for (const view of offeredViews(page)) {
    await chooseView(page, view);
    if (view === "Diagram") {
      await expect(warning(page)).toBeVisible();
      await expect(error(page)).toBeHidden();
    } else {
      await expect(error(page)).toContainText("shape");
      await expect(warning(page)).toHaveCount(0);
    }
  }
});

test("the warning leads to Editor, with focus on the full error", async ({ page }) => {
  await breakSource(page);
  await chooseView(page, "Diagram");
  await expect(title(page)).toBeVisible();

  await goToEditor(page).click();

  await expect(viewSelect(page)).toHaveText(/Editor/);
  await expect(source(page)).toBeVisible();
  await expect(title(page)).toBeHidden();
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
  await expect(entry(page, "Hook")).toHaveCount(0);

  // The draft is restored with its error, and still no timeline.
  await page.reload();
  await chooseView(page, "Diagram");
  await expect(warning(page)).toBeVisible();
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
