import { useEffect, useRef, useState, type FormEvent } from "react";
import { PrimaryButton } from "./design-system/Button";
import { Select } from "./design-system/Select";
import { TextField } from "./design-system/TextField";
import { drawPng } from "./drawExport";
import styles from "./ExportForm.module.css";
import { fileStem } from "./fileStem";
import { discardPrintout, printDiagram } from "./printDiagram";
import { download, hasNativeSaveDialog, saveWithNativeDialog, type FileType } from "./saveFile";

const PNG: FileType = { description: "PNG image", mimeType: "image/png", extension: ".png" };
const EXTENSIONS = { PNG: PNG.extension, PDF: ".pdf" } as const;
type Format = keyof typeof EXTENSIONS;
const FORMATS: readonly Format[] = ["PNG", "PDF"];

interface ExportFormProps {
  title: string | undefined;
  findSheet: () => HTMLElement;
}

export function ExportForm({ title, findSheet }: ExportFormProps) {
  const [format, setFormat] = useState<Format>("PNG");
  const [typedName, setTypedName] = useState<string>();
  const name = typedName ?? fileStem(title);
  const isSaving = useRef(false);
  useEffect(() => discardPrintout, []);

  const save = async () => {
    const draw = () => drawPng(findSheet());
    if (format === "PDF") {
      await printDiagram(findSheet(), name.replace(/\.pdf$/i, ""));
    } else if (hasNativeSaveDialog()) await saveWithNativeDialog(name, PNG, draw);
    else download(name, PNG, await draw());
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (isSaving.current) return;
        isSaving.current = true;
        void save().finally(() => (isSaving.current = false));
      }}
    >
      <Select label="Format" showsLabel options={FORMATS} value={format} onChange={setFormat} />
      {/* Chromium's print dialog suggests the title's name, as its save dialog does. */}
      {!hasNativeSaveDialog() && (
        <TextField
          label="File name"
          suffix={EXTENSIONS[format]}
          value={name}
          onChange={({ target }) => setTypedName(target.value)}
          required
        />
      )}
      <PrimaryButton type="submit">Export</PrimaryButton>
    </form>
  );
}
