import type { Ref } from "react";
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
}

/** Everything that an Export shows. */
export function ExportSheet({ ref, timeline }: ExportSheetProps) {
  return (
    <div ref={ref} className={styles.sheet} style={SAME_ON_EVERY_DEVICE}>
      <TimelineDiagram timeline={timeline} hasMore={false} />
    </div>
  );
}
