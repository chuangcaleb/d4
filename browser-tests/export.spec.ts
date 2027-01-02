import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import {
  breakSource,
  chooseExportView,
  chooseFormat,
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
  exportPane,
  fileButton,
  fileNameField,
  fixErrors,
  formatSelect,
  headerTitle,
  isNarrow,
  loadTemplate,
  menuItem,
  more,
  openFile,
  pressUndo,
  roundedBox,
  source,
  startExport,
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

async function downloadExport(page: Page) {
  const download = page.waitForEvent("download");
  await exportButton(page).click();
  const file = await download;
  const png = await readFile(await file.path());
  const size = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
  return { name: file.suggestedFilename(), png, size };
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

  test("a PDF goes to the print dialog, named from the title", async ({ page }) => {
    await chooseFormat(page, "PDF");
    await recordPrinting(page);
    page.on("dialog", () => {
      throw new Error("no file to pick");
    });
    await exportButton(page).click();
    await expect(askedToPrint(page)).toHaveAttribute("data-printed", "star-wars-a-new-hope");
    await expect(fileNameField(page)).toHaveCount(0);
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

/** Tests cannot drive print dialog, so this counts each call and keeps the title. */
const recordPrinting = (page: Page) =>
  page.evaluate(() => {
    window.print = () => {
      document.body.dataset["prints"] = String(Number(document.body.dataset["prints"] ?? 0) + 1);
      document.body.dataset["printed"] = document.title;
    };
  });

const askedToPrint = (page: Page) => page.locator("body[data-printed]");

const printout = (page: Page) => page.getByRole("img", { name: "Diagram", exact: true });

test("a PDF export asks to print the Diagram alone, and leaves the Export pane as it was", async ({
  page,
}) => {
  await startExport(page);
  await chooseFormat(page, "PDF");
  await recordPrinting(page);
  const title = await page.title();
  await exportButton(page).click();
  await expect(askedToPrint(page)).toHaveAttribute("data-printed", "star-wars-a-new-hope");

  await expect(printout(page)).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(printout(page)).toBeVisible();
  await expect(exportPane(page)).toBeHidden();
  await expect(headerTitle(page)).toBeHidden();
  await expect(credit(page)).toBeHidden();
  // WebKit prints a blank page when nothing gives the document a height.
  expect(await page.evaluate(() => document.body.getBoundingClientRect().height)).toBeGreaterThan(
    0,
  );

  await page.emulateMedia({ media: "screen" });
  await expect(formatSelect(page)).toHaveText(/PDF/);
  await expect(fileNameField(page)).toHaveValue("star-wars-a-new-hope");

  // Phones can say they've finished printing before the preview is drawn.
  await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  await page.emulateMedia({ media: "print" });
  await expect(printout(page)).toBeVisible();

  await page.emulateMedia({ media: "screen" });
  await closeExport(page).click();
  await expect(page.locator("img")).toHaveCount(0);
  expect(await page.title()).toBe(title);
});

test("clicking Export twice asks to print once", async ({ page }) => {
  await startExport(page);
  await chooseFormat(page, "PDF");
  await recordPrinting(page);
  await exportButton(page).dblclick();
  await expect(askedToPrint(page)).toBeAttached();
  await page.waitForTimeout(500);
  await expect(page.locator("body")).toHaveAttribute("data-prints", "1");
});

test("the File name field names the print job", async ({ page }) => {
  await startExport(page);
  await chooseFormat(page, "PDF");
  await expect(fileNameField(page)).toHaveAccessibleDescription(".pdf");
  await fileNameField(page).fill("My-story.pdf");
  await recordPrinting(page);
  await exportButton(page).click();
  await expect(askedToPrint(page)).toHaveAttribute("data-printed", "My-story");
});

test("a tall Diagram prints on one page of its own size", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium can make a PDF.");
  await loadTemplate(page, "Save the Cat");
  await expect(headerTitle(page)).toHaveText(/Save the Cat/);
  await startExport(page);
  await chooseFormat(page, "PDF");
  await recordPrinting(page);
  await exportButton(page).click();
  await expect(askedToPrint(page)).toBeAttached();

  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  expect(pdf.toString("latin1")).toMatch(/\/Subtype\s*\/Image/);

  // The file is drawn at twice the Diagram's size, and a PDF measures in points: 3/4 of a pixel.
  const image = await page
    .locator('img[alt="Diagram"]')
    .evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]);
  const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf.toString("latin1"));
  for (const [side, pixels] of image.entries()) {
    expect(Math.abs(Number(box?.[side + 1]) - (pixels / PNG_SCALE) * 0.75)).toBeLessThan(1);
  }
});
