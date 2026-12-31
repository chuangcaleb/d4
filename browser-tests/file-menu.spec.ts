import { expect, test, type Page } from "@playwright/test";
import { fileButton, isNarrow, menu, menuItem, source } from "./web-editor";

const SAVE_THE_CAT_SOURCE = /\(Save the Cat\)/;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the File menu holds the file actions, then the Templates", async ({ page }) => {
  await fileButton(page).click();

  await expect(menu(page).getByRole("menuitem")).toHaveText([
    "Open…",
    "Save as…",
    "Story Circle",
    "Save the Cat",
  ]);
  await expect(menu(page).getByRole("group", { name: "New from template" })).toContainText(
    "Story Circle",
  );
  await page.keyboard.press("Escape");
  for (const name of ["Open…", "Save as…", "Story Circle", "Save the Cat"]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  }
});

/** A point on the page well away from the menu. */
function bottomCorner(page: Page) {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  return { x: width - 10, y: height - 10 };
}

async function openFileMenuByKeyboard(page: Page) {
  // WebKit on macOS skips buttons when tabbing, so focus File directly.
  await fileButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(menuItem(page, "Open…")).toBeFocused();
}

const closings = {
  Escape: (page: Page) => page.keyboard.press("Escape"),
  "File again": (page: Page) => fileButton(page).click(),
  "a click outside": async (page: Page) => {
    const { x, y } = bottomCorner(page);
    await page.mouse.click(x, y);
  },
};

for (const [way, close] of Object.entries(closings)) {
  test(`${way} closes the File menu and returns focus to File`, async ({ page }) => {
    await fileButton(page).click();
    await expect(menu(page)).toBeVisible();

    await close(page);

    await expect(menu(page)).toBeHidden();
    await expect(fileButton(page)).toBeFocused();
  });
}

test("a Template is chosen by keyboard, and focus returns to File", async ({ page }) => {
  await openFileMenuByKeyboard(page);

  for (let step = 0; step < 3; step++) await page.keyboard.press("ArrowDown");
  await expect(menuItem(page, "Save the Cat")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(source(page)).toHaveValue(SAVE_THE_CAT_SOURCE);
  await expect(menu(page)).toBeHidden();
  await expect(fileButton(page)).toBeFocused();
});

test("a file is picked by keyboard", async ({ page }) => {
  // Playwright doesn't wait for picker interception to turn on, so listen before opening the menu,
  // or Enter can beat it.
  const chooser = page.waitForEvent("filechooser");
  await openFileMenuByKeyboard(page);

  await page.keyboard.press("Enter");
  await chooser;
});

test.describe("by touch", () => {
  test.use({ hasTouch: true });

  test("tapping opens the menu, chooses, and closes it", async ({ page }) => {
    await fileButton(page).tap();
    await menuItem(page, "Save the Cat").tap();
    await expect(source(page)).toHaveValue(SAVE_THE_CAT_SOURCE);

    await fileButton(page).tap();
    await expect(menu(page)).toBeVisible();
    await fileButton(page).tap();
    await expect(menu(page)).toBeHidden();

    await fileButton(page).tap();
    await expect(menu(page)).toBeVisible();
    const { x, y } = bottomCorner(page);
    await page.touchscreen.tap(x, y);
    await expect(menu(page)).toBeHidden();
    await expect(fileButton(page)).toBeFocused();
  });
});

test("on a phone the menu is full width under the header", async ({ page }) => {
  await fileButton(page).click();
  const header = await page.locator("header").boundingBox();
  if (!header) throw new Error("the header is not on screen");
  // Rounded, and polled until the opening transition is over.
  const placed = async () => {
    const box = await menu(page).boundingBox();
    return box && { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width) };
  };

  if (isNarrow(page)) {
    await expect
      .poll(placed)
      .toEqual({ x: 0, y: Math.round(header.y + header.height), width: 360 });
  } else {
    await expect.poll(async () => (await placed())?.width).toBeLessThan(400);
  }
});

test("overriding a variable on :root changes the menu", async ({ page }) => {
  await page.addStyleTag({ content: ":root { --d4-color-surface-popup: rgb(1, 2, 3); }" });

  await fileButton(page).click();

  await expect(menu(page)).toHaveCSS("background-color", "rgb(1, 2, 3)");
});
