const WORDS = /[\p{Letter}\p{Number}][\p{Letter}\p{Mark}\p{Number}]*/gu;

export function fileStem(title: string | undefined): string {
  const words = title?.toLowerCase().match(WORDS) ?? [];
  return words.join("-") || "timeline";
}
