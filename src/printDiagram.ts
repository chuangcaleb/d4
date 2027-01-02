import { drawPng, PNG_SCALE } from "./drawExport";
import styles from "./printDiagram.module.css";

let discardLast: (() => void) | undefined;

/** Removes the last printout and restores the page title. */
export function discardPrintout() {
  discardLast?.();
  discardLast = undefined;
}

/**
 * Prints the Diagram alone, as one image so it scales to a page unsplit. PNG, because WebKit can't
 * shrink the SVG. Not removed on `afterprint`, which phones can fire before drawing the preview.
 */
export async function printDiagram(sheet: HTMLElement, name: string) {
  const png = await drawPng(sheet);
  const image = new Image();
  image.src = URL.createObjectURL(png);
  image.alt = "Diagram";
  await image.decode();
  // The author left export while it was drawing.
  if (!sheet.isConnected) return URL.revokeObjectURL(image.src);

  discardPrintout();
  const printout = document.createElement("div");
  printout.className = styles.printout ?? "";
  // Page of the Diagram's size, so no white paper around it.
  const page = document.createElement("style");
  page.textContent = `@page { size: ${image.naturalWidth / PNG_SCALE}px ${image.naturalHeight / PNG_SCALE}px; margin: 0; }`;
  printout.append(page, image);
  document.body.append(printout);
  const pageTitle = document.title;
  // The browser names the print job after the page title.
  document.title = name;
  discardLast = () => {
    printout.remove();
    URL.revokeObjectURL(image.src);
    document.title = pageTitle;
  };
  window.print();
}
