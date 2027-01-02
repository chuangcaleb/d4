const results = new Map<string, boolean>();

/** Safari limits the memory of all canvases together, until each is emptied. */
export function releaseCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function drawsInFarCorner(canvas: HTMLCanvasElement) {
  try {
    const context = canvas.getContext("2d");
    context?.fillRect(canvas.width - 1, canvas.height - 1, 1, 1);
    const pixel = context?.getImageData(canvas.width - 1, canvas.height - 1, 1, 1);
    return Boolean(pixel?.data[3]);
  } catch {
    // Past its limit, Firefox throws here, where other browsers read back a blank pixel.
    return false;
  }
}

/** Browsers don't say how large a canvas can be: past the limit, drawing on it does nothing. */
export function canDraw(width: number, height: number): boolean {
  const key = `${width}x${height}`;
  const known = results.get(key);
  if (known !== undefined) return known;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const result = drawsInFarCorner(canvas);
  releaseCanvas(canvas);
  results.set(key, result);
  return result;
}
