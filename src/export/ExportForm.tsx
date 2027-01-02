import { useState, type ReactNode } from "react";
import { useController, type Control, type UseFormReturn } from "react-hook-form";
import { canDraw } from "./file/canvasLimits";
import { PrimaryButton } from "../design-system/button/Button";
import { Select } from "../design-system/popup/Select";
import { TextField } from "../design-system/TextField";
import styles from "./ExportForm.module.css";
import { paddedSize, pdfFile } from "./file/pdfFile";
import {
  browserColours,
  CHOICES,
  coloursFor,
  SCALES,
  type Choice,
  type ExportOptions,
} from "./exportOptions";
import {
  download,
  hasNativeSaveDialog,
  saveWithNativeDialog,
  type FileType,
} from "../saving/saveFile";

const FILE_TYPES: Record<ExportOptions["format"], FileType> = {
  PNG: { description: "PNG image", mimeType: "image/png", extension: ".png" },
  JPEG: { description: "JPEG image", mimeType: "image/jpeg", extension: ".jpg" },
  HTML: { description: "HTML page", mimeType: "text/html", extension: ".html" },
  PDF: { description: "PDF document", mimeType: "application/pdf", extension: ".pdf" },
};

interface ExportFormProps {
  form: UseFormReturn<ExportOptions>;
  options: ExportOptions;
  /** In CSS pixels. */
  sheetSize: { width: number; height: number } | undefined;
  collapsedCount: number;
  draw: (mimeType: string, scale: number) => Promise<Blob>;
  drawPage: () => Promise<Blob>;
}

export function ExportForm({
  form,
  options,
  sheetSize,
  collapsedCount,
  draw,
  drawPage,
}: ExportFormProps) {
  const [failedChoices, setFailedChoices] = useState<string>();
  const fileType = FILE_TYPES[options.format];

  // A PDF has no Size choice: it is always drawn at 2×, or the largest size below that.
  const isPdf = options.format === "PDF";
  const drawable = sheetSize
    ? CHOICES.size.filter((size) => {
        const scale = SCALES[size];
        const drawn = { width: sheetSize.width * scale, height: sheetSize.height * scale };
        const canvas = isPdf ? paddedSize(drawn, scale) : drawn;
        return canDraw(canvas.width, canvas.height);
      })
    : CHOICES.size;
  const isPage = options.format === "HTML";
  const wanted = isPdf ? "2×" : options.size;
  const size = drawable.includes(wanted) ? wanted : drawable.at(-1);
  const scale = size && SCALES[size];

  const drawOnCanvas =
    scale &&
    (async () =>
      isPdf ? pdfFile(await draw("image/png", scale), scale) : draw(fileType.mimeType, scale));
  const drawFile = isPage ? drawPage : drawOnCanvas;

  const choices = JSON.stringify({ ...options, fileName: undefined });
  const save = async ({ fileName }: ExportOptions) => {
    if (!drawFile) return;
    setFailedChoices(undefined);
    try {
      if (hasNativeSaveDialog()) await saveWithNativeDialog(fileName, fileType, drawFile);
      else download(fileName, fileType, await drawFile());
    } catch (error) {
      setFailedChoices(choices);
      throw error;
    }
  };

  const collapsed = collapsedCount === 1 ? "1 entry is" : `${collapsedCount} entries are`;
  const shownScale = scale ?? SCALES[options.size];
  const remedies = [
    options.text === "Expanded" && "Collapsed text",
    options.margin !== "Narrow" && "a narrower Margin",
  ].filter(Boolean);
  const tooLargeError =
    !drawFile &&
    `This Diagram is too large for this browser.${remedies.length ? ` Choose ${remedies.join(" or ")}.` : ""}`;
  return (
    <form className={styles.form} onSubmit={(event) => void form.handleSubmit(save)(event)}>
      <ChoiceSelect
        control={form.control}
        name="format"
        label="Format"
        hint={<output className={styles.error}>{isPdf && tooLargeError}</output>}
        onChoose={(format) => {
          if (!coloursFor(format).includes(options.colours)) {
            form.setValue("colours", browserColours());
          }
        }}
      />
      <ChoiceSelect
        control={form.control}
        name="text"
        label="Text"
        hint={
          <output className={styles.note}>
            {collapsedCount > 0 &&
              (isPage
                ? `${collapsed} collapsed. Readers can open ${collapsedCount === 1 ? "it" : "them"} with "More".`
                : `${collapsed} collapsed. Choose Expanded to show all text.`)}
          </output>
        }
      />
      <ChoiceSelect
        control={form.control}
        name="colours"
        label="Colours"
        choices={coloursFor(options.format)}
        hint={
          <output className={styles.note}>
            {options.colours === "Dynamic" && "Follows each reader's light or dark setting."}
          </output>
        }
      />
      <ChoiceSelect control={form.control} name="margin" label="Margin" />
      <ChoiceSelect control={form.control} name="title" label="Title" />
      {!isPdf && !isPage && (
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
              <output className={styles.error}>{tooLargeError}</output>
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
          Couldn't make the {isPage ? "page" : "image"}.
          {!isPdf && !isPage && scale && scale > 1 ? " Try a smaller Size." : ""}
        </p>
      )}
      <PrimaryButton type="submit" disabled={!drawFile}>
        Export
      </PrimaryButton>
    </form>
  );
}

interface ChoiceSelectProps<Name extends Choice> {
  control: Control<ExportOptions>;
  name: Name;
  label: string;
  choices?: readonly ExportOptions[Name][];
  shownValue?: ExportOptions[Name] | undefined;
  disabledOptions?: readonly ExportOptions[Name][];
  hint?: ReactNode;
  onChoose?: (choice: ExportOptions[Name]) => void;
}

function ChoiceSelect<Name extends Choice>({
  control,
  name,
  label,
  choices = CHOICES[name],
  shownValue,
  disabledOptions,
  hint,
  onChoose,
}: ChoiceSelectProps<Name>) {
  const { field } = useController({ control, name });
  return (
    <Select<ExportOptions[Name]>
      label={label}
      hasVisibleLabel
      options={choices}
      disabledOptions={disabledOptions}
      value={shownValue ?? field.value}
      onChange={(choice) => {
        field.onChange(choice);
        onChoose?.(choice);
      }}
      hint={hint}
    />
  );
}
