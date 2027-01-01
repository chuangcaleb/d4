import { expect, test } from "@playwright/test";
import { showEditor, source, suggestion, suggestions, typeAfter } from "./web-editor";

const LANE = "shape:\n  acts:\n    ";
const SHAPE = `${LANE}type: interval
    entries:
      one: { at: 0 }
      two: { at: 0.5, label: The Ordeal }
  turns:
    type: point
    entries:
`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await showEditor(page);
});

test("accepting a field opens the list of its values", async ({ page }) => {
  await typeAfter(page, LANE, "t");
  await expect(suggestion(page, "type")).toBeVisible();
  await page.keyboard.press("Enter");

  await expect(suggestions(page).getByRole("option")).toHaveText([/^ *interval/, /^ *point/]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(source(page)).toHaveValue(`${LANE}type: point`);
  await expect(suggestions(page)).toBeHidden();
});

test("a position can be filled in from suggestions alone", async ({ page }) => {
  await typeAfter(page, `${SHAPE}      end: { `, "a");
  await suggestion(page, "at").click();
  await suggestion(page, "start").click();
  await suggestion(page, "acts.two").click();

  await expect(source(page)).toHaveValue(`${SHAPE}      end: { at: { start: acts.two }`);
});

test("an entry is found by its label", async ({ page }) => {
  await typeAfter(page, `${SHAPE}data:\n  `, "The Or");
  await page.keyboard.press("Tab");

  await expect(source(page)).toHaveValue(`${SHAPE}data:\n  acts.two: `);
});

test("Enter after a fully typed value starts a new line", async ({ page }) => {
  await typeAfter(page, LANE, "type: interval");
  await expect(suggestions(page)).toBeHidden();
  await page.keyboard.press("Enter");

  await expect(source(page)).toHaveValue(`${LANE}type: interval\n    `);
});

test("the list shows every row when it first opens", async ({ page }) => {
  await source(page).fill("");
  await source(page).press("Control+Space");

  await expect(suggestion(page, "version")).toBeInViewport({ ratio: 1 });
  await expect(suggestion(page, "data")).toBeInViewport({ ratio: 1 });
});

test("a phone keyboard's composed words open the list", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium can simulate composition");
  await typeAfter(page, LANE, "");
  const session = await page.context().newCDPSession(page);
  for (const text of ["t", "ty"]) {
    await session.send("Input.imeSetComposition", {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    });
  }
  await suggestion(page, "type").click();

  await expect(source(page)).toHaveValue(`${LANE}type: `);
  await expect(suggestion(page, "interval")).toBeVisible();
});
