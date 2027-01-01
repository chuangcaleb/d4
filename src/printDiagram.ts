import { drawPng } from "./drawExport";
import styles from "./printDiagram.module.css";

let discardLast: (() => void) | undefined;

/** Takes away what was last printed, and gives the page its own title back. */
export function discardPrintout() {
  discardLast?.();
  discardLast = undefined;
}

/**
 * Asks the browser to print the Diagram alone. It goes in as one image, so the page can shrink it
 * to fit without splitting an Interval. The image is the PNG, not its SVG, which WebKit can't shrink.
 * It stays until `discardPrintout`, because phones can fire `afterprint` before drawing the preview.
 */
export async function printDiagram(sheet: HTMLElement, name: string) {
  const png = await drawPng(sheet);
  const image = new Image();
  image.src = URL.createObjectURL(png);
  image.alt = "Diagram";
  await image.decode();
  // The author left export while it was drawing.
  if (!sheet.isConnected) return;

  discardPrintout();
  const printout = document.createElement("div");
  printout.className = styles.printout ?? "";
  printout.append(image);
  document.body.append(printout);
  const pageTitle = document.title;
  // The print job takes its suggested name from the page's title.
  document.title = name;
  discardLast = () => {
    printout.remove();
    URL.revokeObjectURL(image.src);
    document.title = pageTitle;
  };
  window.print();
}
