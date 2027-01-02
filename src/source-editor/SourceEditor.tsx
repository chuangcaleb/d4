import { Editor, type PrismEditor } from "prism-react-editor";
import { addEditorHotkey } from "prism-react-editor/commands";
import { usePrismEditor } from "prism-react-editor/extensions";
import "prism-react-editor/invisibles.css";
import "prism-react-editor/languages/toml";
import "prism-react-editor/layout.css";
import "prism-react-editor/prism/languages/toml";
import "prism-react-editor/search.css";
import { BasicSetup } from "prism-react-editor/setups";
import { insertText } from "prism-react-editor/utils";
import { useEffect, type Ref } from "react";
import { Autosuggest } from "./autosuggest/Autosuggest";
import { ErrorMarks } from "./ErrorMarks";
import { followEdit, offsetOf } from "./markedSource";
import type { ParseState } from "../timeline/parseState";
import { expandPreset } from "../timeline/presets/expandPreset";
import "./source-editor-theme.css";
import type { SourceError } from "../timeline/timeline";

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
      language="toml"
      value={initialSource}
      onUpdate={onChange}
      textareaProps={{ "aria-label": "Timeline source" }}
    >
      <BasicSetup />
      <Autosuggest />
      <SaveHotkey onSave={onSave} />
      <ErrorMarks parsed={parsed} />
    </Editor>
  );
}

export function goToError(
  { container, lines, textarea, value }: PrismEditor,
  parsedSource: string,
  error: SourceError,
) {
  if (!container || !textarea) return;
  const start = offsetOf(parsedSource, error);
  const { marks } = followEdit(
    { source: parsedSource, marks: [{ start, end: start, texts: [] }] },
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

export function expandPresetInEditor(editor: PrismEditor) {
  const expanded = expandPreset(editor.value);
  if (!expanded) return;
  insertText(editor, expanded.source, 0, editor.value.length, expanded.shapeStart);
  editor.extensions.cursor?.scrollIntoView();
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
