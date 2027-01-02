import { expect, test } from "@playwright/test";
import {
  answerNextDialog,
  chooseView,
  clickExpandPreset,
  errorCount,
  fileButton,
  loadTemplate,
  menu,
  menuItem,
  pressUndo,
  source,
  suggestions,
  typeAfter,
} from "./web-editor";

const FIELDS = `version = 1
kind = "timeline"
`;

const STORY_CIRCLE = `[shape.story_circle]
label = "Story Circle Stages"
type = "interval"
entries.you = { at = 0 }
entries.need = { at = 0.125 }
entries.go = { at = 0.25 }
entries.search = { at = 0.375 }
entries.find = { at = 0.5 }
entries.take = { at = 0.625 }
entries.return = { at = 0.75 }
entries.change = { at = 0.875 }
`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("Expand preset uses text typed a moment ago, and one undo restores the source", async ({
  page,
}) => {
  const start = `${FIELDS}preset = "story_circle@1"

[data]
story_circle.you = "Tabs	and  spaces, <b> &amp; ❤️"
story_circle.won = "Not in the preset"
story_circle.need = `;
  await typeAfter(page, start, '"Help');
  const typed = await source(page).inputValue();

  await clickExpandPreset(page);

  const expanded = typed
    .replace("preset =", "# preset =")
    .replace("[data]", `${STORY_CIRCLE}\n[data]`);
  await expect(source(page)).toHaveValue(expanded);
  await expect(menu(page)).toBeHidden();
  await expect(source(page)).toBeFocused();
  await expect(suggestions(page)).toBeHidden();

  await pressUndo(page);
  await expect(source(page)).toHaveValue(typed);
});

test("without a header, the shape is added at the end, in view", async ({ page }) => {
  const long = `${FIELDS}preset = "story_circle@1"\n${"# A note\n".repeat(200)}# The end`;
  await source(page).fill(long);
  await source(page).press("ControlOrMeta+Home");

  await clickExpandPreset(page);

  await expect(source(page)).toHaveValue(
    `${long.replace("preset =", "# preset =")}\n\n${STORY_CIRCLE}`,
  );
  await expect(page.getByText("[shape.story_circle]")).toBeInViewport();
});

test("expanding from the Diagram shows the source, now unsaved", async ({ page }) => {
  await loadTemplate(page, "Save the Cat");
  await chooseView(page, "Diagram");

  await clickExpandPreset(page);

  await expect(source(page)).toBeVisible();
  await expect(source(page)).toHaveValue(/^# preset = "save_the_cat@1"$/m);
  await expect(errorCount(page)).toBeHidden();
  const asked = answerNextDialog(page, "dismiss");
  await loadTemplate(page, "Story Circle");
  expect((await asked).message()).toBe("Replace your unsaved changes?");
});

test("Expand preset is disabled until the source names a preset", async ({ page }) => {
  await fileButton(page).click();
  await expect(menuItem(page, "Expand preset")).toBeDisabled();
  await page.keyboard.press("Escape");

  await source(page).fill(`${FIELDS}preset = "story_circle@1"`);
  await fileButton(page).click();
  await expect(menuItem(page, "Expand preset")).toBeEnabled();
});
