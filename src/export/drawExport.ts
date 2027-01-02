import { releaseCanvas } from "./canvasLimits";
import baseCss from "../design-system/base.css?inline";
import fontCss from "../design-system/font.css?inline";
import variablesCss from "../design-system/variables.css?inline";
import sheetCss from "./ExportSheet.module.css?inline";
import diagramCss from "../TimelineDiagram.module.css?inline";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const FIXED_ROOT_FONT_SIZE = "16px";
const FONT_URL = /url\(["']?([^"')]+\.woff2)["']?\)/g;

export async function drawImage(
  sheet: HTMLElement,
  mimeType: string,
  scale: number,
): Promise<Blob> {
  const { svg, width, height } = await drawSvg(sheet);
  const image = new Image(width, height);
  // Chromium refuses to export a canvas that drew HTML from a blob URL.
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`cannot draw an image of ${canvas.width} by ${canvas.height} pixels`));
      releaseCanvas(canvas);
    }, mimeType);
  });
}

async function drawSvg(sheet: HTMLElement) {
  await document.fonts.ready;

  const { width, height } = measure(sheet);
  const copy = document.importNode(sheet, true);
  copy.style.width = `${width}px`;
  copy.style.height = `${height}px`;

  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.style.fontSize = FIXED_ROOT_FONT_SIZE;
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  const style = document.createElementNS(SVG_NAMESPACE, "style");
  style.textContent = [baseCss, variablesCss, await embedFonts(fontCss), diagramCss, sheetCss].join(
    "\n",
  );
  const html = document.createElementNS(SVG_NAMESPACE, "foreignObject");
  html.setAttribute("width", "100%");
  html.setAttribute("height", "100%");
  html.append(copy);
  svg.append(style, html);
  return { svg: new XMLSerializer().serializeToString(svg), width, height };
}

/** Lays the page out as the file does, whatever the author's default text size. */
export function withFixedFontSize<Result>(read: () => Result): Result {
  const root = document.documentElement;
  const authorsFontSize = root.style.fontSize;
  root.style.fontSize = FIXED_ROOT_FONT_SIZE;
  try {
    return read();
  } finally {
    root.style.fontSize = authorsFontSize;
  }
}

/** The sheet's size in the file, in CSS pixels. */
export function measure(sheet: HTMLElement) {
  return withFixedFontSize(() => {
    // The layout size, which the zoom doesn't change.
    const layout = getComputedStyle(sheet);
    const width = Math.ceil(parseFloat(layout.width));
    const height = Math.ceil(parseFloat(layout.height));
    return { width, height };
  });
}

async function embedFonts(css: string) {
  const urls = [...css.matchAll(FONT_URL)].map(([, url = ""]) => url);
  const fonts = await Promise.all(urls.map(dataUrl));
  return urls.reduce((text, url, index) => text.replace(url, fonts[index] ?? ""), css);
}

export async function dataUrl(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const file = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}
