import { useForm, useWatch } from "react-hook-form";
import { fileStem } from "./fileStem";

export interface ExportOptions {
  text: "Collapsed" | "Expanded";
  colours: "Light" | "Dark";
  background: "Blue sheet" | "Transparent";
  margin: "Narrow" | "Normal" | "Wide";
  title: "Show" | "Hide";
  fileName: string;
}

export type Choice = Exclude<keyof ExportOptions, "fileName">;

export const CHOICES: { [Name in Choice]: readonly ExportOptions[Name][] } = {
  text: ["Collapsed", "Expanded"],
  colours: ["Light", "Dark"],
  background: ["Blue sheet", "Transparent"],
  margin: ["Narrow", "Normal", "Wide"],
  title: ["Show", "Hide"],
};

const defaultOptions = (title: string | undefined): ExportOptions => ({
  text: "Collapsed",
  colours: matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Light",
  background: "Blue sheet",
  margin: "Normal",
  title: "Show",
  fileName: fileStem(title),
});

export function useExportOptions() {
  const form = useForm<ExportOptions>({ defaultValues: defaultOptions(undefined) });
  const watched = useWatch({ control: form.control });
  const options: ExportOptions = { ...form.getValues(), ...watched };
  const reset = (title: string | undefined) => form.reset(defaultOptions(title));
  return { form, options, reset };
}
