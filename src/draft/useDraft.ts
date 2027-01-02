import { useRef, useState } from "react";
import { Draft } from "./draft";
import { updateParseState } from "../timeline/parseState";
import { saveAs } from "../saving/saveAs";
import { storyCircle } from "./templates";

const PARSE_DELAY_MS = 300;

export function useDraft() {
  const [draft] = useState(() => new Draft(localStorage, storyCircle.source));
  const [loaded, setLoaded] = useState({ id: 0, source: draft.source });
  const [parsed, setParsed] = useState(() => updateParseState(undefined, draft.source));
  const parseTimer = useRef<number>(undefined);

  const edit = (source: string) => {
    draft.edit(source);
    clearTimeout(parseTimer.current);
    parseTimer.current = window.setTimeout(
      () => setParsed((previous) => updateParseState(previous, source)),
      PARSE_DELAY_MS,
    );
  };

  const load = (source: string) => {
    if (draft.hasUnsavedChanges && !confirm("Replace your unsaved changes?")) return;
    clearTimeout(parseTimer.current);
    draft.load(source);
    setParsed(updateParseState(undefined, draft.source));
    setLoaded(({ id }) => ({ id: id + 1, source: draft.source }));
  };

  const save = async () => {
    const { source } = draft;
    // `parsed` trails the typing.
    const { timeline } = updateParseState(parsed, source);
    if (await saveAs(source, timeline?.title)) draft.markSaved(source);
  };

  return { loaded, parsed, edit, load, save };
}
