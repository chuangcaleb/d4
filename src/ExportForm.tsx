import { useState } from "react";
import { useController, type Control, type UseFormReturn } from "react-hook-form";
import { canDraw } from "./canvasLimits";
import { PrimaryButton } from "./design-system/Button";
import { Select } from "./design-system/Select";
import { TextField } from "./design-system/TextField";
import styles from "./ExportForm.module.css";
import { CHOICES, SCALES, type Choice, type ExportOptions } from "./exportOptions";
import { download, hasNativeSaveDialog, saveWithNativeDialog, type FileType } from "./saveFile";

const FILE_TYPES: Record<ExportOptions["format"], FileType> = {
  PNG: { description: "PNG image", mimeType: "image/png", extension: ".png" },
  JPEG: { description: "JPEG image", mimeType: "image/jpeg", extension: ".jpg" },
};

interface ExportFormProps {
  form: UseFormReturn<ExportOptions>;
  options: ExportOptions;
  /** In CSS pixels. Unknown until the preview is on the page. */
  sheetSize: { width: number; height: number } | undefined;
  collapsedCount: number;
  draw: (mimeType: string, scale: number) => Promise<Blob>;
}

export function ExportForm({ form, options, sheetSize, collapsedCount, draw }: ExportFormProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const fileType = FILE_TYPES[options.format];

  const drawable = sheetSize
    ? CHOICES.size.filter((size) =>
        canDraw(sheetSize.width * SCALES[size], sheetSize.height * SCALES[size]),
      )
    : CHOICES.size;
  const size = drawable.includes(options.size) ? options.size : drawable.at(-1);
  const scale = size && SCALES[size];

  const save = async ({ fileName }: ExportOptions) => {
    if (!scale) return;
    setHasFailed(false);
    const drawFile = () => draw(fileType.mimeType, scale);
    try {
      if (hasNativeSaveDialog()) await saveWithNativeDialog(fileName, fileType, drawFile);
      else download(fileName, fileType, await drawFile());
    } catch (error) {
      setHasFailed(true);
      throw error;
    }
  };

  const select = { control: form.control };
  return (
    <form className={styles.form} onSubmit={(event) => void form.handleSubmit(save)(event)}>
      <Option
        {...select}
        name="format"
        label="Format"
        onChange={(format) => format === "JPEG" && form.resetField("background")}
      />
      <Option {...select} name="text" label="Text" />
      {collapsedCount > 0 && (
        <p className={styles.note}>
          {collapsedCount === 1 ? "1 entry is" : `${collapsedCount} entries are`} collapsed. Choose
          Expanded to show all text.
        </p>
      )}
      <Option {...select} name="colours" label="Colours" />
      {options.format === "PNG" && <Option {...select} name="background" label="Background" />}
      <Option {...select} name="margin" label="Margin" />
      <Option
        {...select}
        name="size"
        label="Size"
        shown={size ?? options.size}
        disabled={CHOICES.size.filter((each) => !drawable.includes(each))}
      />
      <Option {...select} name="title" label="Title" />
      {sheetSize && scale && (
        <p className={styles.note}>
          Image size: {sheetSize.width * scale} × {sheetSize.height * scale} pixels
        </p>
      )}
      {!scale && (
        <p className={styles.error}>
          This Diagram is too large for this browser. Choose Collapsed text or a narrower Margin.
        </p>
      )}
      {!hasNativeSaveDialog() && (
        <TextField
          label="File name"
          suffix={fileType.extension}
          {...form.register("fileName")}
          required
        />
      )}
      {hasFailed && (
        <p role="alert" className={styles.error}>
          Couldn't make the image. Try a smaller Size.
        </p>
      )}
      <PrimaryButton type="submit" disabled={!scale}>
        Export
      </PrimaryButton>
    </form>
  );
}

interface OptionProps<Name extends Choice> {
  control: Control<ExportOptions>;
  name: Name;
  label: string;
  /** Shows this choice when the chosen one can't be used. */
  shown?: ExportOptions[Name];
  disabled?: readonly ExportOptions[Name][];
  onChange?: (choice: ExportOptions[Name]) => void;
}

function Option<Name extends Choice>({
  control,
  name,
  label,
  shown,
  disabled,
  onChange,
}: OptionProps<Name>) {
  const { field } = useController({ control, name });
  return (
    <Select<ExportOptions[Name]>
      label={label}
      hasVisibleLabel
      options={CHOICES[name]}
      disabledOptions={disabled}
      value={shown ?? field.value}
      onChange={(choice) => {
        field.onChange(choice);
        onChange?.(choice);
      }}
    />
  );
}
