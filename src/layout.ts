import { SAME_POSITION, type Entry, type Lane, type Timeline } from "./timeline";

/**
 * Distance is always proportional to position, so the tightest gap sets the height of the whole
 * timeline. These sizes decide how tight a gap may be before it stops counting. In rem.
 */
export const LINE_HEIGHT = 1.2;
export const INTERVAL_PADDING = 0.5;

/** Lines of text every entry has room for, below its label. */
export const TEXT_LINES = 2;

/** About two or three desktop screens. Labels that wrap can make a timeline taller. */
const TALLEST_TIMELINE = 128;

const TALLEST_ENTRY = (1 + TEXT_LINES) * LINE_HEIGHT + 2 * INTERVAL_PADDING;

/** An entry with less of the timeline than this would only fit by exceeding the tallest height. */
const TOO_CLOSE = TALLEST_ENTRY / TALLEST_TIMELINE;

/** Space for the text of one entry, or of several points too close together to have their own. */
export interface Block {
  entries: Entry[];
  start: number;
  /** Nothing follows the end of the timeline, so text there can take any space it needs. */
  end: number | "past the end";
  /** What the timeline must be tall enough to show. */
  reserves: "text" | "labels" | "nothing";
}

export interface Layout {
  /** Every position where something starts or ends, including 0 and 1, in order. */
  positions: number[];
  lanes: { lane: Lane; blocks: Block[] }[];
}

export function layOut(timeline: Timeline): Layout {
  const lanes = timeline.lanes.map((lane) => ({
    lane,
    blocks: lane.type === "interval" ? intervalBlocks(lane.entries) : pointBlocks(lane.entries),
  }));

  const positions = lanes
    .flatMap(({ blocks }) => blocks)
    .flatMap(({ start, end }) => (end === "past the end" ? [start] : [start, end]))
    .concat(0, 1)
    .sort((a, b) => a - b)
    .filter((position, index, all) => position - (all[index - 1] ?? -1) >= SAME_POSITION);

  return { positions, lanes };
}

function intervalBlocks(intervals: Extract<Lane, { type: "interval" }>["entries"]): Block[] {
  return intervals.map((interval) => ({
    entries: [interval],
    start: interval.start,
    end: interval.end,
    reserves: interval.end - interval.start < TOO_CLOSE ? "nothing" : "text",
  }));
}

function pointBlocks(points: Extract<Lane, { type: "point" }>["entries"]): Block[] {
  const groups: (typeof points)[] = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    const group = groups.at(-1);
    if (group && previous && point.position - previous.position < TOO_CLOSE) group.push(point);
    else groups.push([point]);
  });

  return groups.flatMap((entries, index): Block[] => {
    const [first] = entries;
    const last = entries.at(-1);
    if (!first || !last) return [];
    const start = first.position;
    if (1 - last.position < TOO_CLOSE) {
      return [{ entries, start, end: "past the end", reserves: "text" }];
    }
    const end = groups[index + 1]?.[0]?.position ?? 1;
    return [{ entries, start, end, reserves: entries.length > 1 ? "labels" : "text" }];
  });
}

/** Hands out lines one at a time, so a long text is only cut once shorter ones have theirs. */
export function shareLines(available: number, needed: number[]): number[] {
  const texts = needed.map((need) => ({ need, given: 0 }));
  let left = Math.max(0, available);
  for (;;) {
    const waiting = texts.filter(({ need, given }) => given < need).slice(0, left);
    if (waiting.length === 0) return texts.map(({ given }) => given);
    for (const text of waiting) text.given += 1;
    left -= waiting.length;
  }
}
