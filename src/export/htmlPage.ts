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

  // Browsers look for the charset only near the start.
  page.head.innerHTML = `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">`;
  const titleElement = page.createElement("title");
  titleElement.textContent = title;
  const style = page.createElement("style");
  style.textContent = [await sheetStyles(), linkCss, pageCss].join("\n");
  page.head.append(titleElement, style);

  const main = page.createElement("main");
  main.append(page.importNode(sheet, true));
  // The author may have opened an Entry in the preview.
  for (const details of main.querySelectorAll("details")) details.removeAttribute("open");
  page.body.append(main);

  return new Blob([`<!doctype html>\n${root.outerHTML}`], { type: "text/html" });
}
