import { drawPng } from "./drawExport";
import styles from "./printDiagram.module.css";

let finishLastPrint: (() => void) | undefined;

/**
 * Asks the browser to print the Diagram alone. It goes in as one image, so the page can shrink it
 * to fit without splitting an Interval. The image is the PNG, not its SVG, which WebKit can't shrink.
 */
export async function printDiagram(sheet: HTMLElement, name: string) {
  const png = await drawPng(sheet);
  const image = new Image();
  image.src = URL.createObjectURL(png);
  image.alt = "Diagram";
  await image.decode();

  // A browser that never said it finished printing still has the last one here.
  finishLastPrint?.();
  const printout = document.createElement("div");
  printout.className = styles.printout ?? "";
  printout.append(image);
  document.body.append(printout);
  const pageTitle = document.title;
  // The print job takes its suggested name from the page's title.
  document.title = name;
  const finish = () => {
    removeEventListener("afterprint", finish);
    printout.remove();
    URL.revokeObjectURL(image.src);
    document.title = pageTitle;
    finishLastPrint = undefined;
  };
  finishLastPrint = finish;
  addEventListener("afterprint", finish);
  window.print();
}
