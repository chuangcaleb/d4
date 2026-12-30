import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import {
  chooseView,
  clickSaveAs,
  entry,
  error,
  isNarrow,
  loadTemplate,
  openFile,
  pressSaveHotkey,
  showDiagram,
  showEditor,
  source,
  title,
} from "./web-editor";

const STARTER_TITLE = "Star Wars: A New Hope";
const SAVE_THE_CAT_TITLE = "Star Wars: A New Hope (Save the Cat)";
const SAVE_THE_CAT_SOURCE = /\(Save the Cat\)/;
const QUESTION = "Replace your unsaved changes?";
const openedFile = fileURLToPath(new URL("./fixtures/opened.yaml", import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

/** Types at the end of the title, key by key, as an author would. */
async function typeAfterTitle(page: Page, text: string) {
  await source(page).evaluate((textarea: HTMLTextAreaElement) => {
    const titleEnd = textarea.value.indexOf('"\n', textarea.value.indexOf("title:"));
    textarea.focus();
    textarea.setSelectionRange(titleEnd, titleEnd);
  });
  await page.keyboard.type(text);
}

/** Answers the next dialog and resolves to its message. */
function answerNextDialog(page: Page, answer: "accept" | "dismiss", text?: string) {
  return new Promise<string>((resolve) => {
    page.once("dialog", async (dialog) => {
      await (answer === "accept" ? dialog.accept(text) : dialog.dismiss());
      resolve(dialog.message());
    });
  });
}

test("loading a Template replaces the source and the timeline", async ({ page }) => {
  await loadTemplate(page, "Save the Cat");

  await expect(source(page)).toHaveValue(SAVE_THE_CAT_SOURCE);
  await showDiagram(page);
  await expect(title(page)).toHaveText(SAVE_THE_CAT_TITLE);
  await expect(entry(page, "Act One")).toBeVisible();
});

test("unsaved changes are kept or replaced as the author answers", async ({ page }) => {
  await typeAfterTitle(page, " redux");
  const edited = await source(page).inputValue();

  const refused = answerNextDialog(page, "dismiss");
  await loadTemplate(page, "Save the Cat");
  expect(await refused).toBe(QUESTION);
  await expect(source(page)).toHaveValue(edited);

  const agreed = answerNextDialog(page, "accept");
  await loadTemplate(page, "Save the Cat");
  expect(await agreed).toBe(QUESTION);
  await expect(source(page)).toHaveValue(SAVE_THE_CAT_SOURCE);
});

test("opening a file shows its source and timeline", async ({ page }) => {
  await openFile(page, openedFile);

  await expect(source(page)).toHaveValue(await readFile(openedFile, "utf8"));
  await showDiagram(page);
  await expect(title(page)).toHaveText("An Opened Story");
  await expect(entry(page, "Opening")).toBeVisible();
});

test("the timeline updates after typing", async ({ page }) => {
  await typeAfterTitle(page, " redux");

  await showDiagram(page);
  await expect(title(page)).toHaveText(`${STARTER_TITLE} redux`);
});

test("an error keeps the last valid timeline", async ({ page }) => {
  const valid = await source(page).inputValue();

  await source(page).fill("kind: [");
  await expect(error(page)).toBeVisible();
  await showDiagram(page);
  await expect(title(page)).toHaveText(STARTER_TITLE);
  await expect(entry(page, "Hook")).toBeVisible();

  await showEditor(page);
  await source(page).fill(valid);
  await expect(error(page)).toBeHidden();
});

test("switching views keeps the text", async ({ page }) => {
  await typeAfterTitle(page, " redux");
  const edited = await source(page).inputValue();

  await chooseView(page, "Diagram");
  await expect(source(page)).toBeHidden();
  await expect(title(page)).toHaveText(`${STARTER_TITLE} redux`);

  await chooseView(page, "Editor");
  await expect(title(page)).toBeHidden();
  await expect(source(page)).toHaveValue(edited);

  if (!isNarrow(page)) {
    await chooseView(page, "Side by side");
    await expect(title(page)).toBeVisible();
    await expect(source(page)).toHaveValue(edited);
  }
});

test("the draft survives a reload, still unsaved", async ({ page }) => {
  await typeAfterTitle(page, " redux");
  const edited = await source(page).inputValue();

  await page.reload();

  await expect(source(page)).toHaveValue(edited);
  const asked = answerNextDialog(page, "dismiss");
  await loadTemplate(page, "Save the Cat");
  expect(await asked).toBe(QUESTION);
});

const saveAsTriggers = { "the button": clickSaveAs, "Cmd/Ctrl+S": pressSaveHotkey };

for (const [trigger, startSaveAs] of Object.entries(saveAsTriggers)) {
  test(`Save as from ${trigger} writes the source to a file`, async ({ page, browserName }) => {
    // The native file picker cannot be driven, so it returns a file in the browser's private storage.
    await page.addInitScript(() => {
      if (!("showSaveFilePicker" in window)) return;
      Object.assign(window, {
        showSaveFilePicker: async ({ suggestedName }: { suggestedName: string }) => {
          const directory = await navigator.storage.getDirectory();
          return directory.getFileHandle(suggestedName, { create: true });
        },
      });
    });
    await page.reload();
    await typeAfterTitle(page, " redux");
    const edited = await source(page).inputValue();

    // Only Chromium has a file picker; the others download.
    if (browserName === "chromium") {
      await startSaveAs(page);
      await expect
        .poll(() =>
          page.evaluate(async () => {
            const directory = await navigator.storage.getDirectory();
            const handle = await directory.getFileHandle("timeline.yaml").catch(() => undefined);
            return (await handle?.getFile())?.text();
          }),
        )
        .toBe(edited);
    } else {
      const download = page.waitForEvent("download");
      // Always name the file: WebKit does not fill in the prompt's default by itself.
      const asked = answerNextDialog(page, "accept", "my-story.yaml");
      await startSaveAs(page);
      expect(await asked).toBe("Save as");
      const file = await download;
      expect(file.suggestedFilename()).toBe("my-story.yaml");
      expect(await readFile(await file.path(), "utf8")).toBe(edited);
    }

    // Saved text is no longer unsaved, so a Template loads without a question.
    const dialogs: string[] = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
    await loadTemplate(page, "Save the Cat");
    await expect(source(page)).toHaveValue(SAVE_THE_CAT_SOURCE);
    expect(dialogs).toEqual([]);
  });
}
