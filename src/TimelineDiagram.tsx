import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { LinkSummary } from "./design-system/LinkButton";
import {
  MIN_ENTRY_HEIGHT_REM,
  INTERVAL_PADDING_REM,
  computeLayout,
  LINE_HEIGHT_REM,
  shareLines,
  MIN_TEXT_LINES,
  type Block,
  type Layout,
} from "./layout";
import styles from "./TimelineDiagram.module.css";
import { SAME_POSITION, type Entry, type Lane, type Timeline } from "./timeline";

const ROUNDING_TOLERANCE_LINES = 0.05;
const LANE_GAP = "var(--d4-space-xl)";

const percent = (position: number) => `${position * 100}%`;

interface TimelineDiagramProps {
  timeline: Timeline;
  hasCredit?: boolean;
  hasMore?: boolean;
  /** Shows every Entry's whole text, however tall that makes the Diagram. */
  isExpanded?: boolean;
  hasTitle?: boolean;
  onCollapsedCount?: ((count: number) => void) | undefined;
}

export function TimelineDiagram({
  timeline,
  hasCredit = true,
  hasMore = true,
  isExpanded = false,
  hasTitle = true,
  onCollapsedCount,
}: TimelineDiagramProps) {
  const layout = computeLayout(timeline, isExpanded);
  const reportCollapsed = useCollapsedTotal(onCollapsedCount);
  const grid = gridRows(layout.positions);
  const style = {
    "--line-height": `${LINE_HEIGHT_REM}rem`,
    "--interval-padding": `${INTERVAL_PADDING_REM}rem`,
    gridTemplateColumns: columnTemplate(timeline.lanes),
    gridTemplateRows: grid.template,
  } satisfies CSSProperties;
  return (
    <div className={hasMore ? styles.diagram : `${styles.diagram} ${styles.withoutMore}`}>
      {hasTitle && timeline.title && <h2 className={styles.title}>{timeline.title}</h2>}
      <div className={styles.timeline} style={style}>
        {layout.lanes.map(({ lane, blocks }, index) => (
          <LaneDiagram
            key={lane.key}
            lane={lane}
            blocks={blocks}
            grid={grid}
            column={`lane${index}`}
            isExpanded={isExpanded}
            onCollapsed={reportCollapsed}
          />
        ))}
        {hasCredit && <p className={styles.credit}>Made with d4.chuangcaleb.com</p>}
      </div>
    </div>
  );
}

type ReportCollapsed = (block: string, count: number) => void;

function useCollapsedTotal(onTotal: ((total: number) => void) | undefined): ReportCollapsed {
  const counts = useRef(new Map<string, number>());
  return useCallback(
    (block, count) => {
      counts.current.set(block, count);
      onTotal?.([...counts.current.values()].reduce((total, each) => total + each, 0));
    },
    [onTotal],
  );
}

function columnTemplate(lanes: Lane[]) {
  const columns = lanes.map((lane, index) => {
    const previous = lanes[index - 1];
    const flush = !previous || (previous.type === "interval" && lane.type === "interval");
    return `${flush ? "" : `${LANE_GAP} `}[lane${index}] minmax(var(--d4-lane-min), var(--d4-lane-max))`;
  });
  return columns.join(" ");
}

type Grid = ReturnType<typeof gridRows>;

function gridRows(positions: Layout["positions"]) {
  const gaps = positions.slice(1).map((position, index) => position - (positions[index] ?? 0));
  const smallestGap = Math.min(...gaps);
  const proportionsFromOneUp = gaps.map((gap) => gap / smallestGap);
  const rows = proportionsFromOneUp.map((share, index) => `minmax(0, ${share}fr) [p${index + 1}]`);

  const line = (position: number) =>
    `p${positions.findIndex((other) => Math.abs(other - position) < SAME_POSITION)}`;
  return {
    template: `auto [p0] ${rows.join(" ")} auto [past-end]`,
    scale: `${line(0)} / ${line(1)}`,
    pastEnd: `${line(1)} / past-end`,
    area: ({ start, end }: Block) => `${line(start)} / ${line(end)}`,
    areaPastEnd: ({ start }: Block) => `${line(start)} / past-end`,
  };
}

function LaneDiagram({
  lane,
  blocks,
  grid,
  column,
  isExpanded,
  onCollapsed,
}: {
  lane: Lane;
  blocks: Block[];
  grid: Grid;
  column: string;
  isExpanded: boolean;
  onCollapsed: ReportCollapsed;
}) {
  return (
    <section className={styles.lane} data-type={lane.type} style={{ gridColumn: column }}>
      <h3 className={styles.laneLabel}>{lane.label}</h3>
      {blocks.map((block) => (
        <InvisibleSizer
          key={block.start}
          type={lane.type}
          block={block}
          grid={grid}
          isExpanded={isExpanded}
        />
      ))}
      <ol>
        {blocks.map((block) => (
          <VisibleBlock
            key={block.start}
            type={lane.type}
            entries={block.entries}
            gridRow={block.canPassEnd ? grid.areaPastEnd(block) : grid.area(block)}
            isExpanded={isExpanded}
            onCollapsed={onCollapsed}
          />
        ))}
      </ol>
      {lane.type === "point" && (
        <div
          className={styles.dots}
          aria-hidden="true"
          style={{ gridRow: grid.scale, minBlockSize: `${MIN_ENTRY_HEIGHT_REM}rem` }}
        >
          {lane.entries.map(({ key, position }) => (
            <div key={key} style={{ top: percent(position) }} />
          ))}
        </div>
      )}
    </section>
  );
}

