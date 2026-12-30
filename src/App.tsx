import { useRef, useState, useSyncExternalStore } from "react";
import styles from "./App.module.css";
import { Select } from "./design-system/Select";
import { Draft } from "./draft";
import { FileMenu } from "./FileMenu";
import { updatePreview } from "./preview";
import { saveAs } from "./saveAs";
import { SourceEditor } from "./SourceEditor";
import { storyCircle } from "./templates";
import { TimelineView } from "./TimelineView";

const PREVIEW_DELAY_MS = 300;

/** What View offers, in order, and the panes each one shows. */
const views = [
  { name: "Editor", panes: ["source"] },
  { name: "Side by side", panes: ["source", "diagram"] },
  { name: "Diagram", panes: ["diagram"] },
] as const;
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

  const [chosenView, setChosenView] = useState<View["name"]>("Side by side");
  const isNarrow = useIsNarrowScreen();
  // A narrow screen fits one pane.
  const offeredViews = views.filter(({ panes }) => !isNarrow || panes.length === 1);
  const view = offeredViews.find(({ name }) => name === chosenView) ?? views[0];
  const shows = (pane: View["panes"][number]) => view.panes.some((shown) => shown === pane);

  const edit = (source: string) => {
    draft.edit(source);
    clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(
      () => setPreview((previous) => updatePreview(previous, source)),
      PREVIEW_DELAY_MS,
    );
  };

  const load = (source: string) => {
    if (draft.hasUnsavedChanges && !confirm("Replace your unsaved changes?")) return;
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
    <div className="app" style={{ "--pane-count": view.panes.length }}>
      <header className={styles.header}>
        <FileMenu onLoad={load} onSaveAs={() => void save()} />
        {/* Not a heading: the diagram's title is the page's h1. */}
        <span className={styles.title}>{preview.timeline?.title}</span>
        <div className={styles.view}>
          <Select
            label="View"
            options={offeredViews.map(({ name }) => name)}
            value={view.name}
            onChange={setChosenView}
          />
        </div>
      </header>
      {/* Panes are hidden, not unmounted, so the source keeps its cursor and undo history. */}
      <div className="editor-pane" hidden={!shows("source")}>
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
      <div className="diagram-pane" hidden={!shows("diagram")}>
        {preview.timeline && <TimelineView timeline={preview.timeline} />}
      </div>
    </div>
  );
}
