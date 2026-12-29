import { useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { Draft } from "./draft";
import { updatePreview } from "./preview";
import { saveAs } from "./saveAs";
import { SourceEditor } from "./SourceEditor";
import { storyCircle, templates } from "./templates";
import { TimelineView } from "./TimelineView";

const PREVIEW_DELAY_MS = 300;

const views = ["Editor", "Side by side", "Diagram"] as const;
type View = (typeof views)[number];

const narrowScreen = matchMedia("(width < 768px)");

function useIsNarrowScreen() {
  return useSyncExternalStore(
    (onChange) => {
      narrowScreen.addEventListener("change", onChange);
      return () => narrowScreen.removeEventListener("change", onChange);
    },
    () => narrowScreen.matches,
  );
}

export function App() {
  const [draft] = useState(() => new Draft(localStorage, storyCircle.source));
  const [loaded, setLoaded] = useState({ id: 0, source: draft.source });
  const [preview, setPreview] = useState(() => updatePreview(undefined, draft.source));
  const previewTimer = useRef<number>(undefined);

  const [chosenView, setChosenView] = useState<View>("Side by side");
  const isNarrow = useIsNarrowScreen();
  const view = isNarrow && chosenView === "Side by side" ? "Editor" : chosenView;

  const edit = (source: string) => {
    if (source === draft.source) return;
    draft.edit(source);
    clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(
      () => setPreview((previous) => updatePreview(previous, source)),
      PREVIEW_DELAY_MS,
    );
  };

  const load = (source: string) => {
    if (draft.isChanged && !confirm("Replace your unsaved changes?")) return;
    clearTimeout(previewTimer.current);
    draft.load(source);
    setPreview((previous) => updatePreview(previous, draft.source));
    setLoaded(({ id }) => ({ id: id + 1, source: draft.source }));
  };

  const save = async () => {
    const { source } = draft;
    if (await saveAs(source)) draft.markSaved(source);
  };

  return (
    <div className="app" data-view={view}>
      <header>
        <fieldset aria-label="Templates">
          <span aria-hidden="true">Templates:</span>
          {templates.map(({ name, source }) => (
            <button key={name} type="button" onClick={() => load(source)}>
              {name}
            </button>
          ))}
        </fieldset>
        <fieldset aria-label="File">
          <OpenButton onOpen={load} />
          <button type="button" onClick={() => void save()}>
            Save as…
          </button>
        </fieldset>
        <fieldset aria-label="View">
          {views
            .filter((name) => !isNarrow || name !== "Side by side")
            .map((name) => (
              <label key={name}>
                <input
                  type="radio"
                  name="view"
                  checked={name === view}
                  onChange={() => setChosenView(name)}
                />
                {name}
              </label>
            ))}
        </fieldset>
      </header>
      <div className="editor-pane">
        <SourceEditor
          key={loaded.id}
          initialSource={loaded.source}
          onChange={edit}
          onSave={() => void save()}
        />
      </div>
      {preview.error && (
        <pre role="alert" className="error">
          {preview.error}
        </pre>
      )}
      <div className="diagram-pane">
        {preview.timeline && <TimelineView timeline={preview.timeline} />}
      </div>
    </div>
  );
}

function OpenButton({ onOpen }: { onOpen: (source: string) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const openFile = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const file = target.files?.[0];
    target.value = "";
    if (file) onOpen(await file.text());
  };
  return (
    <>
      <button type="button" onClick={() => fileInput.current?.click()}>
        Open…
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".yaml,.yml"
        hidden
        onChange={(event) => void openFile(event)}
      />
    </>
  );
}
