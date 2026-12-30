import { expect, test } from "@playwright/test";
import { fileButton, menu } from "./web-editor";

test("Courier Prime is served by the site, and nothing comes from another host", async ({
  page,
  baseURL,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));

  await page.goto("/");
  await fileButton(page).click();
  await expect(menu(page)).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts]
          .filter((face) => face.status === "loaded")
          .map((face) => face.family.replaceAll('"', ""));
      }),
    )
    .toContain("Courier Prime");
  const elsewhere = requested.filter(
    (url) => /^https?:/.test(url) && !url.startsWith(`${baseURL}`),
  );
  expect(elsewhere).toEqual([]);
});

test("the site serves the font's copyright notice and licence", async ({ request }) => {
  const licence = await (await request.get("/fonts/courier-prime/OFL.txt")).text();

  expect(licence).toContain("Copyright 2015 The Courier Prime Project Authors");
  expect(licence).toContain("SIL OPEN FONT LICENSE Version 1.1");
  expect(licence).toContain("OTHER DEALINGS IN THE FONT SOFTWARE.");
});

test("the component gallery is not deployed", async ({ page }) => {
  await page.goto("/gallery.html");

  // The preview server answers unknown paths with the editor. Wait for it, so the page has rendered.
  await expect(fileButton(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Component gallery" })).toHaveCount(0);
});
