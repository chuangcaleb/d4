import { sheetStyles } from "./drawExport";
import linkCss from "../design-system/LinkButton.module.css?inline";
import pageCss from "./htmlPage.css?inline";

/** The sheet as one page that needs no scripts and no other file. */
export async function htmlPage(sheet: HTMLElement, title: string): Promise<Blob> {
  await document.fonts.ready;
  const page = document.implementation.createHTMLDocument("");
  const root = page.documentElement;
  root.lang = document.documentElement.lang;
  const { colorScheme } = sheet.dataset;
  if (colorScheme) root.dataset["colorScheme"] = colorScheme;

  // The charset goes first: browsers look for it only near the start, before the fonts.
  page.head.innerHTML = `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`;
  const heading = page.createElement("title");
  heading.textContent = title;
  const style = page.createElement("style");
  style.textContent = [await sheetStyles(), linkCss, pageCss].join("\n");
  page.head.append(heading, style);

  const main = page.createElement("main");
  main.append(page.importNode(sheet, true));
  // The author may have opened one in the preview.
  for (const details of main.querySelectorAll("details")) details.removeAttribute("open");
  page.body.append(main);

  return new Blob([`<!doctype html>\n${root.outerHTML}`], { type: "text/html" });
}
