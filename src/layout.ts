import {
  SAME_POSITION,
  type Entry,
  type Interval,
  type Lane,
  type Point,
  type Timeline,
} from "./timeline";

/**
 * Distance is always proportional to position, so the tightest gap sets the height of the whole
 * timeline. These sizes decide how tight a gap may be before it stops counting. In rem.
 */
export const LINE_HEIGHT = 1.2;
export const INTERVAL_PADDING = 0.5;

/** Lines of text every entry has room for, below its label. */
export const TEXT_LINES = 2;

/** A label, its lines of text, and padding. */
export const ENTRY_HEIGHT = (1 + TEXT_LINES) * LINE_HEIGHT + 2 * INTERVAL_PADDING;

/**
 * About two or three desktop screens. Not a hard limit: labels are never cut, so labels that wrap
 * or many points close together can make a timeline taller.
 */
const TALLEST_TIMELINE = 128;

/** An entry with less of the timeline than this would only fit by exceeding the tallest height. */
const TOO_CLOSE = ENTRY_HEIGHT / TALLEST_TIMELINE;

/** Space for the text of one entry, or of several points too close together to have their own. */
export interface Block {
  entries: Entry[];
  start: number;
  end: number;
  /** Nothing follows, so the text can continue past the end of the timeline. */
  canPassEnd: boolean;
  /** What the timeline must have room for. */
  reserves: "text" | "labels" | "text past the end" | "nothing";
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
    .flatMap(({ start, end }) => [start, end])
    .concat(0, 1)
    .sort((a, b) => a - b)
    .filter((position, index, all) => position - (all[index - 1] ?? -1) >= SAME_POSITION);

  return { positions, lanes };
}

function intervalBlocks(intervals: Interval[]): Block[] {
  return intervals.map((interval) => ({
    entries: [interval],
    start: interval.start,
    end: interval.end,
    canPassEnd: false,
    reserves: interval.end - interval.start < TOO_CLOSE ? "nothing" : "text",
  }));
}

function pointBlocks(points: Point[]): Block[] {
  const blocks: Block[] = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    const next = points[index + 1];
    const start = point.position;
    const end = next?.position ?? 1;
    const block = blocks.at(-1);
    if (block && previous && start - previous.position < TOO_CLOSE) {
      block.entries.push(point);
      block.end = end;
      block.canPassEnd = !next;
    } else {
      blocks.push({ entries: [point], start, end, canPassEnd: !next, reserves: "text" });
    }
  });

  for (const block of blocks) {
    const spacePerEntry = (block.end - block.start) / block.entries.length;
    const last = points.at(-1);
    if (block.canPassEnd && last && 1 - last.position < TOO_CLOSE) {
      block.reserves = "text past the end";
    } else if (spacePerEntry < TOO_CLOSE) {
      block.reserves = "labels";
    }
  }
  return blocks;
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
