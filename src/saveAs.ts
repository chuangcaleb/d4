declare global {
  interface Window {
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<FileSystemFileHandle>;
  }
}

const SUGGESTED_NAME = "timeline.yaml";
const MIME_TYPE = "application/yaml";
const DOWNLOAD_START_MS = 60_000;

/** Resolves to whether the text was saved: false when the author cancels. */
export async function saveAs(source: string): Promise<boolean> {
  if (!window.showSaveFilePicker) return downloadAs(source);
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName: SUGGESTED_NAME,
      types: [{ description: "Timeline", accept: { [MIME_TYPE]: [".yaml", ".yml"] } }],
    });
    const file = await handle.createWritable();
    await file.write(source);
    await file.close();
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}

function downloadAs(source: string): boolean {
  const name = prompt("Save as", SUGGESTED_NAME);
  if (!name) return false;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([source], { type: MIME_TYPE }));
  link.download = name;
  link.click();
  // Safari can fail the download if the URL is revoked before it starts.
  setTimeout(() => URL.revokeObjectURL(link.href), DOWNLOAD_START_MS);
  return true;
}
