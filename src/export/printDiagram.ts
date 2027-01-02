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
export async function printDiagram(sheet: HTMLElement, name: string, scale: number, png: Blob) {
  const image = new Image();
  image.src = URL.createObjectURL(png);
  image.alt = "Diagram";
  await image.decode();
  // The author left export while it was drawing.
  if (!sheet.isConnected) return URL.revokeObjectURL(image.src);

  discardPrintout();
  const printout = document.createElement("div");
  printout.className = styles.printout ?? "";
  // A page of the Diagram's size, so no white paper around it. WebKit ignores this.
  const page = document.createElement("style");
  page.textContent = `@page { size: ${image.naturalWidth / scale}px ${image.naturalHeight / scale}px; margin: 0; }`;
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
