import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  breakSource,
  chooseView,
  closeExport,
  CROWDED,
  errorCount,
  errorNotice,
  exportOption,
  errorRows,
  errorsPane,
  chooseExportView,
  exportPane,
  isNarrow,
  startExport,
  fileButton,
  less,
  menu,
  more,
  offeredViews,
  showDiagram,
  showEditor,
  source,
  suggestions,
  viewList,
  viewSelect,
  zoomButton,
} from "./web-editor";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectAccessible(page: Page, state: string) {
  const hasPopup = await menu(page).or(viewList(page)).isVisible();
  const { violations, incomplete, passes } = await new AxeBuilder({ page })
    .withTags(WCAG_AA)
    // Base UI's own: unnamed on purpose, and buttons only in Safari, so VoiceOver can reach them.
    .exclude("[data-base-ui-focus-guard]")
    .analyze();

  expect(passes.map(({ id }) => id)).toContain("color-contrast");
  // Contrast axe can't decide counts too, except on icons, and behind a popup, where text is
  // checked once it closes.
  const undecided = incomplete
    .filter(({ id }) => id === "color-contrast" && !hasPopup)
    .map((rule) => ({
      ...rule,
      nodes: rule.nodes.filter(({ html }) => !html.includes('aria-hidden="true"')),
    }));
  const problems = [...violations, ...undecided].flatMap(({ id, nodes }) =>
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

    test("autosuggest is accessible", async ({ page }) => {
      await showEditor(page);
      await source(page).fill("");
      await source(page).press("Control+Space");
      await expect(suggestions(page)).toBeVisible();
      await expectAccessible(page, "autosuggest");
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

    test("the About Page is accessible", async ({ page }) => {
      await page.goto("/about");
      // Axe can't judge text cut off by the edge of a scrolling pane, so show all of it.
      await page.addStyleTag({ content: "section { min-inline-size: max-content; }" });
      await expectAccessible(page, "About Page");
    });

    test("errors are accessible", async ({ page }) => {
      await breakSource(page);
      await showDiagram(page);
      await expect(errorNotice(page)).toBeVisible();
      await expectAccessible(page, "error notice");

      await errorCount(page).hover();
      await expectAccessible(page, "pointing at the error count");

      await errorCount(page).click();
      await expect(errorsPane(page)).toBeVisible();
      await expectAccessible(page, "Errors pane");

      await errorRows(page).first().hover();
      await expectAccessible(page, "pointing at an error");
    });

    test("the Diagram at Fit is accessible", async ({ page }) => {
      await source(page).fill(CROWDED);
      await chooseView(page, "Diagram");
      await expect(more(page, "Tight")).toBeVisible();
      await zoomButton(page, "Actual").click();
      await expect(zoomButton(page, "Fit")).toBeVisible();
      await expectAccessible(page, "Fit");
    });

    test("exporting is accessible, with and without errors", async ({ page }) => {
      await page.addInitScript(() => Reflect.deleteProperty(window, "showSaveFilePicker"));
      await page.reload();
      await startExport(page);
      await expectAccessible(page, "Export pane");
      if (isNarrow(page)) {
        await chooseExportView(page, "Diagram");
        await expectAccessible(page, "preview");
      }
      await closeExport(page).click();

      await source(page).fill(CROWDED);
      await page.evaluate(() => {
        CanvasRenderingContext2D.prototype.getImageData = () => new ImageData(1, 1);
      });
      await startExport(page);
      await expect(exportPane(page)).toContainText("too large for this browser");
      await expect(exportPane(page)).toContainText("collapsed");
      await expectAccessible(page, "Export pane with notes");
      await exportOption(page, "Size").click();
      await expect(viewList(page)).toBeVisible();
      await expectAccessible(page, "Size list with disabled sizes");
      await page.keyboard.press("Escape");
      await closeExport(page).click();

      await showEditor(page);
      await breakSource(page);
      await startExport(page);
      await expect(exportPane(page)).toContainText("Fix errors.");
      await expectAccessible(page, "Export pane with errors");
    });

    test("an expanded Entry is accessible", async ({ page }) => {
      await source(page).fill(CROWDED);
      await chooseView(page, "Diagram");
      await more(page, "Tight").click();
      await expect(less(page, "Tight")).toBeVisible();
      await expectAccessible(page, "expanded Entry");
    });
  });
}
