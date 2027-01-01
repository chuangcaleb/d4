const UNUSABLE_RUNS = /[^\p{Letter}\p{Mark}\p{Number}]+/gu;

/** A file name without an extension. */
export function fileName(title: string | undefined): string {
  const words = title?.toLowerCase().split(UNUSABLE_RUNS).filter(Boolean) ?? [];
  return words.join("-") || "timeline";
}
