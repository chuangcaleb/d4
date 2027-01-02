import { useState, type ReactNode } from "react";
import { useController, type Control, type UseFormReturn } from "react-hook-form";
import { canDraw } from "./canvasLimits";
import { PrimaryButton } from "../design-system/Button";
import { Select } from "../design-system/Select";
import { TextField } from "../design-system/TextField";
import styles from "./ExportForm.module.css";
import { CHOICES, SCALES, type Choice, type ExportOptions } from "./exportOptions";
import { download, hasNativeSaveDialog, saveWithNativeDialog, type FileType } from "../saveFile";

const FILE_TYPES: Record<ExportOptions["format"], FileType> = {
  PNG: { description: "PNG image", mimeType: "image/png", extension: ".png" },
  JPEG: { description: "JPEG image", mimeType: "image/jpeg", extension: ".jpg" },
  PDF: { description: "PDF document", mimeType: "application/pdf", extension: ".pdf" },
};

interface ExportFormProps {
  form: UseFormReturn<ExportOptions>;
  options: ExportOptions;
  /** In CSS pixels. */
  sheetSize: { width: number; height: number } | undefined;
  collapsedCount: number;
  draw: (mimeType: string, scale: number) => Promise<Blob>;
  drawPdf: () => Promise<Blob>;
}

export function ExportForm({
  form,
  options,
  sheetSize,
  collapsedCount,
  draw,
  drawPdf,
}: ExportFormProps) {
  const [failedChoices, setFailedChoices] = useState<string>();
  const fileType = FILE_TYPES[options.format];

  const drawable = sheetSize
    ? CHOICES.size.filter((size) =>
        canDraw(sheetSize.width * SCALES[size], sheetSize.height * SCALES[size]),
      )
    : CHOICES.size;
  const size = drawable.includes(options.size) ? options.size : drawable.at(-1);
  const scale = size && SCALES[size];
  // A PDF is not drawn on a canvas, so it has no Size and no limit.
  const isPdf = options.format === "PDF";
  const canExport = isPdf || scale !== undefined;

  const choices = JSON.stringify({ ...options, fileName: undefined });
  const save = async ({ fileName }: ExportOptions) => {
    if (!canExport) return;
    setFailedChoices(undefined);
    const drawFile = () => (scale && !isPdf ? draw(fileType.mimeType, scale) : drawPdf());
    try {
      if (hasNativeSaveDialog()) await saveWithNativeDialog(fileName, fileType, drawFile);
      else download(fileName, fileType, await drawFile());
    } catch (error) {
      setFailedChoices(choices);
      throw error;
    }
  };

  const shownScale = scale ?? SCALES[options.size];
  const remedies = [
    options.text === "Expanded" && "Collapsed text",
    options.margin !== "Narrow" && "a narrower Margin",
  ].filter(Boolean);
  return (
    <form className={styles.form} onSubmit={(event) => void form.handleSubmit(save)(event)}>
      <ChoiceSelect control={form.control} name="format" label="Format" />
      <ChoiceSelect
        control={form.control}
        name="text"
        label="Text"
        hint={
          <output className={styles.note}>
            {collapsedCount > 0 &&
              `${collapsedCount === 1 ? "1 entry is" : `${collapsedCount} entries are`} collapsed. Choose Expanded to show all text.`}
          </output>
        }
      />
      <ChoiceSelect control={form.control} name="colours" label="Colours" />
      <ChoiceSelect control={form.control} name="margin" label="Margin" />
      <ChoiceSelect control={form.control} name="title" label="Title" />
      {!isPdf && (
        <ChoiceSelect
          control={form.control}
          name="size"
          label="Size"
          shownValue={size}
          disabledOptions={CHOICES.size.filter((each) => !drawable.includes(each))}
          hint={
            <>
              <output className={styles.note}>
                {sheetSize &&
                  `${sheetSize.width * shownScale} × ${sheetSize.height * shownScale} pixels`}
              </output>
              <output className={styles.error}>
                {!scale &&
                  `This Diagram is too large for this browser.${remedies.length ? ` Choose ${remedies.join(" or ")}.` : ""}`}
              </output>
            </>
          }
        />
      )}
      <hr className={styles.rule} />
      {!hasNativeSaveDialog() && (
        <TextField
          label="File name"
          suffix={fileType.extension}
          {...form.register("fileName")}
          required
        />
      )}
      {failedChoices === choices && (
        <p role="alert" className={styles.error}>
          Couldn't make the {isPdf ? "PDF" : "image"}.
          {!isPdf && scale && scale > 1 ? " Try a smaller Size." : ""}
        </p>
      )}
      <PrimaryButton type="submit" disabled={!canExport}>
        Export
      </PrimaryButton>
    </form>
  );
}

interface ChoiceSelectProps<Name extends Choice> {
  control: Control<ExportOptions>;
  name: Name;
  label: string;
  shownValue?: ExportOptions[Name] | undefined;
  disabledOptions?: readonly ExportOptions[Name][];
  hint?: ReactNode;
}

function ChoiceSelect<Name extends Choice>({
  control,
  name,
  label,
  shownValue,
  disabledOptions,
  hint,
}: ChoiceSelectProps<Name>) {
  const { field } = useController({ control, name });
  return (
    <Select<ExportOptions[Name]>
      label={label}
      hasVisibleLabel
      options={CHOICES[name]}
      disabledOptions={disabledOptions}
      value={shownValue ?? field.value}
      onChange={field.onChange}
      hint={hint}
    />
  );
}
