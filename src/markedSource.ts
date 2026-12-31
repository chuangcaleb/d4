import type { SourceError } from "./timeline";

/** Part of the source with errors, from `start` up to `end`. */
export interface Mark {
  start: number;
  end: number;
  texts: string[];
}

export interface MarkedSource {
  source: string;
  marks: Mark[];
}

/** An error without a place is at the start. */
export function offsetOf(source: string, { line = 1, column = 1 }: SourceError): number {
  const linesBefore = source.split("\n").slice(0, line - 1);
  return linesBefore.reduce((length, text) => length + text.length + 1, column - 1);
}

/** Marks the word at each error that has a place. Errors on the same word share a mark. */
export function markErrors(source: string, errors: SourceError[]): MarkedSource {
  const marks: Mark[] = [];
  const located = errors
    .filter(({ line }) => line !== undefined)
    .map((error) => ({ start: offsetOf(source, error), text: error.text }))
    .sort((a, b) => a.start - b.start);
  for (const { start, text } of located) {
    const previous = marks.at(-1);
    if (previous && (start < previous.end || start === previous.start)) {
      if (!previous.texts.includes(text)) previous.texts.push(text);
      continue;
    }
    const word = /^([^\s:]+|.?)/.exec(source.slice(start))?.[0] ?? "";
    marks.push({ start, end: start + word.length, texts: [text] });
  }
  return { source, marks };
}

/** Moves marks with their text after an edit, and drops those whose text was edited. */
export function followEdit({ source, marks }: MarkedSource, edited: string): MarkedSource {
  const shorter = Math.min(source.length, edited.length);
  let start = 0;
  while (start < shorter && source[start] === edited[start]) start++;
  let unchangedAfter = 0;
  while (
    unchangedAfter < shorter - start &&
    source.at(-1 - unchangedAfter) === edited.at(-1 - unchangedAfter)
  )
    unchangedAfter++;

  const end = source.length - unchangedAfter;
  const shift = edited.length - source.length;
  return {
    source: edited,
    marks: marks.flatMap((mark) => {
      if (mark.end <= start) return mark;
      if (mark.start >= end) return { ...mark, start: mark.start + shift, end: mark.end + shift };
      return [];
    }),
  };
}
