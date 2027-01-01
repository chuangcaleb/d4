import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  chooseView,
  credit,
  CROWDED,
  diagramPane,
  entry,
  headerTitle,
  isNarrow,
  lane,
  laneHeadings,
  less,
  loadTemplate,
  more,
  offeredViews,
  roundedBox,
  showDiagram,
  source,
  sourcePane,
  title,
} from "./web-editor";

const STARTER_TITLE = "Star Wars: A New Hope";
const UNTITLED = `
version = 1
kind = "timeline"
[shape.acts]
type = "interval"
entries.one = { at = 0, label = "Opening" }
`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the header's title is the only h1 in every view, seen or not", async ({ page }) => {
  for (const view of offeredViews(page)) {
    await chooseView(page, view);
    await expect(headerTitle(page)).toHaveText(STARTER_TITLE);
  }

  const { left, right } = await roundedBox(headerTitle(page));
  if (isNarrow(page)) expect(right - left).toBeLessThanOrEqual(1);
  else expect(right - left).toBeGreaterThan(100);
});

test("the diagram's headings go from title to Lanes to Entries", async ({ page }) => {
  await showDiagram(page);

  await expect(title(page)).toHaveText(STARTER_TITLE);
  await expect(lane(page, "Moments")).toBeVisible();
  await expect(entry(page, "Hook")).toBeVisible();
});

test("a timeline without a title is untitled in the header only", async ({ page }) => {
  await source(page).fill(UNTITLED);
  await showDiagram(page);

  await expect(entry(page, "Opening")).toBeVisible();
  await expect(headerTitle(page)).toHaveText("Untitled timeline");
  await expect(title(page)).toHaveCount(0);
});

/** The colour an author sees behind an element. */
const surface = (locator: Locator) =>
  locator.evaluate((element) => {
    let behind: Element | null = element;
    while (behind && getComputedStyle(behind).backgroundColor === "rgba(0, 0, 0, 0)") {
      behind = behind.parentElement;
    }
    return behind && getComputedStyle(behind).backgroundColor;
  });

const surfaces = {
  light: { source: "rgb(255, 255, 255)", diagram: "rgb(207, 226, 240)" },
  dark: { source: "rgb(44, 57, 60)", diagram: "rgb(38, 62, 80)" },
} as const;

for (const colorScheme of ["light", "dark"] as const) {
  test(`each pane has its own surface in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });

    expect(await surface(source(page))).toBe(surfaces[colorScheme].source);
    await showDiagram(page);
    expect(await surface(diagramPane(page))).toBe(surfaces[colorScheme].diagram);
  });
}

test("panes stay equally wide with long source lines, whatever the gap", async ({ page }) => {
  test.skip(isNarrow(page), "one pane at a time");
  await source(page).fill(`# ${"long ".repeat(200)}`);

  const expectGap = async (gap: number) => {
    const left = await roundedBox(sourcePane(page));
    const right = await roundedBox(diagramPane(page));
    expect(right.left - left.right).toBe(gap);
    expect(right.right - right.left).toBe(left.right - left.left);
    // The gap is only between panes: they still reach the window's edges.
    expect([left.left, right.right, left.bottom, right.bottom]).toEqual([0, 1280, 720, 720]);
  };

  await expectGap(0);
  await page.addStyleTag({ content: ":root { --d4-pane-gap: 20px; }" });
  await expectGap(20);
});

/** Lane widths in characters of the diagram's font. */
async function laneWidths(page: Page) {
  return laneHeadings(page).evaluateAll((headings) =>
    headings.map((heading) => {
      const ruler = document.createElement("div");
      ruler.style.cssText = "position: absolute; inline-size: 100ch";
      heading.nextElementSibling?.append(ruler);
      const ch = ruler.getBoundingClientRect().width / 100;
      ruler.remove();
      return Math.round(heading.getBoundingClientRect().width / ch);
    }),
  );
}

