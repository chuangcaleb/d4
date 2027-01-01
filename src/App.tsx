import { CircleAlert } from "lucide-react";
import type { PrismEditor } from "prism-react-editor";
import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import styles from "./App.module.css";
import { Button } from "./design-system/Button";
import { ErrorList } from "./design-system/ErrorList";
import { LinkButton } from "./design-system/LinkButton";
import { ScrollRegion } from "./design-system/ScrollRegion";
import { Select } from "./design-system/Select";
import { Draft } from "./draft";
import { FileMenu } from "./FileMenu";
import { FitToSpace } from "./FitToSpace";
import { updateParseState } from "./parseState";
import { saveAs } from "./saveAs";
import { goToError, SourceEditor } from "./SourceEditor";
import { storyCircle } from "./templates";
import type { SourceError } from "./timeline";
import { TimelineDiagram } from "./TimelineDiagram";

const PARSE_DELAY_MS = 300;
const MAX_ERROR_COUNT = 9;

const views = [
  { name: "Source", panes: ["source"] },
  { name: "Side by side", panes: ["source", "diagram"] },
  { name: "Diagram", panes: ["diagram"] },
] as const;
type View = (typeof views)[number];
type Pane = View["panes"][number] | "errors";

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
  const editor = useRef<PrismEditor>(null);
  const errorsPane = useRef<HTMLElement>(null);
  const parseTimer = useRef<number>(undefined);

  const [chosenView, setChosenView] = useState<View["name"]>("Side by side");
  const isNarrow = useIsNarrowScreen();
  const fitsScreen = ({ panes }: View) => !isNarrow || panes.length === 1;
  const offeredViews = views.filter(fitsScreen);
  const view = offeredViews.find(({ name }) => name === chosenView) ?? views[0];

  const [isFit, setIsFit] = useState(false);
  const zoom = isFit ? "Fit" : "Actual";

  const { errors } = parsed;
  const [isErrorsOpen, setIsErrorsOpen] = useState(false);
  if (isErrorsOpen && errors.length === 0) setIsErrorsOpen(false);
  const errorsPanes: Pane[] = isNarrow ? ["errors"] : ["source", "errors"];
  const panes: readonly Pane[] = isErrorsOpen ? errorsPanes : view.panes;
  const shows = (pane: Pane) => panes.includes(pane);
  const cappedCount = errors.length > MAX_ERROR_COUNT ? `${MAX_ERROR_COUNT}+` : errors.length;
  const errorCountText = `${cappedCount} ${errors.length === 1 ? "error" : "errors"}`;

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

  const openErrors = () => {
    flushSync(() => setIsErrorsOpen(true));
    errorsPane.current?.focus();
  };

  const goTo = (error: SourceError) => {
    flushSync(() => {
      if (isNarrow) {
        setChosenView("Source");
        setIsErrorsOpen(false);
      } else if (chosenView === "Diagram") {
        setChosenView("Side by side");
      }
    });
    if (editor.current) goToError(editor.current, parsed.source, error);
  };

  const fixErrors = <LinkButton onClick={openErrors}>Fix errors.</LinkButton>;

  return (
    <div className={styles.app} style={{ "--pane-count": panes.length }}>
      <header className={styles.header}>
        <FileMenu onLoad={load} onSaveAs={() => void save()} />
        <h1 className={styles.title}>{parsed.timeline?.title || "Untitled timeline"}</h1>
        <div className={styles.controls}>
          {errors.length > 0 && (
            <Button
              className={styles.errorCount}
              aria-pressed={isErrorsOpen}
              onClick={() => setIsErrorsOpen(!isErrorsOpen)}
            >
              <CircleAlert aria-hidden="true" />
              {errorCountText}
            </Button>
          )}
          <Select
            label="View"
            options={offeredViews.map(({ name }) => name)}
            value={view.name}
            onChange={(name) => {
              setChosenView(name);
              setIsErrorsOpen(false);
            }}
          />
        </div>
      </header>
      <output className={styles.status}>{errors.length > 0 ? errorCountText : "No errors"}</output>
      <section
        aria-label="Source"
        className={`${styles.pane} ${styles.source}`}
        hidden={!shows("source")}
      >
        <SourceEditor
          key={loaded.id}
          ref={editor}
          parsed={parsed}
          initialSource={loaded.source}
          onChange={edit}
          onSave={() => void save()}
        />
      </section>
      <div className={`${styles.pane} ${styles.diagram}`} hidden={!shows("diagram")}>
        {parsed.timeline ? (
          <>
            <div
              className={`${styles.corners} ${isFit ? styles.belowDiagram : styles.overDiagram}`}
            >
              {errors.length > 0 && (
                <p className={styles.notice}>Showing last valid rendered diagram. {fixErrors}</p>
              )}
              <div className={styles.zoom}>
                <Button aria-label={`Zoom: ${zoom}`} onClick={() => setIsFit(!isFit)}>
                  {zoom}
                </Button>
              </div>
            </div>
            <ScrollRegion label="Diagram" className={styles.scroller}>
              <FitToSpace isFit={isFit}>
                <TimelineDiagram timeline={parsed.timeline} />
              </FitToSpace>
            </ScrollRegion>
          </>
        ) : (
          <p className={styles.emptyNotice}>No last diagram to render. {fixErrors}</p>
        )}
      </div>
      {shows("errors") && (
        <section
          ref={errorsPane}
          aria-label="Errors"
          tabIndex={-1}
          className={`${styles.pane} ${styles.errors}`}
        >
          <ErrorList errors={errors.map((error) => ({ ...error, onSelect: () => goTo(error) }))} />
        </section>
      )}
    </div>
  );
}
