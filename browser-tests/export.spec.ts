import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  breakSource,
  chooseExportOption,
  chooseExportView,
  chooseView,
  closeExport,
  credit,
  CROWDED,
  diagramPane,
  entry,
  errorCount,
  errorNotice,
  errorsPane,
  exportButton,
  exportOption,
  exportPane,
  fileButton,
  fileNameField,
  fixErrors,
  headerTitle,
  isNarrow,
  limitCanvasHeight,
  loadTemplate,
  menuItem,
  more,
  openFile,
  pressUndo,
  roundedBox,
  source,
  startExport,
  textFitProblems,
  title,
  viewList,
  viewSelect,
  zoomButton,
} from "./web-editor";

const MARGIN = 24;
const PNG_SCALE = 2;
const STORY_CIRCLE = { width: 1540, lines: 9 };

/** Chromium's own dialog can't be driven, so most tests take the download other browsers get. */
const withoutNativeDialog = (page: Page) =>
  page.addInitScript(() => Reflect.deleteProperty(window, "showSaveFilePicker"));

const preview = (page: Page) => diagramPane(page).locator("[data-sheet]");

async function downloadExport(page: Page) {
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  const file = await download;
  const png = await readFile(await file.path());
  const name = file.suggestedFilename();
  const size = name.endsWith(".png")
    ? { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
    : await (await decode(page, png)).evaluate(({ width, height }) => ({ width, height }));
  return { name, png, size };
}

const decode = (page: Page, png: Buffer) =>
  page.evaluateHandle(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  }, png.toString("base64"));

async function shareDiffering(page: Page, one: Buffer, other: Buffer) {
  const others = await decode(page, other);
  return (await decode(page, one)).evaluate((one, other) => {
    let count = 0;
    for (let at = 0; at < one.data.length; at += 4) {
      if (Math.abs((one.data[at] ?? 0) - (other.data[at] ?? 0)) > 64) count++;
    }
    return count / (one.data.length / 4);
  }, others);
}

test.beforeEach(async ({ page }) => {
  await withoutNativeDialog(page);
  await page.goto("/");
});

const colours = {
  light: { sheet: [0xcf, 0xe2, 0xf0], line: [0x93, 0xa8, 0xb5] },
  dark: { sheet: [0x26, 0x3e, 0x50], line: [0x5a, 0x6e, 0x74] },
};

for (const colorScheme of ["light", "dark"] as const) {
  test(`a PNG has the ${colorScheme} sheet and the lines between Intervals`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await startExport(page);
    const { png } = await downloadExport(page);

    const { sheet, line } = colours[colorScheme];
    const found = await (
      await decode(page, png)
    ).evaluate(
      ({ data, width, height }, { sheet, line }) => {
        const distance = (at: number, colour: number[]) =>
          Math.hypot(...colour.map((value, channel) => value - (data[at + channel] ?? 0)));
        const isLine = (y: number) => {
          let matches = 0;
          for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4;
            if (distance(at, line) < distance(at, sheet) && distance(at, line) < 40) matches++;
          }
          return matches > width / 3;
        };
        const rows = Array.from({ length: height }, (_, y) => isLine(y));
        return {
          width,
          corners: [data.subarray(0, 4), data.subarray(-4)].map((pixel) => Array.from(pixel)),
          lines: rows.filter((row, y) => row && !rows[y - 1]).length,
        };
      },
      { sheet, line },
    );
    const opaqueSheet = [...sheet, 255];
    expect(found).toEqual({ corners: [opaqueSheet, opaqueSheet], ...STORY_CIRCLE });
  });
}

const cornerColour = async (page: Page, png: Buffer) =>
  (await decode(page, png)).evaluate(({ data }) => Array.from(data.subarray(0, 4)));

for (const [theme, chosen] of [
  ["light", "Dark"],
  ["dark", "Light"],
] as const) {
  test(`choosing ${chosen} colours in a ${theme} browser changes the preview and the file`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await startExport(page);
    await expect(exportOption(page, "Colours")).not.toHaveText(new RegExp(chosen));
    await chooseExportOption(page, "Colours", chosen);

    const colorScheme = chosen === "Dark" ? "dark" : "light";
    const { sheet } = colours[colorScheme];
    const { png } = await downloadExport(page);
    expect(await cornerColour(page, png)).toEqual([...sheet, 255]);

    if (isNarrow(page)) await chooseExportView(page, "Diagram");
    await expect(preview(page)).toHaveCSS("background-color", `rgb(${sheet.join(", ")})`);
  });
}

