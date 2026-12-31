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
import { offsetOf } from "./markedSource";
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

/** Focuses the editor with the cursor on the error, in the middle of the pane. */
export function goToError({ container, lines, textarea, value }: PrismEditor, error: SourceError) {
  const line = lines?.[error.line ?? 1];
  if (!container || !textarea || !line) return;
  const offset = offsetOf(value, error);
  textarea.focus({ preventScroll: true });
  textarea.setSelectionRange(offset, offset);
  const pane = container.getBoundingClientRect();
  container.scrollTop += line.getBoundingClientRect().top - pane.top - pane.height / 2;
  container.scrollLeft = 0;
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
