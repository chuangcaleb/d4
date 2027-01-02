import { jsPDF } from "jspdf";
import { dataUrl, withFixedFontSize } from "./drawExport";

const FONT = "Courier Prime";
/** The longest page side that PDF readers accept, in points. */
const MAX_SIDE = 14400;
const ITALIC_SLANT = 0.21;
/** Courier Prime's characters are all this wide, as a share of the font size. */
const ADVANCE = 0.6;
const PICTURE_SCALE = 4;
/** Page sides are multiples of this, so viewers at common zooms end the page on a whole pixel. */
const PAGE_STEP = 12;

type Colour = [number, number, number];
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Shape extends Box {
  colour: Colour;
  isRound: boolean;
}
interface Line {
  /** Each character where the browser put it. */
  characters: { text: string; x: number; width: number }[];
  y: number;
  height: number;
  colour: Colour;
  style: { size: number; isBold: boolean; isItalic: boolean; css: string };
}

/** Redraws the sheet as a one-page PDF of its own size, with real text. */
export async function pdfFile(sheet: HTMLElement): Promise<Blob> {
  await document.fonts.ready;
  const { scale, page, shapes, lines } = withFixedFontSize(() => read(sheet));

  const doc = new jsPDF({
    unit: "pt",
    format: [page.width, page.height],
    orientation: page.width > page.height ? "landscape" : "portrait",
    compress: true,
  });
  for (const weight of [400, 700] as const) {
    const file = `courier-prime-${weight}.ttf`;
    const [, base64 = ""] = (await dataUrl(`/fonts/courier-prime/${file}`)).split(",");
    doc.addFileToVFS(file, base64);
    doc.addFont(file, FONT, weight === 700 ? "bold" : "normal");
  }

  for (const { x, y, width, height, colour, isRound } of shapes) {
    doc.setFillColor(...colour);
    if (isRound) {
      const radius = { x: (width / 2) * scale, y: (height / 2) * scale };
      doc.ellipse(x * scale + radius.x, y * scale + radius.y, radius.x, radius.y, "F");
    } else doc.rect(x * scale, y * scale, width * scale, height * scale, "F");
  }
  for (const line of lines) drawLine(doc, line, scale);
  return doc.output("blob");
}

function drawLine(doc: jsPDF, line: Line, scale: number) {
  const { style, colour, height } = line;
  doc.setFont(FONT, style.isBold ? "bold" : "normal");
  doc.setFontSize(style.size * scale);
  doc.setTextColor(...colour);
  const isInFont = (character: string) =>
    doc.getFont().metadata.characterToGlyph(character.codePointAt(0)) !== 0;

  const runs: { isText: boolean; text: string; x: number; end: number }[] = [];
  for (const { text, x, width } of line.characters) {
    const isText = isInFont(text);
    const last = runs.at(-1);
    if (last?.isText === isText) {
      last.text += text;
      last.end = x + width;
    } else runs.push({ isText, text, x, end: x + width });
  }

  const canvas = document.createElement("canvas").getContext("2d");
  if (!canvas) throw new Error("cannot draw on a canvas");
  canvas.font = style.css;
  const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = canvas.measureText("x");
  const ascent = (up / (up + down)) * height;

  for (const { isText, text, x, end } of runs) {
    if (isText) {
      const baseline = (line.y + ascent) * scale;
      // The slant also shifts by the height above the page's foot, so take that back.
      const shift = style.isItalic
        ? ITALIC_SLANT * (doc.internal.pageSize.getHeight() - baseline)
        : 0;
      doc.text(text, x * scale - shift, baseline, {
        ...(style.isItalic && { angle: doc.Matrix(1, 0, ITALIC_SLANT, 1, 0, 0) }),
      });
    } else {
      // The browser draws these with a system font, which can't be embedded.
      const picture = drawPicture(text, line, end - x, ascent);
      doc.addImage(picture, "PNG", x * scale, line.y * scale, (end - x) * scale, height * scale);
    }
  }
}

function drawPicture(text: string, { style, colour, height }: Line, width: number, ascent: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * PICTURE_SCALE);
  canvas.height = Math.ceil(height * PICTURE_SCALE);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("cannot draw on a canvas");
  context.scale(PICTURE_SCALE, PICTURE_SCALE);
  context.font = style.css;
  context.fillStyle = `rgb(${colour.join()})`;
  context.fillText(text, 0, ascent, width);
  return canvas.toDataURL("image/png");
}