test("Margin sets the space around the Diagram, and keeps the blue sheet", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await startExport(page);
  const normal = await downloadExport(page);

  for (const [margin, pixels] of [
    ["Narrow", 12],
    ["Wide", 48],
  ] as const) {
    await chooseExportOption(page, "Margin", margin);
    const { png, size } = await downloadExport(page);
    const extra = (pixels - MARGIN) * 2 * PNG_SCALE;
    expect(size).toEqual({
      width: normal.size.width + extra,
      height: normal.size.height + extra,
    });
    expect(await cornerColour(page, png)).toEqual([...colours.light.sheet, 255]);
  }
});

test("hiding the title removes it from the preview and the file", async ({ page }) => {
  await startExport(page);
  const shown = await downloadExport(page);
  await chooseExportOption(page, "Title", "Hide");
  await expect(preview(page).getByRole("heading", { level: 2 })).toHaveCount(0);
  expect((await downloadExport(page)).size.height).toBeLessThan(shown.size.height);
});

const collapsedNote = (page: Page) => exportPane(page).getByText(/collapsed/);

test("Expanded shows every Entry's whole text, and the note about collapsed ones goes", async ({
  page,
}) => {
  await source(page).fill(CROWDED.replace("at = 0.1 }", "at = 0.01 }"));
  await startExport(page);
  await expect(collapsedNote(page)).toHaveText(
    "2 entries are collapsed. Choose Expanded to show all text.",
  );
  const collapsed = await downloadExport(page);

  await chooseExportOption(page, "Text", "Expanded");
  await expect(collapsedNote(page)).toBeHidden();
  const expanded = await downloadExport(page);
  expect(expanded.size.height).toBeGreaterThan(collapsed.size.height * 2);

  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  await expect.poll(() => textFitProblems(page)).toEqual([]);
  expect(
    await preview(page)
      .locator("p")
      .evaluateAll((texts) => texts.filter((p) => p.scrollHeight > p.clientHeight + 1).length),
  ).toBe(0);
});

test("the note counts the collapsed Entries, and is absent when none are", async ({ page }) => {
  await source(page).fill(CROWDED.replaceAll(/"A long story[^"]*"/g, '"Short."'));
  await startExport(page);
  await expect(collapsedNote(page)).toBeHidden();
  await closeExport(page).click();

  await source(page).fill(CROWDED.replace(/"A long story in a long act[^"]*"/, '"Short."'));
  await startExport(page);
  await expect(collapsedNote(page)).toHaveText(
    "1 entry is collapsed. Choose Expanded to show all text.",
  );
});

const shownSize = async (page: Page) => {
  const text = await exportPane(page)
    .getByText(/× \d+ pixels$/)
    .textContent();
  const [, width, height] = text?.match(/(\d+) × (\d+) pixels/) ?? [];
  return { width: Number(width), height: Number(height) };
};

test("Size multiplies the image's pixels, and the shown size is the file's", async ({ page }) => {
  await startExport(page);
  await expect(exportOption(page, "Size")).toHaveText(/2×/);
  const double = await downloadExport(page);
  await expect.poll(() => shownSize(page)).toEqual(double.size);

  for (const scale of [1, 3]) {
    await chooseExportOption(page, "Size", `${scale}×`);
    const { size } = await downloadExport(page);
    expect(size).toEqual({
      width: (double.size.width / PNG_SCALE) * scale,
      height: (double.size.height / PNG_SCALE) * scale,
    });
    await expect.poll(() => shownSize(page)).toEqual(size);
  }
});

test("JPEG saves a .jpg on the blue sheet", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await startExport(page);
  await chooseExportOption(page, "Format", "JPEG");

  const { name, png: jpeg } = await downloadExport(page);
  expect(name).toBe("star-wars-a-new-hope.jpg");
  expect(jpeg.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  const corner = await cornerColour(page, jpeg);
  for (const [channel, value] of colours.light.sheet.entries()) {
    expect(Math.abs((corner[channel] ?? 0) - value)).toBeLessThanOrEqual(3);
  }
});

test("sizes the browser can't draw are disabled, and the next largest is used", async ({
  page,
}) => {
  await startExport(page);
  const { size } = await downloadExport(page);
  await closeExport(page).click();

  await limitCanvasHeight(page, size.height - 1);
  await source(page).press("ControlOrMeta+End");
  await startExport(page);
  await chooseExportOption(page, "Margin", "Wide");
  await expect(exportOption(page, "Size")).toHaveText(/1×/);
  await exportOption(page, "Size").click();
  await expect(page.getByRole("option", { name: "3×" })).toBeDisabled();
  await page.getByRole("option", { name: "3×" }).click({ force: true });
  await page.keyboard.press("Escape");
  await expect(exportOption(page, "Size")).toHaveText(/1×/);
});

test("a Diagram too large at every size says so and can't be exported", async ({ page }) => {
  await limitCanvasHeight(page, 100);
  await startExport(page);
  await expect(exportPane(page)).toContainText(
    "too large for this browser. Choose a narrower Margin.",
  );
  await expect(exportPane(page)).toContainText(/\d+ × \d+ pixels/);
  await expect(exportButton(page)).toBeDisabled();
});

test("a browser that throws past its canvas limit is treated as too large", async ({ page }) => {
  await page.evaluate(() => {
    CanvasRenderingContext2D.prototype.getImageData = () => {
      throw new DOMException("too large");
    };
  });
  await startExport(page);
  await expect(exportPane(page)).toContainText("too large for this browser");
});

test("a failed drawing says so, until an option changes", async ({ page }) => {
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (done) => done(null);
  });
  await startExport(page);
  await exportButton(page).click();
  const alert = exportPane(page).getByRole("alert");
  await expect(alert).toHaveText("Couldn't make the image. Try a smaller Size.");
  await chooseExportOption(page, "Size", "1×");
  await expect(alert).toBeHidden();
  await exportButton(page).click();
  await expect(alert).toHaveText("Couldn't make the image.");
});

