import type { Ref } from "react";
import type { ExportOptions } from "./exportOptions";
import styles from "./ExportSheet.module.css";
import type { Timeline } from "./timeline";
import { TimelineDiagram } from "./TimelineDiagram";

const SAME_ON_EVERY_DEVICE = {
  "--d4-font-size-diagram": "var(--d4-font-size-export)",
  "--d4-lane-min": "var(--d4-lane-max)",
};

const MARGINS: Record<ExportOptions["margin"], string> = {
  Narrow: "var(--d4-export-margin-narrow)",
  Normal: "var(--d4-export-margin-normal)",
  Wide: "var(--d4-export-margin-wide)",
};

interface ExportSheetProps {
  ref: Ref<HTMLDivElement>;
  timeline: Timeline;
  options: ExportOptions;
  onCollapsedCount: (count: number) => void;
}

export function ExportSheet({ ref, timeline, options, onCollapsedCount }: ExportSheetProps) {
  return (
    <div
      ref={ref}
      className={styles.sheet}
      style={{ ...SAME_ON_EVERY_DEVICE, "--d4-diagram-padding": MARGINS[options.margin] }}
      data-color-scheme={options.colours.toLowerCase()}
      data-sheet
    >
      <TimelineDiagram
        timeline={timeline}
        hasMore={false}
        hasTitle={options.title === "Show"}
        isExpanded={options.text === "Expanded"}
        onCollapsedCount={onCollapsedCount}
      />
    </div>
  );
}