test("Lanes are 32 to 42 characters wide, and scroll sideways when they don't fit", async ({
  page,
}) => {
  await loadTemplate(page, "Save the Cat");
  await chooseView(page, "Diagram");
  const pane = diagramPane(page);
  const hidden = () => pane.evaluate((element) => element.scrollWidth - element.clientWidth);

  if (isNarrow(page)) {
    expect(await laneWidths(page)).toEqual([32, 32, 32]);
    expect(await hidden()).toBeGreaterThan(100);
    await pane.evaluate((element) => element.scrollTo({ left: element.scrollWidth }));
    const lastLane = await roundedBox(laneHeadings(page).last());
    expect((await roundedBox(pane)).right - lastLane.right).toBe(24);
  } else {
    expect(await hidden()).toBe(0);
    await page.setViewportSize({ width: 2400, height: 720 });
    expect(await laneWidths(page)).toEqual([42, 42, 42]);
  }
});

test("the credit is centred on the Lanes, not the pane", async ({ page }) => {
  await loadTemplate(page, "Save the Cat");
  await chooseView(page, "Diagram");
  // A narrow screen is already narrower than the Lanes; this leaves space beside them.
  if (!isNarrow(page)) await page.setViewportSize({ width: 2400, height: 720 });

  const first = await roundedBox(laneHeadings(page).first());
  const last = await roundedBox(laneHeadings(page).last());
  const textCentre = await credit(page).evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { left, width } = range.getBoundingClientRect();
    return left + width / 2;
  });
  expect(Math.abs(textCentre - (first.left + last.right) / 2)).toBeLessThanOrEqual(1);
});

test("only panes scroll, never the page", async ({ page }) => {
  for (const view of offeredViews(page)) {
    await chooseView(page, view);
    const pane = view === "Diagram" ? diagramPane(page) : source(page);
    // The source scrolls inside a container of its own.
    const scrolled = () =>
      pane.evaluate((element) => {
        let top = 0;
        for (let box: Element | null = element; box; box = box.parentElement) top += box.scrollTop;
        return top;
      });
    await pane.hover({ position: { x: 100, y: 100 } });
    await page.mouse.wheel(300, 5000);
    await page.mouse.wheel(300, 5000);
    await expect.poll(scrolled, view).toBeGreaterThan(0);

    expect(
      await page.evaluate(() => {
        const root = document.documentElement;
        window.scrollTo(1000, 1000);
        return [scrollX, scrollY, root.scrollWidth - innerWidth, root.scrollHeight - innerHeight];
      }),
    ).toEqual([0, 0, 0, 0]);
  }
});

const textFitProblems = (page: Page) =>
  diagramPane(page)
    .getByRole("listitem")
    .evaluateAll((items) => {
      if (items.length === 0) return ["no Entries"];
      return items.flatMap((item) => {
        const problems: string[] = [];
        const texts = [...item.querySelectorAll("p")];
        for (const text of texts) {
          const control = text.parentElement?.querySelector("summary");
          const isCut = text.scrollHeight > text.clientHeight + 1;
          if (isCut && control?.checkVisibility({ visibilityProperty: true }) !== true) {
            problems.push(`cut without More: ${text.textContent}`);
          }
        }
        const last = texts.at(-1)?.getBoundingClientRect().bottom ?? 0;
        const isInterval = item.closest("section")?.dataset["type"] === "interval";
        const next = item.nextElementSibling?.querySelector("h4")?.getBoundingClientRect().top;
        if (next !== undefined && last > next + 1) problems.push(`overlaps: ${item.textContent}`);
        if (isInterval && last > item.getBoundingClientRect().bottom + 1) {
          problems.push(`spills over: ${item.textContent}`);
        }
        return problems;
      });
    });

for (const template of ["Story Circle", "Save the Cat"] as const) {
  test(`${template}'s text fits its Entries at every size`, async ({ page }) => {
    test.skip(isNarrow(page), "it sets its own widths");
    await loadTemplate(page, template);
    await chooseView(page, "Diagram");
    for (const size of [360, 767, 768, 1280, 2400]) {
      await page.setViewportSize({ width: size, height: 740 });
      await expect.poll(() => textFitProblems(page), `at ${size}px`).toEqual([]);
    }
  });
}

