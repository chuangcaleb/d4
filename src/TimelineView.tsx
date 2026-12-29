import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
  ENTRY_HEIGHT,
  INTERVAL_PADDING,
  layOut,
  LINE_HEIGHT,
  shareLines,
  TEXT_LINES,
  type Block,
  type Layout,
} from "./layout";
import { SAME_POSITION, type Entry, type Lane, type Timeline } from "./timeline";

const percent = (position: number) => `${position * 100}%`;

export function TimelineView({ timeline }: { timeline: Timeline }) {
  const layout = layOut(timeline);
  const grid = gridRows(layout.positions);
  const points = timeline.lanes.flatMap((lane) => (lane.type === "point" ? lane.entries : []));
  const style = {
    "--lanes": timeline.lanes.length,
    "--line-height": `${LINE_HEIGHT}rem`,
    "--interval-padding": `${INTERVAL_PADDING}rem`,
    gridTemplateRows: grid.template,
  } as CSSProperties; // CSSProperties doesn't know custom properties.
  return (
    <>
      {timeline.title && <h1>{timeline.title}</h1>}
      <section aria-label="Timeline">
        <div className="timeline" style={style}>
          <div
            className="guides"
            aria-hidden="true"
            style={{ gridRow: grid.scale, minBlockSize: `${ENTRY_HEIGHT}rem` }}
          >
            {[...new Set(points.map(({ position }) => position))].map((position) => (
              <div key={position} style={{ top: percent(position) }} />
            ))}
          </div>
          {layout.lanes.map(({ lane, blocks }, index) => (
            <LaneView key={lane.key} lane={lane} blocks={blocks} grid={grid} column={index + 1} />
          ))}
        </div>
      </section>
    </>
  );
}

type Grid = ReturnType<typeof gridRows>;

/** Rows: lane labels, one for each gap between positions, then text past the end. */
function gridRows(positions: Layout["positions"]) {
  const gaps = positions.slice(1).map((position, index) => position - (positions[index] ?? 0));
  // Rows below 1fr would not stay proportional while the height is automatic.
  const smallest = Math.min(...gaps);
  const rows = gaps.map((gap, index) => `minmax(0, ${gap / smallest}fr) [p${index + 1}]`);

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

function LaneView({
  lane,
  blocks,
  grid,
  column,
}: {
  lane: Lane;
  blocks: Block[];
  grid: Grid;
  column: number;
}) {
  return (
    <section className="lane" style={{ gridColumn: column }}>
      <h2>{lane.label}</h2>
      {blocks.map((block) => (
        <ReservedSpace key={block.start} type={lane.type} block={block} grid={grid} />
      ))}
      <ol>
        {blocks.map((block) => (
          <li
            key={block.start}
            className={lane.type}
            style={{ gridRow: block.canPassEnd ? grid.areaPastEnd(block) : grid.area(block) }}
          >
            <BlockText entries={block.entries} />
          </li>
        ))}
      </ol>
      {lane.type === "point" && (
        <div className="dots" aria-hidden="true" style={{ gridRow: grid.scale }}>
          {lane.entries.map(({ key, position }) => (
            <div key={key} style={{ top: percent(position) }} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Invisible copy of the text that must fit, which makes the timeline tall enough for it. */
function ReservedSpace({ type, block, grid }: { type: Lane["type"]; block: Block; grid: Grid }) {
  if (block.reserves === "nothing") return null;
  const isPastEnd = block.reserves === "text past the end";
  const lines = block.reserves === "labels" ? 0 : isPastEnd ? undefined : TEXT_LINES;
  return (
    <div
      className={`reserved ${type}`}
      style={{ gridRow: isPastEnd ? grid.pastEnd : grid.area(block) }}
    >
      {block.entries.map((entry) => (
        <EntryText key={entry.key} entry={entry} lines={lines} />
      ))}
    </div>
  );
}

/** Shows as much text as fits. An entry whose text is cut can be opened over what follows it. */
function BlockText({ entries }: { entries: Entry[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ lines: number; isCut: boolean }[]>([]);
  const [openKey, setOpenKey] = useState<string>();

  useLayoutEffect(() => {
    // The list item's height is the space available, even while an open entry covers more.
    const space = box.current?.parentElement;
    if (!space) return;
    const measure = () => setFit(fitText(space));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(space);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={openKey === undefined ? "block" : "block open"}>
      {entries.map((entry, index) => {
        const isOpen = entry.key === openKey;
        return (
          <EntryText
            key={entry.key}
            entry={entry}
            lines={isOpen ? undefined : fit[index]?.lines}
            toggle={
              (isOpen || (Boolean(entry.text) && fit[index]?.isCut)) && {
                isOpen,
                onToggle: () => setOpenKey(isOpen ? undefined : entry.key),
                onClose: () => setOpenKey(undefined),
              }
            }
          />
        );
      })}
    </div>
  );
}

/** Measures how many lines of each entry fit in the space. */
function fitText(space: HTMLElement): { lines: number; isCut: boolean }[] {
  let room = space.clientHeight;
  let lineHeight = 1;
  const needed = [...space.querySelectorAll<HTMLElement>(".entry")].map((entry) => {
    const text = entry.querySelector("p");
    if (!text) return 0;
    lineHeight = parseFloat(getComputedStyle(text).lineHeight);
    room -= entry.getBoundingClientRect().height - text.getBoundingClientRect().height;
    return Math.round(text.scrollHeight / lineHeight);
  });
  // Browsers round sizes to parts of a pixel, which must not cost a whole line.
  const available = Math.floor(room / lineHeight + 0.05);
  return shareLines(available, needed).map((lines, index) => ({
    lines,
    isCut: lines < (needed[index] ?? 0),
  }));
}

interface Toggle {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

function EntryText({
  entry,
  lines,
  toggle,
}: {
  entry: Entry;
  /** Cuts the text to this many lines. Shows all of it when undefined. */
  lines: number | undefined;
  toggle?: Toggle | false | undefined;
}) {
  const action = toggle && toggle.isOpen ? "Less" : "More";
  return (
    <div className="entry">
      <div className="heading">
        <h3>{entry.label}</h3>
        {/* Always takes up space, so that showing it can't wrap the label and change what fits. */}
        <button
          type="button"
          style={toggle ? {} : { visibility: "hidden" }}
          aria-label={`${action}: ${entry.label}`}
          aria-expanded={toggle ? toggle.isOpen : false}
          onClick={toggle ? toggle.onToggle : undefined}
          onKeyDown={(event) => {
            if (toggle && event.key === "Escape") toggle.onClose();
          }}
        >
          {action}
        </button>
      </div>
      <p
        className={["text", entry.text ? "" : "no-text", lines === undefined ? "" : "cut"].join(
          " ",
        )}
        style={{ "--lines": lines } as CSSProperties} // As above, a custom property.
      >
        {entry.text || "No text yet"}
      </p>
    </div>
  );
}
