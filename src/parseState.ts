import { readTimeline, TimelineError, type Timeline } from "./timeline";

export interface ParseState {
  timeline?: Timeline | undefined;
  error?: string;
}

/** Keeps the last valid timeline while the text has an error. */
export function updateParseState(previous: ParseState | undefined, source: string): ParseState {
  try {
    return { timeline: readTimeline(source) };
  } catch (error) {
    if (!(error instanceof TimelineError)) throw error;
    return { timeline: previous?.timeline, error: error.message };
  }
}
