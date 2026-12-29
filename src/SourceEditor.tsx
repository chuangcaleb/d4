import { Editor } from "prism-react-editor";
import { addEditorHotkey } from "prism-react-editor/commands";
import { usePrismEditor } from "prism-react-editor/extensions";
import "prism-react-editor/invisibles.css";
import "prism-react-editor/languages/yaml";
import "prism-react-editor/layout.css";
import "prism-react-editor/prism/languages/yaml";
import "prism-react-editor/search.css";
import { BasicSetup } from "prism-react-editor/setups";
import { useEffect } from "react";
import "./source-editor-theme.css";

interface SourceEditorProps {
  initialSource: string;
  onChange: (source: string) => void;
  onSave: () => void;
}

export function SourceEditor({ initialSource, onChange, onSave }: SourceEditorProps) {
  return (
    <Editor
      language="yaml"
      value={initialSource}
      onUpdate={onChange}
      textareaProps={{ "aria-label": "Timeline YAML" }}
    >
      <BasicSetup />
      <SaveHotkey onSave={onSave} />
    </Editor>
  );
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
