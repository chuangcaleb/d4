import { useForm, useWatch } from "react-hook-form";
import { fileStem } from "./fileStem";

export const CHOICES = {
  colours: ["Light", "Dark"],
} as const;

export type ExportOptions = {
  [Option in keyof typeof CHOICES]: (typeof CHOICES)[Option][number];
} & { fileName: string };

const defaultOptions = (title: string | undefined): ExportOptions => ({
  colours: matchMedia("(prefers-color-scheme: dark)").matches ? "Dark" : "Light",
  fileName: fileStem(title),
});

export function useExportOptions() {
  const form = useForm<ExportOptions>({ defaultValues: defaultOptions(undefined) });
  const watched = useWatch({ control: form.control });
  const options: ExportOptions = { ...form.getValues(), ...watched };
  const reset = (title: string | undefined) => form.reset(defaultOptions(title));
  return { form, options, reset };
}
