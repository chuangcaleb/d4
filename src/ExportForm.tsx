import { useController, type Control, type UseFormReturn } from "react-hook-form";
import { PrimaryButton } from "./design-system/Button";
import { Select } from "./design-system/Select";
import { TextField } from "./design-system/TextField";
import styles from "./ExportForm.module.css";
import { CHOICES, type ExportOptions } from "./exportOptions";
import { download, hasNativeSaveDialog, saveWithNativeDialog, type FileType } from "./saveFile";

const PNG: FileType = { description: "PNG image", mimeType: "image/png", extension: ".png" };

interface ExportFormProps {
  form: UseFormReturn<ExportOptions>;
  draw: () => Promise<Blob>;
}

export function ExportForm({ form, draw }: ExportFormProps) {
  const save = async ({ fileName }: ExportOptions) => {
    if (hasNativeSaveDialog()) await saveWithNativeDialog(fileName, PNG, draw);
    else download(fileName, PNG, await draw());
  };

  return (
    <form className={styles.form} onSubmit={(event) => void form.handleSubmit(save)(event)}>
      <Option control={form.control} name="colours" label="Colours" />
      {!hasNativeSaveDialog() && (
        <TextField
          label="File name"
          suffix={PNG.extension}
          {...form.register("fileName")}
          required
        />
      )}
      <PrimaryButton type="submit">Export</PrimaryButton>
    </form>
  );
}

interface OptionProps<Name extends keyof typeof CHOICES> {
  control: Control<ExportOptions>;
  name: Name;
  label: string;
}

function Option<Name extends keyof typeof CHOICES>({ control, name, label }: OptionProps<Name>) {
  const { field } = useController({ control, name });
  return (
    <Select<ExportOptions[Name]>
      label={label}
      hasVisibleLabel
      options={CHOICES[name]}
      value={field.value}
      onChange={field.onChange}
    />
  );
}
