import type { Ref } from "react";
import type { ExportOptions } from "./exportOptions";
import styles from "./ExportSheet.module.css";
import type { Timeline } from "./timeline";
import { TimelineDiagram } from "./TimelineDiagram";

const SAME_ON_EVERY_DEVICE = {
  "--d4-font-size-diagram": "var(--d4-font-size-export)",
  "--d4-lane-min": "var(--d4-lane-max)",
};

interface ExportSheetProps {
  ref: Ref<HTMLDivElement>;
  timeline: Timeline;
  options: ExportOptions;
}

export function ExportSheet({ ref, timeline, options }: ExportSheetProps) {
  return (
    <div
      ref={ref}
      className={styles.sheet}
      style={SAME_ON_EVERY_DEVICE}
      data-color-scheme={options.colours.toLowerCase()}
      data-sheet
    >
      <TimelineDiagram timeline={timeline} hasMore={false} />
    </div>
  );
}