test("text still fits when the font arrives late", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/*.woff2", async (route) => {
    await held;
    await route.continue();
  });
  // A much narrower stand-in, so the real font needs more lines.
  await page.addInitScript(() => {
    addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty(
        "--d4-font-ui",
        '"Courier Prime", "Arial Narrow", Arial, sans-serif',
      );
    });
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await source(page).fill(CROWDED);
  await chooseView(page, "Diagram");
  await expect(entry(page, "Roomy")).toBeVisible();

  release();
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => textFitProblems(page)).toEqual([]);
});

test("More shows an Entry's whole text, and Less cuts it again", async ({ page }) => {
  await source(page).fill(CROWDED);
  await chooseView(page, "Diagram");
  await expect(more(page, "Tight")).toBeVisible();
  const text = entry(page, "Tight").locator("xpath=../following-sibling::p");
  const cutBy = () => text.evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(await cutBy()).toBeGreaterThan(1);

  await more(page, "Tight").click();
  await expect(less(page, "Tight")).toBeVisible();
  expect(await cutBy()).toBeLessThanOrEqual(1);

  await less(page, "Tight").click();
  expect(await cutBy()).toBeGreaterThan(1);
});

test("More and Less work from the keyboard, with names that include the Label", async ({
  page,
}) => {
  await source(page).fill(CROWDED);
  await chooseView(page, "Diagram");
  await more(page, "Tight").focus();
  for (const key of ["Enter", "Space", "Escape"]) {
    await page.keyboard.press("Enter");
    await expect(less(page, "Tight"), `before ${key}`).toBeFocused();
    await expect(less(page, "Tight")).toHaveAccessibleName("Less: Tight");

    await page.keyboard.press(key);
    await expect(more(page, "Tight"), `after ${key}`).toBeFocused();
    await expect(more(page, "Tight")).toHaveAccessibleName("More: Tight");
  }
  await page.keyboard.press("Space");
  await expect(less(page, "Tight")).toBeVisible();
});

test("opening an Entry closes only the others in its block", async ({ page }) => {
  const text = "A long story in a short space. ".repeat(20);
  await source(page).fill(`
version = 1
kind = "timeline"
[shape.acts]
type = "interval"
entries.start = { at = 0 }
entries.rest = { at = 0.1 }
[shape.beats]
type = "point"
entries.first = { at = 0 }
entries.second = { at = 0.01 }
entries.third = { at = 0.2 }
[data]
acts.start = "${text}"
beats.first = "${text}"
beats.second = "${text}"
`);
  await chooseView(page, "Diagram");
  await more(page, "Start").click();
  await more(page, "First").click();
  await more(page, "Second").click();
  await expect(less(page, "Second")).toBeVisible();
  await expect(more(page, "First")).toBeVisible();
  await expect(less(page, "Start")).toBeVisible();
});

test("a long label leaves More on one line", async ({ page }) => {
  const label = "A very long label that goes on and on ".repeat(3).trim();
  await source(page).fill(
    CROWDED.replace("tight = { at = 0 }", `tight = { at = 0, label = "${label}" }`),
  );
  await chooseView(page, "Diagram");
  const lines = await more(page, label).evaluate(
    (button) =>
      button.getBoundingClientRect().height / parseFloat(getComputedStyle(button).lineHeight),
  );
  expect(lines).toBeLessThan(1.5);
});

const entryTextSize = (page: Page) =>
  entry(page, "Hook").evaluate((element) => getComputedStyle(element).fontSize);

test("diagram text is 14px with a mouse", async ({ page }) => {
  await showDiagram(page);
  expect(await entryTextSize(page)).toBe("14px");
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("diagram text is 16px", async ({ page }) => {
    await showDiagram(page);
    expect(await entryTextSize(page)).toBe("16px");
  });
});
