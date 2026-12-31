import { Editor, type PrismEditor } from "prism-react-editor";
import { addEditorHotkey } from "prism-react-editor/commands";
import { usePrismEditor } from "prism-react-editor/extensions";
import "prism-react-editor/invisibles.css";
import "prism-react-editor/languages/yaml";
import "prism-react-editor/layout.css";
import "prism-react-editor/prism/languages/yaml";
import "prism-react-editor/search.css";
import { BasicSetup } from "prism-react-editor/setups";
import { useEffect, type Ref } from "react";
import { ErrorMarks } from "./ErrorMarks";
import { followEdit, offsetOf } from "./markedSource";
import type { ParseState } from "./parseState";
import "./source-editor-theme.css";
import type { SourceError } from "./timeline";

interface SourceEditorProps {
  initialSource: string;
  onChange: (source: string) => void;
  onSave: () => void;
  parsed: ParseState;
  ref?: Ref<PrismEditor>;
}

export function SourceEditor({ initialSource, onChange, onSave, parsed, ref }: SourceEditorProps) {
  return (
    <Editor
      ref={ref}
      language="yaml"
      value={initialSource}
      onUpdate={onChange}
      textareaProps={{ "aria-label": "Timeline YAML" }}
    >
      <BasicSetup />
      <SaveHotkey onSave={onSave} />
      <ErrorMarks parsed={parsed} />
    </Editor>
  );
}

/** Focuses the editor with the cursor on an error in `checked`, which may be older than its text. */
export function goToError(
  { container, lines, textarea, value }: PrismEditor,
  checked: string,
  error: SourceError,
) {
  if (!container || !textarea) return;
  const start = offsetOf(checked, error);
  const { marks } = followEdit(
    { source: checked, marks: [{ start, end: start, texts: [] }] },
    value,
  );
  const offset = marks[0]?.start ?? Math.min(start, value.length);
  textarea.focus({ preventScroll: true });
  textarea.setSelectionRange(offset, offset);
  const mark = [...container.querySelectorAll<HTMLElement>(".error-marks span")].findLast(
    ({ dataset }) => Number(dataset.start) <= offset,
  );
  const target = error.line === undefined ? lines?.[1] : mark;
  target?.scrollIntoView({ block: "center", inline: "nearest" });
}

function SaveHotkey({ onSave }: Pick<SourceEditorProps, "onSave">) {
  const [editor] = usePrismEditor();
  useEffect(
    () =>
      addEditorHotkey(editor, "mod+s", () => {
        onSave();
        return true;
      }),
    [editor, onSave],
  );
  return null;
}
