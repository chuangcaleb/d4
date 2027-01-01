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
  /** In CSS pixels. */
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

  const shared = { control: form.control };
  const shownScale = scale ?? SCALES[options.size];
  const remedies = [
    options.text === "Expanded" && "Collapsed text",
    options.margin !== "Narrow" && "a narrower Margin",
  ].filter(Boolean);
  return (
    <form className={styles.form} onSubmit={(event) => void form.handleSubmit(save)(event)}>
      <ChoiceSelect
        {...shared}
        name="format"
        label="Format"
        onChange={(format) => format === "JPEG" && form.resetField("background")}
      />
      <ChoiceSelect {...shared} name="text" label="Text" />
      <output className={styles.note}>
        {collapsedCount > 0 &&
          `${collapsedCount === 1 ? "1 entry is" : `${collapsedCount} entries are`} collapsed. Choose Expanded to show all text.`}
      </output>
      <ChoiceSelect {...shared} name="colours" label="Colours" />
      {options.format === "PNG" && (
        <ChoiceSelect {...shared} name="background" label="Background" />
      )}
      <ChoiceSelect {...shared} name="margin" label="Margin" />
      <ChoiceSelect {...shared} name="title" label="Title" />
      <ChoiceSelect
        {...shared}
        name="size"
        label="Size"
        value={size ?? options.size}
        disabled={CHOICES.size.filter((each) => !drawable.includes(each))}
      />
      <output className={styles.note}>
        {sheetSize && `${sheetSize.width * shownScale} × ${sheetSize.height * shownScale} pixels`}
      </output>
      <output className={styles.error}>
        {!scale &&
          `This Diagram is too large for this browser.${remedies.length ? ` Choose ${remedies.join(" or ")}.` : ""}`}
      </output>
      <hr className={styles.rule} />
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

interface ChoiceSelectProps<Name extends Choice> {
  control: Control<ExportOptions>;
  name: Name;
  label: string;
  /** Shows this choice when the chosen one can't be used. */
  value?: ExportOptions[Name];
  disabled?: readonly ExportOptions[Name][];
  onChange?: (choice: ExportOptions[Name]) => void;
}

function ChoiceSelect<Name extends Choice>({
  control,
  name,
  label,
  value,
  disabled,
  onChange,
}: ChoiceSelectProps<Name>) {
  const { field } = useController({ control, name });
  return (
    <Select<ExportOptions[Name]>
      label={label}
      hasVisibleLabel
      options={CHOICES[name]}
      disabledOptions={disabled}
      value={value ?? field.value}
      onChange={(choice) => {
        field.onChange(choice);
        onChange?.(choice);
      }}
    />
  );
}
