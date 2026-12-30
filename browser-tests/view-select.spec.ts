import { expect, test } from "@playwright/test";
import {
  boxOf,
  chooseView,
  fileButton,
  isNarrow,
  pressUndo,
  source,
  title,
  viewList,
  viewOption,
  viewSelect,
} from "./web-editor";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the View select is named, shows the current view and offers the ones that fit", async ({
  page,
}) => {
  const current = isNarrow(page) ? "Editor" : "Side by side";
  await expect(page.locator("header")).toMatchAriaSnapshot(`- combobox "View": ${current}`);

  await viewSelect(page).click();

  await expect(viewList(page)).toMatchAriaSnapshot(
    isNarrow(page)
      ? `
        - listbox:
          - /children: equal
          - option "Editor" [selected]
          - option "Diagram"
      `
      : `
        - listbox:
          - /children: equal
          - option "Editor"
          - option "Side by side" [selected]
          - option "Diagram"
      `,
  );
});

test("a view is chosen by pointer, and focus returns to View", async ({ page }) => {
  await chooseView(page, "Diagram");

  await expect(title(page)).toBeVisible();
  await expect(source(page)).toBeHidden();
  await expect(viewSelect(page)).toBeFocused();
  await expect(page.locator("header")).toMatchAriaSnapshot(`- combobox "View": Diagram`);
});

test("a view is chosen by keyboard, and focus returns to View", async ({ page }) => {
  // WebKit on macOS skips buttons when tabbing, so focus View directly.
  await viewSelect(page).focus();
  await page.keyboard.press("Enter");
  await expect(viewOption(page, isNarrow(page) ? "Editor" : "Side by side")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(viewOption(page, "Diagram")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(viewList(page)).toBeHidden();
  await expect(source(page)).toBeHidden();
  await expect(viewSelect(page)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(viewList(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewList(page)).toBeHidden();
  await expect(viewSelect(page)).toBeFocused();
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });

  test("tapping View opens the list, chooses, and closes it", async ({ page }) => {
    await viewSelect(page).tap();
    await viewOption(page, "Diagram").tap();
    await expect(viewList(page)).toBeHidden();
    await expect(source(page)).toBeHidden();

    await viewSelect(page).tap();
    await expect(viewList(page)).toBeVisible();
    await viewSelect(page).tap();
    await expect(viewList(page)).toBeHidden();
    await expect(viewSelect(page)).toBeFocused();
  });
});

test("switching views keeps the cursor and undo history", async ({ page }) => {
  const original = await source(page).inputValue();
  const cursor = original.indexOf("title:");
  await source(page).evaluate((textarea: HTMLTextAreaElement, at) => {
    textarea.focus();
    textarea.setSelectionRange(at, at);
  }, cursor);
  await page.keyboard.type("x");

  await chooseView(page, "Diagram");
  await chooseView(page, "Editor");

  await source(page).focus();
  expect(
    await source(page).evaluate((textarea: HTMLTextAreaElement) => [
      textarea.selectionStart,
      textarea.selectionEnd,
    ]),
  ).toEqual([cursor + 1, cursor + 1]);
  await pressUndo(page);
  await expect(source(page)).toHaveValue(original);
});

test("the header is one row: File, title and View, or no title on a phone", async ({ page }) => {
  const header = page.locator("header");
  const headerTitle = header.getByText("Star Wars: A New Hope");
  const file = await boxOf(fileButton(page));
  const view = await boxOf(viewSelect(page));

  expect(view.top).toBe(file.top);
  if (isNarrow(page)) {
    await expect(headerTitle).toBeHidden();
    expect(view.left).toBeGreaterThan(file.right);
  } else {
    const middle = await boxOf(headerTitle);
    expect(middle.left).toBeGreaterThanOrEqual(file.right);
    expect(view.left).toBeGreaterThanOrEqual(middle.right);
    await expect(title(page)).toHaveCount(1);
  }
  // Popups hang from their buttons, so a gap below them would show on a phone.
  expect(view.bottom).toBe((await boxOf(header)).bottom);
});

test("the list hangs from the header, at full width on a phone only", async ({ page }) => {
  await viewSelect(page).click();
  const header = await boxOf(page.locator("header"));
  const screenWidth = page.viewportSize()?.width ?? 0;
  const list = () => boxOf(viewList(page));

  // Polled until the opening transition is over.
  await expect.poll(async () => (await list()).top).toBe(header.bottom);
  const { left, right } = await list();
  if (isNarrow(page)) {
    expect([left, right]).toEqual([0, screenWidth]);
  } else {
    expect(right - left).toBeLessThan(screenWidth / 2);
  }
});
