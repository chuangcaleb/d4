import baseCss from "./design-system/base.css?inline";
import fontCss from "./design-system/font.css?inline";
import variablesCss from "./design-system/variables.css?inline";
import sheetCss from "./ExportSheet.module.css?inline";
import diagramCss from "./TimelineDiagram.module.css?inline";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
export const PNG_SCALE = 2;
const FIXED_ROOT_FONT_SIZE = "16px";
const FONT_URL = /url\(["']?([^"')]+\.woff2)["']?\)/g;

export async function drawPng(sheet: HTMLElement): Promise<Blob> {
  const { svg, width, height } = await drawSvg(sheet);
  const image = new Image(width, height);
  // Chromium refuses to export a canvas that drew HTML from a blob URL.
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = width * PNG_SCALE;
  canvas.height = height * PNG_SCALE;
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((png) => {
      if (png) resolve(png);
      else reject(new Error(`cannot draw a PNG of ${canvas.width} by ${canvas.height} pixels`));
    }, "image/png");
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
  svg.dataset["colorScheme"] = matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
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

function measure(sheet: HTMLElement) {
  const root = document.documentElement;
  const authorsFontSize = root.style.fontSize;
  root.style.fontSize = FIXED_ROOT_FONT_SIZE;
  // The layout size, which the zoom doesn't change.
  const layout = getComputedStyle(sheet);
  const width = Math.ceil(parseFloat(layout.width));
  const height = Math.ceil(parseFloat(layout.height));
  root.style.fontSize = authorsFontSize;
  return { width, height };
}

async function embedFonts(css: string) {
  const urls = [...css.matchAll(FONT_URL)].map(([, url = ""]) => url);
  const fonts = await Promise.all(urls.map(dataUrl));
  return urls.reduce((text, url, index) => text.replace(url, fonts[index] ?? ""), css);
}

async function dataUrl(url: string) {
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