test("a very tall Expanded image is drawn from top to bottom at the largest size offered", async ({
  page,
}) => {
  test.slow();
  const long = "A long story in a very short act. ".repeat(6);
  await source(page).fill(
    CROWDED.replace("at = 0.1 }", "at = 0.005 }").replace(
      /acts.tight = "[^"]*"/,
      `acts.tight = "${long}"`,
    ),
  );
  await startExport(page);
  await chooseExportOption(page, "Text", "Expanded");
  await exportOption(page, "Size").click();
  await page.getByRole("option", { disabled: false }).last().click();
  const { png, size } = await downloadExport(page);
  expect(size.height).toBeGreaterThan(16_000);

  // Only the two ends are decoded: a canvas for the whole file may be past the browser's limit.
  const inked = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const strip = 200;
    return [0, image.height - strip].map((top) => {
      const canvas = new OffscreenCanvas(image.width, strip);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no canvas");
      context.drawImage(image, 0, -top);
      const { data } = context.getImageData(0, 0, image.width, strip);
      let count = 0;
      for (let at = 0; at < data.length; at += 4) {
        if ([0, 1, 2].some((c) => Math.abs((data[c] ?? 0) - (data[at + c] ?? 0)) > 40)) count++;
      }
      return count;
    });
  }, png.toString("base64"));
  for (const count of inked) expect(count).toBeGreaterThan(100);
});

const CROWDED_IN_TWO_ALPHABETS = `meta.title = "Łódź"\n${CROWDED.replace("A long story in a long act", "Zażółć gęślą jaźń")}`;