function InvisibleSizer({
  type,
  block,
  grid,
  isExpanded,
}: {
  type: Lane["type"];
  block: Block;
  grid: Grid;
  isExpanded: boolean;
}) {
  if (block.reserves === "nothing") return null;
  const isPastEnd = block.reserves === "text past the end";
  const showsAll = isExpanded || isPastEnd;
  const maxLines = block.reserves === "labels" ? 0 : showsAll ? undefined : MIN_TEXT_LINES;
  return (
    <div
      className={`${styles.reserved} ${styles[type]}`}
      style={{ gridRow: isPastEnd ? grid.pastEnd : grid.area(block) }}
    >
      {block.entries.map((entry) => (
        <EntryText key={entry.key} entry={entry} maxLines={maxLines} />
      ))}
    </div>
  );
}

function VisibleBlock({
  type,
  entries,
  gridRow,
  isExpanded,
  onCollapsed,
}: {
  type: Lane["type"];
  entries: Entry[];
  gridRow: string;
  isExpanded: boolean;
  onCollapsed: ReportCollapsed;
}) {
  const availableSpace = useRef<HTMLLIElement>(null);
  const [fit, setFit] = useState<{ lines: number; isCollapsible: boolean }[]>([]);
  const blockName = useId();

  useLayoutEffect(() => {
    const space = availableSpace.current;
    if (!space || isExpanded) return;
    const measure = () => setFit(fitText(space));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(space);
    // A late font can rewrap text without resizing the space, but it always resizes these.
    for (const text of space.querySelectorAll(`.${styles.heading}, summary`))
      observer.observe(text);
    return () => observer.disconnect();
  }, [entries, isExpanded]);

  const fitted = isExpanded ? [] : fit;
  const collapsed = entries.filter(
    (entry, index) => entry.text && fitted[index]?.isCollapsible,
  ).length;
  useEffect(() => {
    onCollapsed(blockName, collapsed);
    return () => onCollapsed(blockName, 0);
  }, [blockName, collapsed, onCollapsed]);

  return (
    <li ref={availableSpace} className={styles[type]} style={{ gridRow }}>
      <div className={styles.block}>
        {entries.map((entry, index) => (
          <EntryText
            key={entry.key}
            entry={entry}
            maxLines={fitted[index]?.lines}
            isCollapsible={Boolean(entry.text) && fitted[index]?.isCollapsible}
            blockName={blockName}
          />
        ))}
      </div>
    </li>
  );
}

const heightBeforeScaling = (element: HTMLElement) => parseFloat(getComputedStyle(element).height);

function fitText(space: HTMLElement): { lines: number; isCollapsible: boolean }[] {
  let room = space.clientHeight;
  let lineHeight = 1;
  const needed = [...space.querySelectorAll<HTMLElement>(`.${styles.entry}`)].map((entry) => {
    const text = entry.querySelector("p");
    if (!text) return 0;
    lineHeight = parseFloat(getComputedStyle(text).lineHeight);
    room -= heightBeforeScaling(entry) - heightBeforeScaling(text);
    return Math.round(text.scrollHeight / lineHeight);
  });
  const available = Math.floor(room / lineHeight + ROUNDING_TOLERANCE_LINES);
  return shareLines(available, needed).map((lines, index) => ({
    lines,
    isCollapsible: lines < (needed[index] ?? 0),
  }));
}

function EntryText({
  entry,
  maxLines,
  isCollapsible = false,
  blockName,
}: {
  entry: Entry;
  maxLines: number | undefined;
  isCollapsible?: boolean | undefined;
  blockName?: string;
}) {
  return (
    <div className={styles.entry}>
      <div className={styles.heading}>
        <h4>{entry.label}</h4>{" "}
        {isCollapsible && maxLines === 0 && <span className={styles.fullyCollapsed}>…</span>}
        <details
          name={blockName}
          className={isCollapsible ? styles.more : `${styles.more} ${styles.notCollapsible}`}
        >
          <LinkSummary
            onKeyDown={(event) => {
              if (event.key === "Escape")
                event.currentTarget.closest("details")?.removeAttribute("open");
            }}
          >
            <span className={styles.whenClosed}>
              <ActionName action="More" label={entry.label} />
            </span>
            <span className={styles.whenOpen}>
              <ActionName action="Less" label={entry.label} />
            </span>
          </LinkSummary>
        </details>
      </div>
      <p
        className={[
          styles.text,
          entry.text ? "" : styles.noText,
          maxLines === undefined ? "" : styles.collapsed,
        ].join(" ")}
        style={{ "--max-lines": maxLines }}
      >
        {entry.text || "No text yet"}
      </p>
    </div>
  );
}

function ActionName({ action, label }: { action: "More" | "Less"; label: string }) {
  return (
    <>
      <span aria-hidden="true">{action}</span>
      <span className={styles.spoken}>{`${action}: ${label}`}</span>
    </>
  );
}
