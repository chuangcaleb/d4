import { expect, test, type Page } from "@playwright/test";
import { fileButton, menuItem, source } from "./web-editor";

const heading = (page: Page) =>
  page.getByRole("heading", { level: 1, name: "data-driven drama diagrams" });
const startLinks = (page: Page) => page.getByRole("link", { name: "Start writing" });
const example = (page: Page, name: string) =>
  page.getByRole("region", { name: `${name} diagram`, exact: true });
// Read off the page, so adding or renaming an example doesn't break these tests.
const choices = (page: Page) =>
  page.getByRole("region", { name: "Examples", exact: true }).getByRole("button");

test.describe("a new visitor", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("sees the About Page once, then the web editor", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL("/about");
    await expect(page).toHaveTitle("d4: data-driven drama diagrams");
    await expect(heading(page)).toBeVisible();

    await page.goto("/");
    await expect(source(page)).toBeVisible();
    await expect(page).toHaveURL("/");
  });

  test("with a stored draft goes straight to it", async ({ page }) => {
    await page.goto("/about");
    await startLinks(page).first().click();
    await source(page).fill('kind = "timeline"');
    await page.evaluate(() => localStorage.removeItem("d4.visited"));

    await page.goto("/");
    await expect(source(page)).toHaveValue('kind = "timeline"');
  });
});

test("both Start links open the web editor, and the File menu leads back", async ({ page }) => {
  await page.goto("/about");
  await expect(startLinks(page)).toHaveCount(2);

  for (const link of [startLinks(page).first(), startLinks(page).last()]) {
    await link.click();
    await expect(source(page)).toBeVisible();
    await fileButton(page).click();
    await menuItem(page, "About d4").click();
    await expect(heading(page)).toBeVisible();
  }
});

test("the README's links lead out of the site", async ({ page }) => {
  await page.goto("/about");

  await expect(page.getByRole("link", { name: "Timeline format" })).toHaveAttribute(
    "href",
    "https://github.com/chuangcaleb/d4/blob/main/docs/format.md",
  );
});

test("choosing an example swaps it without moving the page", async ({ page }) => {
  await page.goto("/about");
  // A font arriving between the two measurements would move the page.
  await page.evaluate(() => document.fonts.ready);
  const first = await choices(page).first().innerText();
  const choice = choices(page).last();
  const name = await choice.innerText();
  await choice.scrollIntoViewIfNeeded();
  const sheet = page.getByRole("heading", { name: "Problem" });
  const before = await sheet.boundingBox();

  // Enter, because Playwright scrolls the page when it retries a click.
  await choice.press("Enter");

  await expect(example(page, name)).toBeVisible();
  await expect(example(page, first)).toBeHidden();
  await expect(choice).toHaveAttribute("aria-current", "true");
  expect(await sheet.boundingBox()).toEqual(before);
});

for (const pointer of ["mouse", "touch"]) {
  test.describe(`with ${pointer}`, () => {
    // Text in the diagram is larger on a touch screen.
    test.use({ hasTouch: pointer === "touch" });

    test("the examples and the page fit", async ({ page }) => {
      await page.goto("/about");
      await page.evaluate(() => document.fonts.ready);

      // The page has no "More" button, so text that doesn't fit would overlap what is below it.
      const blocks = page.locator("li > div");
      await expect(blocks).not.toHaveCount(0);
      const overflowing = await blocks.evaluateAll((all) =>
        all
          .filter(({ clientHeight, scrollHeight }) => scrollHeight > clientHeight)
          .map(({ textContent }) => textContent),
      );
      expect(overflowing).toEqual([]);
      const scrollsSideways = ({ scrollWidth, clientWidth }: Element) => scrollWidth > clientWidth;
      expect(await page.locator("html").evaluate(scrollsSideways)).toBe(false);
      if ((page.viewportSize()?.width ?? 0) >= 1280) {
        const buttons = await choices(page).all();
        expect(buttons.length).toBeGreaterThan(1);
        for (const button of buttons) {
          const name = await button.innerText();
          await button.click();
          for (const pane of ["source", "diagram"]) {
            const region = page.getByRole("region", { name: `${name} ${pane}`, exact: true });
            expect(await region.evaluate(scrollsSideways), `${name} ${pane}`).toBe(false);
          }
        }
      }
    });
  });
}
