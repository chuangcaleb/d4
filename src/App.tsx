import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import styles from "./App.module.css";
import { ErrorMessage, GoToErrorBanner } from "./design-system/ErrorMessage";
import { Select } from "./design-system/Select";
import { Draft } from "./draft";
import { FileMenu } from "./FileMenu";
import { updateParseState } from "./parseState";
import { saveAs } from "./saveAs";
import { SourceEditor } from "./SourceEditor";
import { storyCircle } from "./templates";
import { TimelineDiagram } from "./TimelineDiagram";

const PARSE_DELAY_MS = 300;

const views = [
  { name: "Source", panes: ["source"] },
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
  const [parsed, setParsed] = useState(() => updateParseState(undefined, draft.source));
  const errorMessage = useRef<HTMLPreElement>(null);
  const parseTimer = useRef<number>(undefined);

  const [chosenView, setChosenView] = useState<View["name"]>("Side by side");
  const isNarrow = useIsNarrowScreen();
  const fitsScreen = ({ panes }: View) => !isNarrow || panes.length === 1;
  const offeredViews = views.filter(fitsScreen);
  const view = offeredViews.find(({ name }) => name === chosenView) ?? views[0];
  const shows = (pane: View["panes"][number]) => view.panes.some((shown) => shown === pane);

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
    if (await saveAs(source)) draft.markSaved(source);
  };

  const showError = () => {
    flushSync(() => setChosenView("Source"));
    errorMessage.current?.focus();
  };

  return (
    <div className={styles.app} style={{ "--pane-count": view.panes.length }}>
      <header className={styles.header}>
        <FileMenu onLoad={load} onSaveAs={() => void save()} />
        <h1 className={styles.title}>{parsed.timeline?.title || "Untitled timeline"}</h1>
        <div className={styles.view}>
          <Select
            label="View"
            options={offeredViews.map(({ name }) => name)}
            value={view.name}
            onChange={setChosenView}
          />
        </div>
      </header>
      <section
        aria-label="Source"
        className={`${styles.pane} ${styles.source}`}
        hidden={!shows("source")}
      >
        <SourceEditor
          key={loaded.id}
          initialSource={loaded.source}
          onChange={edit}
          onSave={() => void save()}
        />
        {parsed.error && <ErrorMessage ref={errorMessage}>{parsed.error}</ErrorMessage>}
      </section>
      <div className={`${styles.pane} ${styles.diagram}`} hidden={!shows("diagram")}>
        {parsed.error && !shows("source") && (
          <GoToErrorBanner actionLabel="Go to Source" onAction={showError}>
            The source has an error.
          </GoToErrorBanner>
        )}
        {parsed.timeline && (
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Safari's keyboard can't scroll it without focus.
          <section aria-label="Diagram" tabIndex={0} className={styles.scroller}>
            <TimelineDiagram timeline={parsed.timeline} />
          </section>
        )}
      </div>
    </div>
  );
}