test.describe("at two pixels per CSS pixel", () => {
  test.use({ deviceScaleFactor: PNG_SCALE });

  test("the file is what the preview shows, with the same margin on every side", async ({
    page,
  }) => {
    test.skip(isNarrow(page), "The whole preview only fits on a screen wider than a phone.");
    await page.setViewportSize({ width: 1600, height: 1600 });
    await source(page).fill(CROWDED_IN_TWO_ALPHABETS);
    await expect(title(page)).toHaveText("Łódź");
    await startExport(page);
    await zoomButton(page, "Fit").click();
    const { png, size } = await downloadExport(page);

    const top = await title(page).boundingBox();
    const bottom = await credit(page).boundingBox();
    if (!top || !bottom) throw new Error("the preview is not on screen");
    const clip = {
      x: top.x - MARGIN,
      y: top.y - MARGIN,
      width: size.width / PNG_SCALE,
      height: size.height / PNG_SCALE,
    };
    expect(Math.abs(top.width + 2 * MARGIN - clip.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(bottom.y + bottom.height - top.y + 2 * MARGIN - clip.height)).toBeLessThan(2);

    const preview = await page.screenshot({ clip });
    expect(await shareDiffering(page, png, preview)).toBeLessThan(0.01);
  });
});

test("the author's default text size doesn't change the image", async ({ page }) => {
  await source(page).fill(CROWDED);
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  const files = [];
  for (const fontSize of [16, 20]) {
    await page.addStyleTag({ content: `html { font-size: ${fontSize}px }` });
    await startExport(page);
    files.push(await downloadExport(page));
    await closeExport(page).click();
  }
  const [usual, large] = files;
  if (!usual || !large) throw new Error("two files expected");
  expect(large.size).toEqual(usual.size);
  expect(await shareDiffering(page, usual.png, large.png)).toBeLessThan(0.01);
});

test("the preview is centred with padding at Fit, and has no padding at Actual", async ({
  page,
}) => {
  await startExport(page);
  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  for (const width of isNarrow(page) ? [360] : [1280, 800]) {
    await page.setViewportSize({ width, height: 720 });
    await expect
      .poll(async () => {
        const pane = await roundedBox(diagramPane(page));
        const { left, right } = await roundedBox(title(page));
        return Math.abs(left - pane.left - (pane.right - right));
      })
      .toBeLessThanOrEqual(2);
  }
  const top = async () =>
    (await roundedBox(title(page))).top - (await roundedBox(diagramPane(page))).top;
  expect(await top()).toBeGreaterThan(MARGIN);
  await zoomButton(page, "Fit").click();
  await expect.poll(top).toBe(MARGIN);
});

test("a phone and a desktop give the same image size", async ({ page, browser, browserName }) => {
  test.skip(isNarrow(page), "This test opens its own phone.");
  const phone = await browser.newPage({
    viewport: { width: 360, height: 740 },
    deviceScaleFactor: 3,
    hasTouch: true,
    // Firefox can't pretend to be a phone.
    ...(browserName === "firefox" ? {} : { isMobile: true }),
  });
  await withoutNativeDialog(phone);
  await phone.goto("/");
  if (browserName === "chromium") {
    expect(await phone.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  }

  const sizes = [];
  for (const device of [page, phone]) {
    await loadTemplate(device, "Save the Cat");
    await expect(headerTitle(device)).toHaveText(/Save the Cat/);
    await startExport(device);
    sizes.push((await downloadExport(device)).size);
  }
  await phone.close();
  expect(sizes[1]).toEqual(sizes[0]);
});

test("exporting takes the place of the Source, and leaving brings everything back", async ({
  page,
}) => {
  const original = await source(page).inputValue();
  await source(page).press("x");
  await chooseView(page, "Diagram");
  await startExport(page);

  await expect(exportPane(page)).toBeFocused();
  await expect(source(page)).toBeHidden();
  await expect(fileButton(page)).toBeHidden();
  await expect(title(page)).toBeVisible({ visible: !isNarrow(page) });

  await closeExport(page).press("Enter");
  await expect(exportPane(page)).toBeHidden();
  await expect(fileButton(page)).toBeFocused();
  await expect(viewSelect(page)).toHaveText(/Diagram/);
  await expect(source(page)).toBeHidden();
  await expect(zoomButton(page, "Actual")).toBeVisible();

  await chooseView(page, "Source");
  await pressUndo(page);
  await expect(source(page)).toHaveValue(original);
});

test("a phone's View list switches between Export and Diagram", async ({ page }) => {
  test.skip(!isNarrow(page), "A wide screen shows both.");
  await startExport(page);
  await viewSelect(page).click();
  await expect(viewList(page)).toMatchAriaSnapshot(`
    - listbox:
      - /children: equal
      - option "Export" [selected]
      - option "Diagram"
  `);
  await page.keyboard.press("Escape");

  await fileNameField(page).fill("my-story");
  await chooseExportView(page, "Diagram");
  await expect(exportPane(page)).toBeHidden();
  await expect(title(page)).toBeVisible();
  await expect(closeExport(page)).toBeVisible();

  await chooseExportView(page, "Export");
  await expect(fileNameField(page)).toHaveValue("my-story");
  await expect(title(page)).toBeHidden();
});

test("choosing any View on a wide screen leaves export", async ({ page }) => {
  test.skip(isNarrow(page), "A phone's View list stays in export.");
  for (const view of ["Side by side", "Diagram"] as const) {
    await startExport(page);
    await expect(viewSelect(page)).toHaveText(/Export/);
    await chooseView(page, view);
    await expect(exportPane(page)).toBeHidden();
    await expect(viewSelect(page)).toHaveText(new RegExp(view));
    await expect(title(page)).toBeVisible();
  }
  await viewSelect(page).click();
  await expect(viewList(page).getByRole("option")).toHaveText([
    "Source",
    "Side by side",
    /Diagram/,
  ]);
});

test("the preview opens at Fit, and marks collapsed text without More", async ({ page }) => {
  await source(page).fill(CROWDED.replace("at = 0.1 }", "at = 0.01 }"));
  await chooseView(page, "Diagram");
  await expect(more(page, "Tight")).toBeVisible();
  await startExport(page);
  if (isNarrow(page)) await chooseExportView(page, "Diagram");

  await expect(more(page, "Tight")).toHaveCount(0);
  const label = await roundedBox(entry(page, "Tight"));
  const ellipsis = await roundedBox(diagramPane(page).getByText("…", { exact: true }));
  expect(ellipsis.top).toBeLessThan(label.bottom);
  expect(ellipsis.left).toBeGreaterThanOrEqual(label.right);
  await expect(credit(page)).toBeInViewport({ ratio: 0.99 });
  await zoomButton(page, "Fit").click();
  await expect(zoomButton(page, "Actual")).toBeVisible();

  await closeExport(page).click();
  await startExport(page);
  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  await expect(zoomButton(page, "Fit")).toBeVisible();
});

test("with errors, the Export pane says so and exports the last valid Diagram", async ({
  page,
}) => {
  await breakSource(page);
  await startExport(page);

  await expect(errorCount(page)).toBeHidden();
  await expect(errorNotice(page)).toHaveCount(1);
  await expect(exportPane(page)).toContainText("Showing last valid rendered diagram.");
  expect((await downloadExport(page)).name).toBe("star-wars-a-new-hope.png");

  await fixErrors(page).click();
  await expect(errorsPane(page)).toBeFocused();
  await expect(exportPane(page)).toBeHidden();
});

test("there is nothing to export without a valid Diagram", async ({ page }) => {
  await openFile(page, new URL("./fixtures/broken.toml", import.meta.url).pathname);
  await fileButton(page).click();
  await expect(menuItem(page, "Export diagram…")).toBeDisabled();
});

test("the File name field names the download, with one extension", async ({ page }) => {
  await startExport(page);
  await expect(fileNameField(page)).toHaveValue("star-wars-a-new-hope");
  await expect(fileNameField(page)).toHaveAccessibleDescription(".png");

  for (const typed of ["My-story", "My-story.PNG"]) {
    await fileNameField(page).fill(typed);
    expect((await downloadExport(page)).name).toMatch(/^My-story\.png$/i);
  }
});

test.describe("with a native save dialog", () => {
  test.beforeEach(async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Only Chromium has one.");
    await page.addInitScript(() => {
      const { toBlob } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        document.body.dataset["drawn"] = "yes";
        toBlob.apply(this, args);
      };
      Object.assign(window, {
        showSaveFilePicker: async ({ suggestedName }: { suggestedName: string }) => {
          const answer = prompt("Native dialog", suggestedName);
          if (answer === null) throw new DOMException("cancelled", "AbortError");
          const directory = await navigator.storage.getDirectory();
          return directory.getFileHandle(answer, { create: true });
        },
      });
    });
    await page.reload();
    await startExport(page);
  });

  test("Export asks for a file, then draws into it", async ({ page }) => {
    await expect(fileNameField(page)).toHaveCount(0);
    page.once("dialog", (dialog) => void dialog.accept(dialog.defaultValue()));
    await exportButton(page).click();

    await expect(async () => {
      const start = await page.evaluate(async () => {
        const directory = await navigator.storage.getDirectory();
        const file = await (await directory.getFileHandle("star-wars-a-new-hope.png")).getFile();
        return (await file.text()).slice(1, 4);
      });
      expect(start).toBe("PNG");
    }).toPass({ timeout: 5000 });
  });

  test("a PDF goes into the file that Export asks for", async ({ page }) => {
    await chooseExportOption(page, "Format", "PDF");
    page.once("dialog", (dialog) => void dialog.accept(dialog.defaultValue()));
    await exportButton(page).click();

    await expect(async () => {
      const start = await page.evaluate(async () => {
        const directory = await navigator.storage.getDirectory();
        const file = await (await directory.getFileHandle("star-wars-a-new-hope.pdf")).getFile();
        return (await file.text()).slice(0, 5);
      });
      expect(start).toBe("%PDF-");
    }).toPass({ timeout: 5000 });
  });

  test("cancelling doesn't draw or show an error, and the Export pane stays open", async ({
    page,
  }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    page.once("dialog", (dialog) => void dialog.dismiss());
    await exportButton(page).click();
    await page.waitForTimeout(500);

    await expect(page.locator("body")).not.toHaveAttribute("data-drawn");
    await expect(exportPane(page)).toBeVisible();
    expect(errors).toEqual([]);
  });
});

