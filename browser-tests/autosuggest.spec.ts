import { expect, test } from "@playwright/test";
import { showEditor, source, sourcePane, suggestion, suggestions, typeAfter } from "./web-editor";

const LANE = "[shape.acts]\n";
const SHAPE = `${LANE}type = "interval"
entries.one = { at = 0 }
entries.two = { at = 0.5, label = "The Ordeal" }

[shape.turns]
type = "point"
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

  await expect(source(page)).toHaveValue(`${LANE}type = "point"`);
  await expect(suggestions(page)).toBeHidden();
});

test("a position can be filled in from suggestions alone", async ({ page }) => {
  await typeAfter(page, `${SHAPE}entries.end = { `, "a");
  await suggestion(page, "at").click();
  await suggestion(page, "start").click();
  await suggestion(page, "acts.two").click();

  await expect(source(page)).toHaveValue(`${SHAPE}entries.end = { at = { start = "acts.two" }`);
});

test("accepting the data header starts a line, where entries are found by label", async ({
  page,
}) => {
  await typeAfter(page, SHAPE, "[d");
  await expect(suggestion(page, "data")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type("The Or");
  await expect(suggestion(page, "acts.two")).toBeVisible();
  await page.keyboard.press("Tab");

  await expect(source(page)).toHaveValue(`${SHAPE}[data]\nacts.two = ""`);
});

test("Enter after a fully typed value starts a new line, without a list", async ({ page }) => {
  await typeAfter(page, LANE, 'type = "interval"');
  await expect(suggestions(page)).toBeHidden();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");

  await expect(source(page)).toHaveValue(`${LANE}type = "interval"\n\n`);
  await expect(suggestions(page)).toBeHidden();
});

test("the list shows every row when it first opens", async ({ page }) => {
  await source(page).fill("");
  await source(page).press("Control+Space");

  await expect(suggestion(page, "version")).toBeInViewport({ ratio: 0.99 });
  await expect(suggestion(page, "data")).toBeInViewport({ ratio: 0.99 });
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

  await expect(source(page)).toHaveValue(`${LANE}type = `);
  await expect(suggestion(page, "interval")).toBeVisible();
});

test("a composed word keeps the list open, without a gap", async ({ page }) => {
  await typeAfter(page, LANE, "t");
  await expect(suggestion(page, "type")).toBeVisible();
  const staysOpen = await source(page).evaluate((textarea: HTMLTextAreaElement) => {
    textarea.setRangeText("y", textarea.selectionStart, textarea.selectionEnd, "end");
    textarea.dispatchEvent(new InputEvent("input", { inputType: "insertCompositionText" }));
    return textarea.hasAttribute("aria-controls");
  });

  expect(staysOpen).toBe(true);
});

test("leaving the editor right after punctuation keeps the list closed", async ({ page }) => {
  await typeAfter(page, `${LANE}type = `, "");
  await expect(suggestion(page, "interval")).toBeVisible();
  await page.keyboard.press("Escape");
  await source(page).evaluate(async (textarea) => {
    textarea.dispatchEvent(new InputEvent("input", { inputType: "insertText" }));
    textarea.blur();
    await new Promise((resolve) => setTimeout(resolve));
  });

  await expect(suggestions(page)).toBeHidden();
});

for (const [when, composing] of [
  ["while composing a word", { isComposing: true }],
  ["that confirms a composed word in Safari", { keyCode: 229 }],
] as const) {
  test(`Enter ${when} doesn't accept a suggestion`, async ({ page }) => {
    await typeAfter(page, LANE, "t");
    await expect(suggestion(page, "type")).toBeVisible();
    await source(page).dispatchEvent("keydown", { key: "Enter", ...composing });

    await expect(source(page)).toHaveValue(`${LANE}t`);
  });
}

test("a long list wraps to its last row, which is announced as the last", async ({ page }) => {
  const keys = Array.from({ length: 18 }, (_, index) => `beat_${index + 1}`);
  const points = keys.map((key, index) => `entries.${key} = { at = 0.${index + 10} }\n`).join("");
  await typeAfter(page, `[shape.m]\ntype = "point"\n${points}[data]\n`, "m");
  const selected = suggestions(page).getByRole("option", { selected: true });
  await expect(selected).toHaveText(/Beat 1$/);
  await page.keyboard.press("ArrowUp");

  await expect(selected).toHaveText(/Beat 18$/);
  await expect(selected).toHaveAttribute("aria-posinset", "18");
  await expect(selected).toBeInViewport({ ratio: 0.99 });
});

for (const cursorAt of [0.1, 0.6, 0.9]) {
  test(`the list stays in view from a line ${cursorAt * 100}% down a scrolled pane`, async ({
    page,
  }) => {
    const points = Array.from({ length: 60 }, (_, index) => `beat_${index + 10}`);
    const entries = points
      .map((key, index) => `entries.${key} = { at = 0.${index + 10} }\n`)
      .join("");
    const texts = points.slice(0, 50).map((key) => `m.${key} = "Hi"\n`);
    const start = `[shape.m]\ntype = "point"\n${entries}[data]\n`;
    await source(page).fill(start + texts.join(""));
    await source(page).evaluate(
      (textarea: HTMLTextAreaElement, { offset, cursorAt }) => {
        const scroller = textarea.closest(".prism-code-editor");
        if (!scroller) throw new Error("The source doesn't scroll");
        textarea.setSelectionRange(offset, offset);
        const lineTop = textarea.value.slice(0, offset).split("\n").length * 20;
        scroller.scrollTop = lineTop - scroller.clientHeight * cursorAt;
      },
      { offset: start.length + texts.slice(0, 10).join("").length - 1, cursorAt },
    );
    await page.keyboard.press("Enter");
    await source(page).press("Control+Space");
    await expect(suggestions(page)).toBeVisible();

    const list = await suggestions(page).locator("..").boundingBox();
    const pane = await sourcePane(page).boundingBox();
    if (!list || !pane) throw new Error("The list or its pane is not shown");
    expect(list.height).toBeGreaterThan(100);
    expect(list.y - pane.y).toBeGreaterThanOrEqual(4);
    expect(pane.y + pane.height - (list.y + list.height)).toBeGreaterThanOrEqual(4);
  });
}

test("opening the list brings a cursor scrolled out of view back", async ({ page }) => {
  await typeAfter(page, `${"# A note\n".repeat(100)}${SHAPE}[data]\n`, "");
  await page.keyboard.press("Escape");
  await source(page).evaluate((textarea) => {
    textarea.closest(".prism-code-editor")?.scrollTo(0, 0);
  });
  await source(page).press("Control+Space");

  await expect(suggestion(page, "acts.one")).toBeInViewport({ ratio: 0.99 });
});
