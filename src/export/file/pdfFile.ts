import { releaseCanvas } from "./canvasLimits";

const POINTS_PER_PIXEL = 0.75;
/** Page sides are multiples of this, so viewers at common zooms end the page on a whole pixel. */
const PAGE_STEP = 12;
/** The longest page side that PDF readers accept, in points. */
const MAX_SIDE = 14400;

/** A one-page PDF that is all picture. `sheet` was drawn at `scale` times its size in CSS pixels. */
export async function pdfFile(sheet: Blob, scale: number): Promise<Blob> {
  const { jpeg, width, height } = await padToPage(sheet, scale);
  const toPage = Math.min(POINTS_PER_PIXEL / scale, MAX_SIDE / Math.max(width, height));
  const page = `${width * toPage} ${height * toPage}`;
  const draw = `q ${width * toPage} 0 0 ${height * toPage} 0 0 cm /I Do Q`;
  const objects = [
    ["<< /Type /Catalog /Pages 2 0 R >>"],
    ["<< /Type /Pages /Kids [3 0 R] /Count 1 >>"],
    [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`,
    ],
    [
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`,
      jpeg,
      "\nendstream",
    ],
    [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`],
  ];

  // All the text is ASCII, so a Blob's size is the offset that the cross-reference table needs.
  const parts: BlobPart[] = ["%PDF-1.4\n"];
  const offsets = objects.map((body, index) => {
    const offset = new Blob(parts).size;
    parts.push(`${index + 1} 0 obj\n`, ...body, "\nendobj\n");
    return offset;
  });
  const size = objects.length + 1;
  const xref = new Blob(parts).size;
  parts.push(
    `xref\n0 ${size}\n0000000000 65535 f \n`,
    ...offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`),
    `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  return new Blob(parts, { type: "application/pdf" });
}

export function paddedSize({ width, height }: { width: number; height: number }, scale: number) {
  const step = (PAGE_STEP / POINTS_PER_PIXEL) * scale;
  return { width: Math.ceil(width / step) * step, height: Math.ceil(height / step) * step };
}

/** Centres the sheet on a rounded-up page, and fills the rest with the sheet's corner colour. */
async function padToPage(sheet: Blob, scale: number) {
  const image = await createImageBitmap(sheet);
  const padded = paddedSize(image, scale);
  const canvas = document.createElement("canvas");
  canvas.width = padded.width;
  canvas.height = padded.height;
  const context = canvas.getContext("2d");
  context?.drawImage(image, 0, 0, 1, 1, 0, 0, canvas.width, canvas.height);
  context?.drawImage(image, (canvas.width - image.width) / 2, (canvas.height - image.height) / 2);
  const { width, height } = canvas;
  const jpeg = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`cannot draw a page of ${width} by ${height} pixels`));
      releaseCanvas(canvas);
    }, "image/jpeg");
  });
  return { jpeg, width, height };
}