async function downloadPdf(page: Page) {
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  const file = await download;
  const data = new Uint8Array(await readFile(await file.path()));
  const pdf = await getDocument({ data }).promise;
  const first = await pdf.getPage(1);
  const { items } = await first.getTextContent();
  const { fnArray } = await first.getOperatorList();
  return {
    name: file.suggestedFilename(),
    pages: pdf.numPages,
    size: first.view.slice(2),
    images: fnArray.filter((operator) => operator === OPS.paintImageXObject).length,
    // Lines come apart, so compare with single spaces.
    text: items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " "),
  };
}

const times = (text: string, part: string) => text.split(part).length - 1;

test("a PDF is one page of the Diagram's size, with its text as text", async ({ page }) => {
  await source(page).fill(CROWDED_IN_TWO_ALPHABETS);
  await expect(headerTitle(page)).toHaveText("Łódź");
  await startExport(page);
  const png = await downloadExport(page);
  await chooseExportOption(page, "Format", "PDF");
  await expect(exportOption(page, "Size")).toHaveCount(0);
  const pdf = await downloadPdf(page);

  // WebKit spells accented letters as two characters.
  expect(pdf.name.normalize("NFC")).toBe("łódź.pdf");
  expect(pdf.pages).toBe(1);
  expect(pdf.images).toBe(0);
  // Rounded up to 12 points, so viewers at common zooms end the page on a whole pixel.
  for (const [side, pixels] of [png.size.width, png.size.height].entries()) {
    expect(pdf.size[side]).toBe(Math.ceil(((pixels / PNG_SCALE) * 0.75) / 12) * 12);
  }
  for (const once of ["Łódź", "Tight", "Roomy", "Made with d4.chuangcaleb.com"]) {
    expect(times(pdf.text, once)).toBe(1);
  }
  expect(pdf.text).toContain("Zażółć gęślą jaźń");
  expect(pdf.text).toContain("…");
});

