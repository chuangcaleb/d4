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
import { drawPng } from "./drawExport";
import { ExportForm } from "./ExportForm";
import { ExportSheet } from "./ExportSheet";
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
const exportViews = ["Export", "Diagram"] as const;
type ExportView = (typeof exportViews)[number];
type Pane = View["panes"][number] | "errors" | "export";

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
  const exportPane = useRef<HTMLElement>(null);
  const exportSheet = useRef<HTMLDivElement>(null);
  const fileButton = useRef<HTMLButtonElement>(null);
  const parseTimer = useRef<number>(undefined);

  const [chosenView, setChosenView] = useState<View["name"]>("Side by side");
  const isNarrow = useIsNarrowScreen();
  const fitsScreen = ({ panes }: View) => !isNarrow || panes.length === 1;
  const offeredViews = views.filter(fitsScreen);
  const view = offeredViews.find(({ name }) => name === chosenView) ?? views[0];

  const [exportView, setExportView] = useState<ExportView>();
  const isExporting = exportView !== undefined;

  const [isDiagramFit, setIsDiagramFit] = useState(false);
  const [isExportFit, setIsExportFit] = useState(true);
  const isFit = isExporting ? isExportFit : isDiagramFit;
  const setIsFit = isExporting ? setIsExportFit : setIsDiagramFit;
  const exportPadding = isFit ? styles.exportAtFit : styles.exportAtActual;
  const zoom = isFit ? "Fit" : "Actual";

  const { errors } = parsed;
  const [isErrorsOpen, setIsErrorsOpen] = useState(false);
  if (isErrorsOpen && errors.length === 0) setIsErrorsOpen(false);
  const errorsPanes: Pane[] = isNarrow ? ["errors"] : ["source", "errors"];
  const viewNames = offeredViews.map(({ name }) => name);
  const shownExportView = isNarrow && exportView === "Diagram" ? "Diagram" : "Export";
  const exportViewOptions = isNarrow ? exportViews : (["Export", ...viewNames] as const);
  const phoneExportPane = shownExportView === "Export" ? "export" : "diagram";
  const exportPanes: Pane[] = isNarrow ? [phoneExportPane] : ["export", "diagram"];
  const panes: readonly Pane[] = isExporting
    ? exportPanes
    : isErrorsOpen
      ? errorsPanes
      : view.panes;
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

  const chooseView = (name: View["name"] | ExportView) => {
    if (name === "Export" || (isExporting && isNarrow && name === "Diagram")) {
      setExportView(name);
      return;
    }
    setChosenView(name);
    setIsErrorsOpen(false);
    setExportView(undefined);
  };

  const openExport = () => {
    flushSync(() => {
      setExportView("Export");
      setIsExportFit(true);
    });
    exportPane.current?.focus();
  };

  const closeExport = () => {
    flushSync(() => setExportView(undefined));
    fileButton.current?.focus();
  };

  const draw = async () => {
    if (!exportSheet.current) throw new Error("there is no Diagram to export");
    return drawPng(exportSheet.current);
  };

  const openErrors = () => {
    flushSync(() => {
      setExportView(undefined);
      setIsErrorsOpen(true);
    });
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
  const lastValidNotice = errors.length > 0 && (
    <p className={styles.notice}>Showing last valid rendered diagram. {fixErrors}</p>
  );

  return (
    <div className={styles.app} style={{ "--pane-count": panes.length }}>
      <header className={styles.header}>
        {isExporting && <Button onClick={closeExport}>Close export</Button>}
        {/* Unmounting a menu as it closes makes Base UI focus an unrelated control. */}
        <div hidden={isExporting}>
          <FileMenu
            buttonRef={fileButton}
            onLoad={load}
            onSaveAs={() => void save()}
            onExport={parsed.timeline && openExport}
          />
        </div>
        <h1 className={styles.title}>{parsed.timeline?.title || "Untitled timeline"}</h1>
        <div className={styles.controls}>
          {errors.length > 0 && !isExporting && (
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
            options={isExporting ? exportViewOptions : viewNames}
            value={isExporting ? shownExportView : view.name}
            onChange={chooseView}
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
      {isExporting && (
        <section
          ref={exportPane}
          aria-label="Export"
          tabIndex={-1}
          className={`${styles.pane} ${styles.export}`}
          hidden={!shows("export")}
        >
          {lastValidNotice}
          <ExportForm title={parsed.timeline?.title} draw={draw} />
        </section>
      )}
      <div
        className={`${styles.pane} ${styles.diagram} ${isExporting ? styles.behindExport : ""}`}
        hidden={!shows("diagram")}
      >
        {parsed.timeline ? (
          <>
            <div
              className={`${styles.corners} ${isFit && !isExporting ? styles.belowDiagram : styles.overDiagram}`}
            >
              {!isExporting && lastValidNotice}
              <div className={styles.zoom}>
                <Button aria-label={`Zoom: ${zoom}`} onClick={() => setIsFit(!isFit)}>
                  {zoom}
                </Button>
              </div>
            </div>
            <ScrollRegion
              label="Diagram"
              className={`${styles.scroller} ${isExporting ? exportPadding : ""}`}
            >
              <FitToSpace isFit={isFit} isCentered={isExporting}>
                {isExporting ? (
                  <ExportSheet ref={exportSheet} timeline={parsed.timeline} />
                ) : (
                  <TimelineDiagram timeline={parsed.timeline} />
                )}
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
