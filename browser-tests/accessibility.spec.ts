import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  chooseView,
  CROWDED,
  error,
  fileButton,
  menu,
  offeredViews,
  source,
  viewList,
  viewSelect,
  warning,
} from "./web-editor";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectAccessible(page: Page, state: string) {
  const { violations, passes } = await new AxeBuilder({ page })
    .withTags(WCAG_AA)
    // Base UI's own: unnamed on purpose, and buttons only in Safari, so VoiceOver can reach them.
    .exclude("[data-base-ui-focus-guard]")
    .analyze();

  expect(passes.map(({ id }) => id)).toContain("color-contrast");
  const problems = violations.flatMap(({ id, nodes }) =>
    nodes.map(({ target, failureSummary }) => `${id}: ${target.join(" ")}\n${failureSummary}`),
  );
  expect(problems, state).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`in ${colorScheme}`, () => {
    test.beforeEach(async ({ page }) => {
      // Without motion, no colour is measured while a popup fades in.
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/");
    });

    test("every view is accessible, with popups closed and open", async ({ page }) => {
      for (const view of offeredViews(page)) {
        await chooseView(page, view);
        await expectAccessible(page, view);

        await fileButton(page).click();
        await expect(menu(page)).toBeVisible();
        await expectAccessible(page, `${view}, File menu open`);
        await page.keyboard.press("Escape");
        await expect(menu(page)).toBeHidden();

        await viewSelect(page).click();
        await expect(viewList(page)).toBeVisible();
        await expectAccessible(page, `${view}, View list open`);
        await page.keyboard.press("Escape");
        await expect(viewList(page)).toBeHidden();
      }
    });

    test("an error and its warning are accessible", async ({ page }) => {
      await source(page).fill("version: 1\nkind: timeline\nshape: nonsense");
      await expect(error(page)).toBeVisible();
      await expectAccessible(page, "error");

      await chooseView(page, "Diagram");
      await expect(warning(page)).toBeVisible();
      await expectAccessible(page, "warning");
    });

    test("an open Entry is accessible", async ({ page }) => {
      await source(page).fill(CROWDED);
      await chooseView(page, "Diagram");
      await page.getByRole("button", { name: "More: Tight" }).click();
      await expect(page.getByRole("button", { name: "Less: Tight" })).toBeVisible();
      await expectAccessible(page, "open Entry");
    });
  });
}
