import { fileStem } from "./fileStem";
import { download, hasNativeSaveDialog, saveWithNativeDialog, type FileType } from "./saveFile";

const TOML: FileType = {
  description: "Timeline",
  mimeType: "application/toml",
  extension: ".toml",
};

export async function saveAs(source: string, title: string | undefined): Promise<boolean> {
  const stem = fileStem(title);
  if (hasNativeSaveDialog()) return saveWithNativeDialog(stem, TOML, () => source);
  const name = prompt("Save as", stem + TOML.extension);
  if (!name) return false;
  download(name, TOML, source);
  return true;
}
