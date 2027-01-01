declare global {
  interface Window {
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<FileSystemFileHandle>;
  }
}

export interface FileType {
  description: string;
  mimeType: string;
  extension: `.${string}`;
}

const REVOKE_DELAY_MS = 60_000;

export const hasNativeSaveDialog = () => window.showSaveFilePicker !== undefined;

/** Asks for the contents only once the author confirms. Returns false if they cancel. */
export async function saveWithNativeDialog(
  stem: string,
  { description, mimeType, extension }: FileType,
  contents: () => string | Promise<Blob>,
): Promise<boolean> {
  const handle = await window
    .showSaveFilePicker?.({
      suggestedName: stem + extension,
      types: [{ description, accept: { [mimeType]: [extension] } }],
    })
    .catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return undefined;
      throw error;
    });
  if (!handle) return false;
  const data = await contents();
  const file = await handle.createWritable();
  await file.write(data);
  await file.close();
  return true;
}

export function download(name: string, { mimeType, extension }: FileType, contents: string | Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  link.download = name.toLowerCase().endsWith(extension) ? name : name + extension;
  link.click();
  // Safari can fail the download if the URL is revoked before it starts.
  setTimeout(() => URL.revokeObjectURL(link.href), REVOKE_DELAY_MS);
}
