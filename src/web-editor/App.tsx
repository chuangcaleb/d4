import { CircleAlert } from "lucide-react";
import type { PrismEditor } from "prism-react-editor";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import styles from "./App.module.css";
import { Button } from "../design-system/button/Button";
import { ErrorList } from "../design-system/error/ErrorList";
import { LinkButton } from "../design-system/button/LinkButton";
import { ScrollRegion } from "../design-system/ScrollRegion";
import { Select } from "../design-system/popup/Select";
import { drawImage } from "../export/file/drawExport";
import { ExportForm } from "../export/ExportForm";
import { useExportOptions } from "../export/exportOptions";
import { useExportSheet } from "../export/useExportSheet";
import { standaloneHtmlPage } from "../export/file/htmlPage";
import { ExportSheet } from "../export/ExportSheet";
import { FileMenu } from "./FileMenu";
import { FitToSpace } from "./FitToSpace";
import { expandPresetInEditor, goToError, SourceEditor } from "../source-editor/SourceEditor";
import type { SourceError } from "../timeline/timeline";
import { expandPreset } from "../timeline/presets/expandPreset";
import { TimelineDiagram } from "../timeline/diagram/TimelineDiagram";
import { useDraft } from "../draft/useDraft";
import { usePanes } from "./usePanes";

const MAX_ERROR_COUNT = 9;

const focusOnMount = (element: HTMLElement | null) => element?.focus();

export function App() {
  const { loaded, parsed, edit, load, save } = useDraft();
  const { errors } = parsed;
  const { panes, viewSelect, openPane, ...changePanes } = usePanes(errors.length > 0);
  const isExporting = openPane === "export";
  const shows = (pane: (typeof panes)[number]) => panes.includes(pane);

  const [isDiagramFit, setIsDiagramFit] = useState(false);
  const [isExportFit, setIsExportFit] = useState(true);
  const isFit = isExporting ? isExportFit : isDiagramFit;
  const setIsFit = isExporting ? setIsExportFit : setIsDiagramFit;
  const exportPadding = isFit ? styles.exportAtFit : styles.exportAtActual;
  const zoom = isFit ? "Fit" : "Actual";

  const exportOptions = useExportOptions();

  const editor = useRef<PrismEditor>(null);
  const errorsPane = useRef<HTMLElement>(null);
  const exportSheet = useExportSheet();
  const fileButton = useRef<HTMLButtonElement>(null);

  const title = parsed.timeline?.title || "Untitled timeline";
  const cappedCount = errors.length > MAX_ERROR_COUNT ? `${MAX_ERROR_COUNT}+` : errors.length;
  const errorCountText = `${cappedCount} ${errors.length === 1 ? "error" : "errors"}`;

  const openExport = () => {
    setIsExportFit(true);
    exportOptions.reset(parsed.timeline?.title);
    changePanes.openExport();
  };

  const closeExport = () => {
    flushSync(changePanes.closePane);
    fileButton.current?.focus();
  };

  const exportedSheet = () => {
    if (!exportSheet.element) throw new Error("there is no Diagram to export");
    return exportSheet.element;
  };
  const draw = async (mimeType: string, scale: number) =>
    drawImage(exportedSheet(), mimeType, scale);
  const drawPage = async () => standaloneHtmlPage(exportedSheet(), title);

  const openErrors = () => {
    flushSync(changePanes.openErrors);
    errorsPane.current?.focus();
  };

  const goTo = (error: SourceError) => {
    flushSync(changePanes.showSource);
    if (editor.current) goToError(editor.current, parsed.source, error);
  };

  const canExpandPreset = () => expandPreset(editor.current?.value ?? "") !== undefined;

  const showExpandedPreset = () => {
    flushSync(changePanes.showSource);
    if (editor.current) expandPresetInEditor(editor.current);
  };

  const fixErrors = <LinkButton onClick={openErrors}>Fix errors.</LinkButton>;
  const lastValidNotice = errors.length > 0 && (
    <p className={styles.notice}>Showing last valid rendered diagram. {fixErrors}</p>
  );

  return (
    <div className={styles.app} style={{ "--pane-count": panes.length }}>
      <title>{title}</title>
      <header className={styles.header}>
        {isExporting && <Button onClick={closeExport}>Close export</Button>}
        <div hidden={isExporting}>
          <FileMenu
            buttonRef={fileButton}
            onLoad={load}
            onSaveAs={() => void save()}
            onExport={parsed.timeline && openExport}
            canExpandPreset={canExpandPreset}
            onExpandPreset={showExpandedPreset}
          />
        </div>
        <h1 className={styles.title}>{title}</h1>
        <div className={styles.controls}>
          {errors.length > 0 && !isExporting && (
            <Button
              className={styles.errorCount}
              aria-pressed={openPane === "errors"}
              onClick={openPane === "errors" ? changePanes.closePane : changePanes.openErrors}
            >
              <CircleAlert aria-hidden="true" />
              {errorCountText}
            </Button>
          )}
          <Select label="View" {...viewSelect} />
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
          ref={focusOnMount}
          aria-label="Export"
          tabIndex={-1}
          className={`${styles.pane} ${styles.export}`}
          hidden={!shows("export")}
        >
          {lastValidNotice}
          <ExportForm
            form={exportOptions.form}
            options={exportOptions.options}
            sheetSize={exportSheet.size}
            collapsedCount={exportSheet.collapsedCount}
            draw={draw}
            drawPage={drawPage}
          />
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
                  <ExportSheet
                    ref={exportSheet.ref}
                    timeline={parsed.timeline}
                    options={exportOptions.options}
                  />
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
