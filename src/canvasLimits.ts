const results = new Map<string, boolean>();

/** Browsers don't say how large a canvas can be: past the limit, drawing on it does nothing. */
export function canDraw(width: number, height: number): boolean {
  const key = `${width}x${height}`;
  const known = results.get(key);
  if (known !== undefined) return known;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context?.fillRect(width - 1, height - 1, 1, 1);
  const result = Boolean(context?.getImageData(width - 1, height - 1, 1, 1).data[3]);
  // Safari limits the memory of all canvases together, until each is emptied.
  canvas.width = 0;
  canvas.height = 0;
  results.set(key, result);
  return result;
}
