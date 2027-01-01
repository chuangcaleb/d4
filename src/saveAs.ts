import { fileName } from "./fileName";

declare global {
  interface Window {
    showSaveFilePicker?: (options: {
      suggestedName: string;
      types: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<FileSystemFileHandle>;
  }
}

const YAML_EXTENSION = /\.ya?ml$/i;
const MIME_TYPE = "application/yaml";
const REVOKE_DELAY_MS = 60_000;

export async function saveAs(source: string, title: string | undefined): Promise<boolean> {
  const suggestedName = `${fileName(title)}.yaml`;
  if (!window.showSaveFilePicker) return downloadAs(source, suggestedName);
  try {
    const handle = await window.showSaveFilePicker({
      suggestedName,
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

function downloadAs(source: string, suggestedName: string): boolean {
  const name = prompt("Save as", suggestedName);
  if (!name) return false;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([source], { type: MIME_TYPE }));
  link.download = YAML_EXTENSION.test(name) ? name : `${name}.yaml`;
  link.click();
  // Safari can fail the download if the URL is revoked before it starts.
  setTimeout(() => URL.revokeObjectURL(link.href), REVOKE_DELAY_MS);
  return true;
}
