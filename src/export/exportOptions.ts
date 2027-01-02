import { useForm, useWatch } from "react-hook-form";
import { fileStem } from "../saving/fileStem";

export interface ExportOptions {
  format: "PNG" | "JPEG" | "HTML" | "PDF";
  text: "Collapsed" | "Expanded";
  colours: "Light" | "Dark" | "Dynamic";
  margin: "Narrow" | "Normal" | "Wide";
  size: "1×" | "2×" | "3×";
  title: "Show" | "Hide";
  fileName: string;
}

export type Choice = Exclude<keyof ExportOptions, "fileName">;

export const CHOICES: { [Name in Choice]: readonly ExportOptions[Name][] } = {
  format: ["PNG", "JPEG", "HTML", "PDF"],
  text: ["Collapsed", "Expanded"],
  colours: ["Light", "Dark", "Dynamic"],
  margin: ["Narrow", "Normal", "Wide"],
  size: ["1×", "2×", "3×"],
  title: ["Show", "Hide"],
};

export const browserColours = (): ExportOptions["colours"] =>
  matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Light";

export const coloursFor = (format: ExportOptions["format"]) =>
  CHOICES.colours.filter((colours) => colours !== "Dynamic" || format === "HTML");

const defaultOptions = (title: string | undefined): ExportOptions => ({
  format: "PNG",
  text: "Collapsed",
  colours: browserColours(),
  margin: "Normal",
  size: "2×",
  title: "Show",
  fileName: fileStem(title),
});

export const SCALES: Record<ExportOptions["size"], number> = { "1×": 1, "2×": 2, "3×": 3 };

export function useExportOptions() {
  const form = useForm<ExportOptions>({ defaultValues: defaultOptions(undefined) });
  const watched = useWatch({ control: form.control });
  const options: ExportOptions = { ...form.getValues(), ...watched };
  const reset = (title: string | undefined) => form.reset(defaultOptions(title));
  return { form, options, reset };
}
