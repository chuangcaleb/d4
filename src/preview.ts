import { readTimeline, TimelineError, type Timeline } from "./timeline";

export interface Preview {
  timeline?: Timeline | undefined;
  error?: string;
}

/** Keeps the last valid timeline while the text has an error. */
export function updatePreview(previous: Preview | undefined, source: string): Preview {
  try {
    return { timeline: readTimeline(source) };
  } catch (error) {
    if (!(error instanceof TimelineError)) throw error;
    return { timeline: previous?.timeline, error: error.message };
  }
}
