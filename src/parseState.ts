import { readTimeline, TimelineError, type SourceError, type Timeline } from "./timeline";

export interface ParseState {
  source: string;
  timeline?: Timeline | undefined;
  errors: SourceError[];
  hint?: string | undefined;
}

/** Keeps the last valid timeline while the text has an error. */
export function updateParseState(previous: ParseState | undefined, source: string): ParseState {
  try {
    return { source, timeline: readTimeline(source), errors: [] };
  } catch (error) {
    if (!(error instanceof TimelineError)) throw error;
    return { source, timeline: previous?.timeline, errors: error.errors, hint: error.hint };
  }
}
