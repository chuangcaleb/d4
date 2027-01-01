import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import {
  chooseView,
  clickSaveAs,
  entry,
  errorCount,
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

test("an error keeps the last valid timeline", async ({ page }) => {
  const valid = await source(page).inputValue();

  await source(page).fill("kind: [");
  await expect(errorCount(page)).toBeVisible();
  await showDiagram(page);
  await expect(title(page)).toHaveText(STARTER_TITLE);

  await showEditor(page);
  await source(page).fill(valid);
  await expect(errorCount(page)).toBeHidden();
});

test("typing updates the timeline, and switching views keeps the text", async ({ page }) => {
  await typeAfterTitle(page, " redux");
  const edited = await source(page).inputValue();

  await chooseView(page, "Diagram");
  await expect(source(page)).toBeHidden();
  await expect(title(page)).toHaveText(`${STARTER_TITLE} redux`);

  await chooseView(page, "Source");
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

/** The native file picker cannot be driven, so it returns a file in the browser's private storage. */
async function stubFilePicker(page: Page) {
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
}

const savedFile = (page: Page, name: string) =>
  page.evaluate(async (name) => {
    const directory = await navigator.storage.getDirectory();
    const handle = await directory.getFileHandle(name).catch(() => undefined);
    return (await handle?.getFile())?.text();
  }, name);

for (const [trigger, startSaveAs] of Object.entries(saveAsTriggers)) {
  test(`Save as from ${trigger} writes the source to a file`, async ({ page, browserName }) => {
    await stubFilePicker(page);
    await typeAfterTitle(page, " redux");
    const edited = await source(page).inputValue();

    // Only Chromium has a file picker; the others download.
    if (browserName === "chromium") {
      await startSaveAs(page);
      await expect.poll(() => savedFile(page, "star-wars-a-new-hope-redux.yaml")).toBe(edited);
    } else {
      const download = page.waitForEvent("download");
      let suggested: string | undefined;
      page.once("dialog", (dialog) => {
        suggested = dialog.defaultValue();
        // Always name the file: WebKit does not fill in the prompt's default by itself.
        void dialog.accept("my-story");
      });
      await startSaveAs(page);
      const file = await download;
      expect(suggested).toBe("star-wars-a-new-hope-redux.yaml");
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

test("a name typed with a YAML extension is kept", async ({ page, browserName }) => {
  test.skip(browserName === "chromium", "The native file picker names the file.");
  for (const name of ["my-story.yml", "My-Story.YAML"]) {
    const download = page.waitForEvent("download");
    void answerNextDialog(page, "accept", name);
    await clickSaveAs(page);
    expect((await download).suggestedFilename()).toBe(name);
  }
});

test("a title with nothing usable in it, or no title, suggests timeline.yaml", async ({
  page,
  browserName,
}) => {
  await stubFilePicker(page);
  const starter = await source(page).inputValue();
  const titleLine = `  title: "${STARTER_TITLE}"\n`;

  for (const replacement of ['  title: "?! / …"\n', "  {}\n"]) {
    await source(page).fill(starter.replace(titleLine, replacement));
    if (browserName === "chromium") {
      await clickSaveAs(page);
      await expect.poll(() => savedFile(page, "timeline.yaml")).toContain(replacement);
    } else {
      const suggested = new Promise<string>((resolve) => {
        page.once("dialog", (dialog) => {
          resolve(dialog.defaultValue());
          void dialog.dismiss();
        });
      });
      await clickSaveAs(page);
      expect(await suggested).toBe("timeline.yaml");
    }
  }
});
