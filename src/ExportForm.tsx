import { useState, type FormEvent } from "react";
import { PrimaryButton } from "./design-system/Button";
import { TextField } from "./design-system/TextField";
import styles from "./ExportForm.module.css";
import { fileStem } from "./fileStem";
import { download, hasNativeSaveDialog, saveWithNativeDialog, type FileType } from "./saveFile";

const PNG: FileType = { description: "PNG image", mimeType: "image/png", extension: ".png" };

interface ExportFormProps {
  title: string | undefined;
  draw: () => Promise<Blob>;
}

export function ExportForm({ title, draw }: ExportFormProps) {
  const [typedName, setTypedName] = useState<string>();
  const name = typedName ?? fileStem(title);

  const save = async () => {
    if (hasNativeSaveDialog()) await saveWithNativeDialog(name, PNG, draw);
    else download(name, PNG, await draw());
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void save();
      }}
    >
      {!hasNativeSaveDialog() && (
        <TextField
          label="File name"
          suffix={PNG.extension}
          value={name}
          onChange={({ target }) => setTypedName(target.value)}
          required
        />
      )}
      <PrimaryButton type="submit">Export</PrimaryButton>
    </form>
  );
}
