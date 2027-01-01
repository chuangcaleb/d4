import { useState, useSyncExternalStore } from "react";

const views = [
  { name: "Source", panes: ["source"] },
  { name: "Side by side", panes: ["source", "diagram"] },
  { name: "Diagram", panes: ["diagram"] },
] as const;
type View = (typeof views)[number];
type ViewName = View["name"] | "Export";
type Pane = View["panes"][number] | "errors" | "export";

interface ViewSelect {
  options: readonly ViewName[];
  value: ViewName;
  onChange: (name: ViewName) => void;
}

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

/** Which Panes show: those of the chosen View, unless the Errors or Export pane is open. */
export function usePanes(hasErrors: boolean) {
  const isNarrow = useIsNarrowScreen();
  const [chosenView, setChosenView] = useState<View["name"]>("Side by side");
  const [openPane, setOpenPane] = useState<"errors" | "export">();
  const [isPhonePreviewing, setIsPhonePreviewing] = useState(false);
  if (openPane === "errors" && !hasErrors) setOpenPane(undefined);

  const offeredViews = views.filter(({ panes }) => !isNarrow || panes.length === 1);
  const view = offeredViews.find(({ name }) => name === chosenView) ?? views[0];
  const viewNames = offeredViews.map(({ name }) => name);

  const closePane = () => setOpenPane(undefined);

  const chooseView = (name: ViewName) => {
    if (name === "Export") return;
    setChosenView(name);
    closePane();
  };

  const showSource = () => {
    if (isNarrow) chooseView("Source");
    else if (chosenView === "Diagram") setChosenView("Side by side");
  };

  const openExport = () => {
    setIsPhonePreviewing(false);
    setOpenPane("export");
  };

  const isExporting = openPane === "export";
  const exportPanes: Pane[] = isNarrow
    ? [isPhonePreviewing ? "diagram" : "export"]
    : ["export", "diagram"];
  const errorsPanes: Pane[] = isNarrow ? ["errors"] : ["source", "errors"];
  const panesWhenOpen = { errors: errorsPanes, export: exportPanes };
  const panes: readonly Pane[] = openPane ? panesWhenOpen[openPane] : view.panes;

  let viewSelect: ViewSelect = { options: viewNames, value: view.name, onChange: chooseView };
  if (isExporting && isNarrow) {
    viewSelect = {
      options: ["Export", "Diagram"],
      value: isPhonePreviewing ? "Diagram" : "Export",
      onChange: (name) => setIsPhonePreviewing(name === "Diagram"),
    };
  } else if (isExporting) {
    viewSelect = { ...viewSelect, options: ["Export", ...viewNames], value: "Export" };
  }

  return {
    panes,
    viewSelect,
    openPane,
    openErrors: () => setOpenPane("errors"),
    openExport,
    closePane,
    showSource,
  };
}