/** What the browser painted, in CSS pixels from the page's top left. */
function read(sheet: HTMLElement) {
  // A phone hides the pane behind the Export pane. Descendants keep their own visibility.
  sheet.style.visibility = "visible";
  const width = Math.ceil(parseFloat(getComputedStyle(sheet).width));
  const height = Math.ceil(parseFloat(getComputedStyle(sheet).height));
  /** Points for each CSS pixel. */
  const scale = Math.min(0.75, MAX_SIDE / Math.max(width, height));
  const pageSide = (side: number) => Math.ceil((side * scale) / PAGE_STEP) * PAGE_STEP;
  const page = { width: pageSide(width), height: pageSide(height) };
  // The sheet sits in the middle of what the rounding adds, which its own colour fills.
  const left = (page.width / scale - width) / 2;
  const top = (page.height / scale - height) / 2;
  const origin = sheet.getBoundingClientRect();
  // The zoom scales what is on screen.
  const zoom = origin.width / parseFloat(getComputedStyle(sheet).width);
  const toSheet = (rect: DOMRect): Box => ({
    x: (rect.left - origin.left) / zoom + left,
    y: (rect.top - origin.top) / zoom + top,
    width: rect.width / zoom,
    height: rect.height / zoom,
  });

  const shapes: Shape[] = [];
  const lines: Line[] = [];
  for (const element of [sheet, ...sheet.querySelectorAll<HTMLElement>("*")]) {
    const style = getComputedStyle(element);
    // `clip-path` is how text for screen readers alone is hidden.
    if (style.visibility !== "visible" || style.clipPath !== "none") continue;
    if (element.getClientRects().length === 0) continue;
    const box =
      element === sheet
        ? { x: 0, y: 0, width: page.width / scale, height: page.height / scale }
        : toSheet(element.getBoundingClientRect());
    shapes.push(...paintedShapes(style, box));
    for (const node of element.childNodes) {
      if (node instanceof Text) lines.push(...paintedLines(node, element, style, toSheet));
    }
  }
  sheet.style.visibility = "";
  return { scale, page, shapes, lines };
}

function paintedShapes(style: CSSStyleDeclaration, box: Box): Shape[] {
  const shapes: Shape[] = [];
  const add = (css: string, area: Box) => {
    const colour = readColour(css);
    if (colour) shapes.push({ ...area, colour, isRound: style.borderRadius === "50%" });
  };
  add(style.backgroundColor, box);
  const top = parseFloat(style.borderTopWidth);
  const bottom = parseFloat(style.borderBottomWidth);
  if (top) add(style.borderTopColor, { ...box, height: top });
  if (bottom) {
    add(style.borderBottomColor, { ...box, y: box.y + box.height - bottom, height: bottom });
  }
  return shapes;
}

function readColour(css: string): Colour | undefined {
  const [red = 0, green = 0, blue = 0, alpha = 1] = (css.match(/[\d.]+/g) ?? []).map(Number);
  return alpha ? [red, green, blue] : undefined;
}

/** The text node as the browser wrapped it, ending in "…" where it collapsed. */
function paintedLines(
  node: Text,
  element: HTMLElement,
  style: CSSStyleDeclaration,
  toSheet: (rect: DOMRect) => Box,
): Line[] {
  const colour = readColour(style.color);
  if (!colour) return [];
  const shared = {
    colour,
    style: {
      size: parseFloat(style.fontSize),
      isBold: Number(style.fontWeight) >= 600,
      isItalic: style.fontStyle === "italic",
      css: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
    },
  };

  const lines: Line[] = [];
  const range = document.createRange();
  let end = 0;
  for (const character of node.data) {
    range.setStart(node, end);
    end += character.length;
    range.setEnd(node, end);
    const [rect] = range.getClientRects();
    if (!rect?.width) continue;
    const { x, y, width, height } = toSheet(rect);
    const placed = { text: /\s/.test(character) ? " " : character, x, width };
    const line = lines.at(-1);
    if (line && Math.abs(line.y - y) < line.height / 2) line.characters.push(placed);
    else lines.push({ ...shared, y, height, characters: [placed] });
  }

  if (style.overflow !== "hidden") return lines;
  const clip = toSheet(element.getBoundingClientRect());
  const shown = lines.filter((line) => line.y + line.height / 2 < clip.y + clip.height);
  const last = shown.at(-1);
  if (last && shown.length < lines.length) {
    const width = shared.style.size * ADVANCE;
    const fits = last.characters.filter(
      (character) => character.x + character.width + width <= clip.x + clip.width + 0.5,
    );
    while (fits.at(-1)?.text === " ") fits.pop();
    const end = fits.at(-1);
    last.characters = [...fits, { text: "…", x: end ? end.x + end.width : clip.x, width }];
  }
  return shown;
}