test("a PDF follows the Text and Title options", async ({ page }) => {
  await source(page).fill(CROWDED);
  await startExport(page);
  await chooseExportOption(page, "Format", "PDF");
  const collapsed = await downloadPdf(page);
  expect(times(collapsed.text, "short act")).toBeLessThan(20);

  await chooseExportOption(page, "Text", "Expanded");
  const expanded = await downloadPdf(page);
  expect(times(expanded.text, "short act")).toBe(20);
  expect(expanded.text).not.toContain("…");
});

test("a PDF draws what its font lacks as a picture", async ({ page }) => {
  await source(page).fill(CROWDED.replace("A long story in a long act", "漢字 🎬"));
  await startExport(page);
  await chooseExportOption(page, "Format", "PDF");
  const pdf = await downloadPdf(page);
  expect(pdf.images).toBeGreaterThan(0);
  expect(pdf.text).toContain("Roomy");
});

test("the Diagram has no style that the PDF export would leave out", async ({ page }) => {
  await startExport(page);
  if (isNarrow(page)) await chooseExportView(page, "Diagram");
  const leftOut = await preview(page).evaluate((sheet) => {
    // `pdfFile.ts` draws text, backgrounds, top and bottom borders and round dots.
    const unused = {
      "background-image": "none",
      "border-left-width": "0px",
      "border-right-width": "0px",
      "box-shadow": "none",
      "letter-spacing": "normal",
      opacity: "1",
      "outline-style": "none",
      "text-decoration-line": "none",
      "text-shadow": "none",
      "text-transform": "none",
    };
    const painted = [sheet, ...sheet.querySelectorAll("*")].filter((element) =>
      element.checkVisibility({ visibilityProperty: true }),
    );
    return painted.flatMap((element) =>
      [null, "::before", "::after"].flatMap((pseudo) => {
        const style = getComputedStyle(element, pseudo);
        if (pseudo) return style.content === "none" ? [] : [`${element.tagName}${pseudo}`];
        return Object.entries(unused)
          .filter(([property, value]) => style.getPropertyValue(property) !== value)
          .map(([property]) => `${element.tagName} ${property}`);
      }),
    );
  });
  expect(leftOut, "teach src/export/pdfFile.ts to draw these").toEqual([]);
});
